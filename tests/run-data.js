// node tests/run-data.js [-v]: backups, restores and Garmin imports, in every order. All entries are made up.
import { check, done, newPhone, pause, shared } from './phone.js'
import { S, load, onSaveFailed, remove, save, saveMany, written } from '../js/store.js'
import { exportBackup, importBackup } from '../js/backup.js'
import { forgetGarmin, importGarmin, isGarmin, planGarmin, readGarmin, tidyGarmin, undoGarmin } from '../js/garmin.js'
import { loadOf } from '../js/load.js'
import { inPeriod, layOut, makePDF, wrap } from '../js/booklet.js'

const HEAD = 'Activity Type,Date,Favorite,Title,Distance,Calories,Time,Avg HR,Max HR,Avg Pace,Total Ascent,Total Descent,Moving Time,Elapsed Time'
const row = (type, date, title, { dist = '0.00', time = '01:28:40', hr = 138, max = 179, moving = '--' } = {}) => `${type},${date},false,"${title}","${dist}","690","${time}","${hr}","${max}","--","1,210","14,002","${moving}","${time}"`
const file = (...rows) => [HEAD, ...rows].join('\n')
// A class Garmin adds takes the type picked in the preview, so the tests pick one too.
const bring = async (text, { answers, apart, classType = 'No-gi' } = {}) => { const plan = planGarmin(readGarmin(text).items, answers, apart); await importGarmin(plan, { answers, apart, classType }); return plan }
const cls = (id, date, more) => ({ id, kind: 'session', date, time: '18:30', type: 'No-gi', minutes: 90, rounds: 5, notes: 'my note ' + id, drilled: [], photos: [], ...more })
const run = (id, date, more) => ({ id, kind: 'activity', type: 'Running', date, time: '', minutes: 36, distance: 4, unit: 'mi', rpe: 4, notes: 'easy', ...more })
const fresh = async () => { const phone = newPhone(); await load(); return phone }
const picture = () => JSON.stringify([...S.session, ...S.activity].map(({ createdAt, updatedAt, garmin, id, ...x }) => ({ ...x, id: garmin && id.includes('_garmin_') ? 'garmin' : id, hr: garmin?.avgHr, key: garmin?.key })).sort((a, b) => (a.date + a.time + a.id).localeCompare(b.date + b.time + b.id)))
const reload = async () => { await written(); await load() }

const GARMIN = file(
  row('Cardio', '2026-12-01 18:34:10', 'BJJ', { hr: 141 }),                       // logged at 6:30 PM
  row('Mixed Martial Arts', '2026-12-03 12:02:00', 'MMA', { hr: 133 }),            // not logged: lunchtime
  row('Cardio', '2026-12-03 18:31:05', 'BJJ', { hr: 150 }),                        // logged the same evening
  row('Running', '2026-12-05 07:10:22', 'Morning Run', { dist: '4.02', time: '00:36:11', hr: 152 }), // logged, no time
  row('Running', '2026-12-06 07:00:00', 'Long run', { dist: '9.50', time: '01:29:59.6', hr: 149 }),
  row('Strength Training', '2026-12-04 17:00:00', 'Strength', { time: '45:10', hr: 110 }),
  row('Resort Skiing', '2026-01-17 09:20:00', 'Ski day', { dist: '18.10', time: '05:12:00', moving: '02:10:00', hr: 112 }),
)
const logged = () => saveMany([cls('s1', '2026-12-01'), cls('s2', '2026-12-03'), run('a1', '2026-12-05')])

// ---------- Backups ----------
await fresh(); await logged()
await save({ ...S.settings, weeklyTarget: 4, moveWords: { knee: 'c:x' } })
await exportBackup(); const BACKUP = shared.file

await pause(); await save({ ...S.session[0], notes: 'written after the backup' }); await save(cls('s3', '2026-12-08'))
let r = await importBackup(BACKUP)
check('an older backup leaves newer notes alone', S.session.find(s => s.id === 's1').notes === 'written after the backup')
check('an entry logged since the backup stays', S.session.length === 3 && r.records === 0)
await remove(S.session.find(s => s.id === 's2')); r = await importBackup(BACKUP)
check('an entry missing from the phone comes back', S.session.length === 3 && r.records === 1)
await reload(); check('and all of it is really stored', S.session.length === 3 && S.session.find(s => s.id === 's1').notes === 'written after the backup')

await fresh(); await save({ ...S.settings, logMode: 'simple' })
await importBackup(BACKUP); await reload()
check('a new phone gets everything', S.session.length === 2 && S.activity.length === 1)
check('and the settings from the backup', S.settings.weeklyTarget === 4 && S.settings.moveWords.knee === 'c:x')

const phone = await fresh(); let told = 0; onSaveFailed(() => told++)
await save(cls('ok', '2026-12-01')); phone.full = true
const refused = await save({ ...S.session[0], notes: 'lost' }).then(() => false, () => true)
await saveMany([cls('no', '2026-12-02')]).catch(() => {})
check('a full phone says so', refused && told === 2 && await written().then(() => false, () => true))
check('and shows only what is stored', S.session.length === 1 && S.session[0].notes === 'my note ok')

check('effort weighs a class', loadOf(cls('x', '2026-12-01', { rpe: 9 })) === 3 * loadOf(cls('x', '2026-12-01', { rpe: 3 })))
check('a class without effort still counts as typical', loadOf(cls('x', '2026-12-01')) === 540)

// ---------- Garmin's file ----------
check('knows Garmin’s file', isGarmin(GARMIN) && isGarmin('\uFEFF' + GARMIN) && !isGarmin('Date,Minutes,Notes\n2026-12-01,60,hi'))
const items = readGarmin(GARMIN).items, of = key => items.find(g => g.key.startsWith(key))
check('reads sports', items.map(g => g.sport).join() === 'BJJ,BJJ,BJJ,Running,Running,Strength training,Skiing')
check('reads time, distance and heart rate', of('2026-12-05').minutes === 36.18 && of('2026-12-05').distance === 4.02 && of('2026-12-05').avgHr === 152 && of('2026-12-04').minutes === 45.17)
check('skiing counts moving time', of('2026-01-17').minutes === 130 && of('2026-01-17').descent === 14002)
check('a dash is blank', readGarmin(file(row('Running', '2026-12-05 07:10:22', 'Run', { hr: '--' }))).items[0].avgHr === '')
check('missing columns are named', readGarmin('Activity Type,Date,Title,Time\nRunning,2026-12-05 07:10:22,Run,30:00').missing.join() === 'avg hr,distance')
check('rows without a date or length are set aside', readGarmin(file(row('Running', '', 'x'), row('Running', '2026-12-05 07:10:22', 'x', { time: '--' }))).unread.length === 2)

// ---------- Backup first, then Garmin ----------
const afterBoth = () => {
  const s = id => S.session.find(x => x.id === id)
  check('  3 classes, 4 other entries, none doubled', S.session.length === 3 && S.activity.length === 4)
  check('  logged classes keep notes, minutes and time, and gain heart rate', s('s1').notes === 'my note s1' && s('s1').minutes === 90 && s('s1').time === '18:30' && s('s1').garmin.avgHr === 141 && s('s2').garmin.avgHr === 150)
  check('  two classes on one day stay two', S.session.filter(x => x.date === '2026-12-03').length === 2)
  const a = S.activity.find(x => x.id === 'a1')
  check('  a logged run gains its start time and keeps its effort', a?.garmin.avgHr === 152 && a.time === '07:10' && a.distance === 4 && a.rpe === 4)
}
await fresh(); await importBackup(BACKUP); await bring(GARMIN); await reload()
console.log('backup, then Garmin'); afterBoth(); const WANT = picture()
let plan = await bring(GARMIN); check('the same file again adds nothing', !plan.fresh.length && !plan.fills.length && plan.known === 7 && picture() === WANT)
await importBackup(BACKUP); await reload(); check('the backup again changes nothing', picture() === WANT)
await exportBackup(); const BOTH = shared.file

await fresh(); await bring(GARMIN); check('Garmin alone makes 7 entries', S.session.length + S.activity.length === 7)
await exportBackup(); const GARMIN_ONLY = shared.file
r = await importBackup(BACKUP); await reload()
console.log('Garmin, then backup'); afterBoth(); check('  says what it joined', r.merged === 3 && !r.check.length); check('  ends the same as the other way round', picture() === WANT)
await bring(GARMIN); await importBackup(BACKUP); await importBackup(GARMIN_ONLY); await bring(GARMIN); await importBackup(BOTH); await reload()
check('any mix of repeats ends the same', picture() === WANT)
await fresh(); await importBackup(BOTH); await reload(); check('a backup carries Garmin’s details to a new phone', picture() === WANT)
await fresh(); await importBackup(GARMIN_ONLY); await importBackup(BOTH); await reload(); check('an early backup, then a later one, ends the same', picture() === WANT)

// Notes edited on the phone after the import, then an older backup.
await fresh(); await importBackup(BACKUP); await bring(GARMIN); await pause()
await save({ ...S.session.find(s => s.id === 's1'), notes: 'new words' }); await importBackup(BACKUP)
check('new words and heart rate both survive an old backup', S.session.find(s => s.id === 's1').notes === 'new words' && S.session.find(s => s.id === 's1').garmin.avgHr === 141)

// ---------- Same day, unclear ----------
await fresh(); await save(cls('n', '2026-12-10', { time: '' }))
plan = planGarmin(readGarmin(file(row('Cardio', '2026-12-10 12:00:00', 'BJJ'))).items)
check('no logged time and one of each: the same class', plan.pairs.length === 1 && plan.pairs[0].sure)
await save(cls('n', '2026-12-10', { time: '18:30' }))
const noon = file(row('Cardio', '2026-12-10 12:00:00', 'BJJ')), key = '2026-12-10T12:00:00'
plan = planGarmin(readGarmin(noon).items)
check('times hours apart: asks', plan.pairs.length === 1 && !plan.pairs[0].sure && !plan.fresh.length)
await bring(noon, { apart: new Set([key]) }); check('“two different ones” keeps both', S.session.length === 2)
await tidyGarmin(); await bring(noon); check('and they stay two', S.session.length === 2)
await fresh(); await save(run('r', '2026-12-10', { distance: 3 }))
await bring(file(row('Running', '2026-12-10 07:00:00', 'Run', { dist: '10.00' }))); check('a run of a very different length is its own run', S.activity.length === 2)
await fresh(); await saveMany([run('m', '2026-12-10', { time: '07:00' }), run('e', '2026-12-10', { time: '18:00' })])
await bring(file(row('Running', '2026-12-10 18:04:00', 'Run', { dist: '4.0', hr: 160 }), row('Running', '2026-12-10 07:03:00', 'Run', { dist: '4.0', hr: 130 })))
check('two runs in a day each find their own', S.activity.length === 2 && S.activity.find(a => a.id === 'm').garmin.avgHr === 130 && S.activity.find(a => a.id === 'e').garmin.avgHr === 160)

// A Garmin entry you wrote in, then a backup with the same class.
await fresh(); await bring(GARMIN); await pause(); await save({ ...S.session.find(s => s.date === '2026-12-01'), notes: 'wrote here' })
r = await importBackup(BACKUP); check('nothing you wrote is dropped, and the day is named', S.session.filter(s => s.date === '2026-12-01').length === 2 && r.check.join() === '2026-12-01')

// ---------- Vague activities, deleting, undo ----------
const gym = file(row('Cardio', '2026-12-11 12:00:00', 'Cardio'))
await fresh(); plan = await bring(gym); check('a vague activity waits for an answer', !plan.fresh.length && Object.keys(plan.ask).length === 1 && !S.session.length)
await bring(gym, { answers: { 'cardio|cardio': 'BJJ' }, classType: 'Gi' }); check('the answer makes it a class', S.session.length === 1 && S.session[0].type === 'Gi')
plan = planGarmin(readGarmin(file(row('Cardio', '2026-12-12 12:00:00', 'Cardio'))).items); check('and is remembered', plan.fresh[0]?.sport === 'BJJ')
const gone = S.session[0]; await remove(gone); await forgetGarmin(gone); plan = await bring(gym); check('a deleted one stays deleted', plan.deleted === 1 && !S.session.length)

await fresh(); await importBackup(BACKUP); const BEFORE = picture(); await bring(GARMIN); await undoGarmin(); await reload()
check('undo puts everything back', picture() === BEFORE); await bring(GARMIN); check('and it can come in again', picture() === WANT)
// ---------- Daily thoughts ----------
const thought = (id, date, text, time = '21:00') => ({ id, kind: 'thought', date, time, text })
await fresh(); await saveMany([thought('t1', '2026-12-20', 'First'), thought('t2', '2026-12-21', 'Morning', '07:00'), thought('t3', '2026-12-21', 'Evening')]); await exportBackup(); const WORDS = shared.file
await pause(); await save({ ...S.thought.find(t => t.id === 't1'), text: 'First, and more' }); await save(thought('t4', '2027-01-02', 'New year'))
await importBackup(WORDS); await importBackup(WORDS); await reload()
check('a backup never replaces newer thoughts or doubles a day', S.thought.length === 4 && S.thought.find(t => t.id === 't1').text === 'First, and more')
await fresh(); await importBackup(WORDS); await bring(GARMIN); await importBackup(BACKUP); await reload(); check('thoughts come back on a new phone, beside everything else', S.thought.length === 3)
check('a booklet takes one month or year, in order', inPeriod([...S.thought, thought('x', '2027-01-01', 'x')].reverse(), '2026').map(t => t.id).join() === 't1,t2,t3' && !inPeriod(S.thought, '2026-11').length)
const width = t => [...t].length * 5
check('lines fit, long words are cut, blank lines stay', wrap('one two three\n\n' + 'x'.repeat(30), 50, width).every(l => width(l) <= 50) && wrap('a\n\nb', 50, width).join('|') === 'a||b')
const LONG = Array.from({ length: 31 }, (_, i) => thought('d' + i, `2026-12-${String(i + 1).padStart(2, '0')}`, Array.from({ length: 180 }, (_, n) => `d${i}w${n}`).join(' ') + ' \u{1F600}'))
const pages = layOut(LONG, '2026-12', width), drawn = pages.flat().filter(i => i.kind === 'text')
check('every word of a long month is in the booklet, once', drawn.map(i => i.text).join(' ').split(' ').filter(w => /^d\d+w\d+$/.test(w)).join() === LONG.flatMap(t => t.text.split(' ').slice(0, 180)).join())
check('nothing runs off a page', pages.length > 10 && drawn.every(i => i.y <= 612 - 54 + 1 && i.y > 50))
check('no day’s name is left alone at the foot of a page', pages.every(p => !['rule', 'cover'].includes(p.at(-1).kind) || p.at(-1).kind === 'cover'))
const pdf = Buffer.from(await (await makePDF([{ blob: new Blob(['x']), width: 1, height: 1 }], 'Año 2026')).arrayBuffer()).toString('latin1')
const table = pdf.slice(pdf.indexOf('\nxref\n') + 1).split('\n').slice(3, 9).map(l => +l.slice(0, 10))
check('the PDF’s index points at its parts', table.every((o, i) => pdf.slice(o).startsWith(`${i + 1} 0 obj`)) && +pdf.match(/startxref\n(\d+)/)[1] === pdf.lastIndexOf('xref\n0'))
done()
