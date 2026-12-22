// node tests/run-data.js [-v]: backups, restores and Garmin imports, in every order. All entries are made up.
import { check, done, newPhone, pause, shared } from './phone.js'
import { S, load, onSaveFailed, remove, save, saveMany, written } from '../js/store.js'
import { exportBackup, importBackup } from '../js/backup.js'
import { forgetGarmin, importGarmin, isGarmin, planGarmin, readGarmin, tidyGarmin, undoGarmin } from '../js/garmin.js'
import { loadOf } from '../js/load.js'
import { focusBlock, focusGoal, rated } from '../js/focus.js'
import { todaysFocus } from '../js/loop.js'
import { thisWeek } from '../js/scenarios.js'
import { pick, suggestion } from '../js/today.js'
import { loadPlan } from '../js/loadplan.js'
import { goalRace, raceWeek, raceWeeks } from '../js/races.js'
import { daysAgo, isoDate, parseD, today, weekStart } from '../js/util.js'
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
// ---------- One focus ----------
await fresh(); await saveMany([cls('c1', daysAgo(20)), { id: 'r1', kind: 'roll', date: daysAgo(3), position: 'Mount', role: 'Bottom', result: 'broke', reasons: ['Frames'], what: '', level: 'Blue' }])
check('no focus: today’s focus comes from the log', todaysFocus()[0].text.includes('Mount') || todaysFocus()[0].text.includes('mount'))
await save({ ...S.settings, focus: { k: 'Half guard|Bottom', from: daysAgo(8), weeks: 3 } })
check('a focus knows its week', focusBlock().week === 2 && !focusBlock().over && focusBlock().name === 'Half guard bottom')
check('today’s focus follows it, and nothing else', todaysFocus().every(f => f.goalId) && todaysFocus()[0].goalId === 'side')
check('so do the situations to study', thisWeek().left[0].id.startsWith('focus:Half guard|Bottom'))
await save({ ...S.settings, ...rated('Half guard|Bottom', 'side', 3) })
check('an objective you can do makes way for the next', focusGoal().id === 'underhook')
await save({ ...S.settings, ...rated('Half guard|Bottom', 'side', 1) }); check('one rating a day', S.settings.objRate['Half guard|Bottom#side'].length === 1 && focusGoal().id === 'side')
await save({ ...S.settings, focus: { ...S.settings.focus, from: daysAgo(22) } }); check('it says when the weeks are up', focusBlock().over)

// ---------- Today's suggestion, for someone who trains most days ----------
const WEEK = { 0: [11], 1: ['class'], 2: ['class', 5], 3: ['class'], 4: ['class', 5], 5: ['class'], 6: [4] }
const train = (n, plan = WEEK) => { const date = daysAgo(n); return plan[parseD(date).getDay()].map((x, i) => x === 'class' ? cls(`t${n}`, date, { rpe: 6 + n % 3 }) : run(`u${n}`, date, { distance: x, minutes: x * 9.5, rpe: '' })) }
const busy = Array.from({ length: 70 }, (_, i) => train(i + 1)).flat()
await fresh(); check('an empty journal gets a start, not a verdict', pick(today()).kind === 'start')
await saveMany(busy)
let days = Array.from({ length: 28 }, (_, i) => [daysAgo(i), pick(daysAgo(i))]), kinds = k => days.filter(([, p]) => p.kind === k).length
const lighter = days.filter(([d]) => loadPlan(d).mode === 'light')
check('a heavy but usual month is never called too much', days.every(([d, p]) => (p.kind !== 'rest' && !p.title.includes('light')) || loadPlan(d).mode === 'light'))
check('one week in four is a lighter one, start to end', lighter.length <= 7 + 6 && lighter.every(([, p]) => /lighter week/.test(p.why)))
check('neither BJJ nor running always wins', kinds('class') >= 8 && kinds('run') >= 8)
check('one long run a week, on its day', days.filter(([d]) => parseD(d).getDay() === 0).every(([d, p]) => p.title.startsWith('Long run') || loadPlan(d).mode === 'light') && days.every(([d, p]) => !p.title.startsWith('Long run') || parseD(d).getDay() === 0))
check('no class on a day that never has one', days.every(([d, p]) => p.kind !== 'class' || ![0, 6].includes(parseD(d).getDay())))
const on = (n, distance) => { const d = parseD(today()); d.setDate(d.getDate() + n); return { id: 'race', date: isoDate(d), distance, name: '' } }
await save({ ...S.settings, races: [on(0, '10K')] }); check('race day', pick(today()).kind === 'race')
await save({ ...S.settings, races: [on(1, 'Half marathon')] }); check('the day before a race is rest', pick(today()).kind === 'rest')
await save({ ...S.settings, races: [on(4, '10K')] }); check('race week is short and easy', /^(Easy run|Go to class, and keep it light)/.test(pick(today()).title) && pick(today()).why.includes('4 days away'))
await save({ ...S.settings, races: [] })
await save({ ...S.settings, checkin: { date: today(), sleep: 'poor', energy: 'low' } }); check('a bad night and no energy means rest', suggestion().kind === 'rest'); await save({ ...S.settings, checkin: null })
await saveMany([cls('now', today()), run('now2', today())]); check('once you’ve trained, it looks at tomorrow', suggestion().kind === 'done' && suggestion().also.startsWith('Tomorrow'))
const off = { ...WEEK, 0: [], 6: [] }
await fresh(); await saveMany(Array.from({ length: 70 }, (_, i) => train(i + 1, off)).flat())
days = Array.from({ length: 28 }, (_, i) => [daysAgo(i), pick(daysAgo(i))]); check('your usual days off stay off', days.filter(([d]) => [0, 6].includes(parseD(d).getDay())).every(([, p]) => p.kind === 'rest'))
await fresh(); await saveMany(busy.filter(x => x.date < daysAgo(9))); check('back after a gap: ease in', /ease back in/.test(pick(today()).why))
await fresh(); await saveMany([...busy.filter(x => x.kind === 'session')]); check('no runs logged: no runs suggested', Array.from({ length: 14 }, (_, i) => pick(daysAgo(i))).every(p => p.kind !== 'run'))

// ---------- How much to train this week ----------
const monday = i => { const d = weekStart(new Date()); d.setDate(d.getDate() - 7 * i); return d }, dayOf = (i, n) => { const d = monday(i); d.setDate(d.getDate() + n); return isoDate(d) }
// Weeks of the same three classes: 3 × 90 min × effort 6 = 1,620. `sizes` scales each week, newest first.
const weeksOf = sizes => sizes.flatMap((x, i) => x ? [0, 2, 4].map(n => cls(`w${i}_${n}`, dayOf(i + 1, n), { rpe: 6, minutes: 90 * x })) : [])
const planFor = async (sizes, ...now) => { await fresh(); await saveMany([...weeksOf(sizes), ...now]); return loadPlan() }
const usualW = 1620, about = (a, b) => Math.abs(a - b) < 1
let p = await planFor([1, 1]); check('under three weeks: no range yet', !p.known && p.weeks === 2)
p = await planFor([1, 1, .6, 1, 1]); check('most weeks aim for 90 to 110% of usual', p.mode === 'build' && about(p.usual, usualW) && about(p.low, usualW * .9) && about(p.high, usualW * 1.1))
p = await planFor([1, 1, 1, .6, 1]); check('after three steady weeks, a lighter one', p.mode === 'light' && p.high < usualW * .9)
await save({ ...S.settings, lightSkip: p.from }); check('which you can skip', loadPlan().mode === 'build')
p = await planFor([1, 1, 1, 1, .6, 1]); check('and it asks once, not every week', p.mode === 'build')
p = await planFor([.4, 1, 1, 1]); check('after a light week: back to usual, not past it', p.mode === 'back' && about(p.high, usualW))
p = await planFor([1, 1, .6, 1, 1], cls('big', dayOf(0, 0), { rpe: 9, minutes: 300 })); check('far past usual says so', p.state === 'over' && p.left === 0)
p = await planFor([1, 1, .6, 1, 1], { id: 'hurt', kind: 'injury', bodyPart: 'Knee', side: 'L', severity: 2, startDate: daysAgo(2) }); check('an injury lowers the range', p.mode === 'hurt' && p.high < usualW)
p = await planFor([1, 1, .6, 1, 1], ...[1, 2, 3, 4].map(i => run('j' + i, dayOf(i, 1), { minutes: 40, rpe: 5 })), run('jump', dayOf(0, 0), { minutes: 90, rpe: 6 })); check('a jump in running shows, though the total is fine', p.state === 'under' && p.types.filter(t => t.jump).map(t => t.name).join() === 'Runs')
p = await planFor([1, 1, .6, 1, 1], ...[0, 0].map((n, i) => ({ id: 'l' + i, kind: 'activity', type: 'Strength training', date: dayOf(0, 0), minutes: 40, rpe: 5, exercises: [{ name: 'Squat', sets: 3, reps: 8, weight: 135 }] }))); check('lifts count on their own line', p.types[2].name === 'Lifts' && p.types[2].now === 400)
await exportBackup(); const LIFTS = shared.file; await fresh(); await importBackup(LIFTS); await reload(); check('sets and reps come back from a backup', S.activity[0].exercises[0].weight === 135)
await fresh(); const beat = (id, avgHr, maxHr) => run(id, '2026-12-01', { rpe: '', intensity: 'Moderate', minutes: 10, garmin: { key: id, avgHr, maxHr } })
await saveMany([beat('a', 120, 190), beat('b', 152, 190), beat('c', 171, 190), beat('d', 152, 240)]); const [ha, hb, hc] = S.activity.map(loadOf)
check('without an effort tap, heart rate sets a run’s effort, and one wild reading is ignored', ha === 30 && hb === 60 && hc === 80)
check('your own tap always wins', loadOf({ ...S.activity[0], rpe: 9 }) === 90)

// ---------- The weeks up to a race ----------
// A race on Saturday of this week, watched from the weeks before it.
const half = (id = 'half', distance = 'Half marathon', weeks = 0) => ({ id, date: dayOf(weeks, 5), distance, name: '' })
const longs = (from, miles) => [1, 2, 3, 4].map(i => run(`long${from}_${i}`, dayOf(from + i, 6), { distance: miles, minutes: miles * 9.5 }))
await fresh(); await saveMany(longs(12, 8)); await save({ ...S.settings, races: [half()] })
let road = raceWeeks(half(), dayOf(12, 0))
check('a half builds for 12 weeks, lighter every fourth, then tapers', road.map(w => w.phase[0]).join('') === 'bbblbbblbbbtr')
check('the long run climbs to 11 miles two weeks out', road.filter(w => w.phase === 'build').every((w, i, l) => !i || (w.long >= l[i - 1].long && w.long <= l[i - 1].long + 1)) && road[10].long === 11 && road[11].long === 7 && !road[12].long)
check('13 weeks out it hasn’t started', !goalRace(dayOf(13, 0)) && raceWeeks(half(), dayOf(13, 0))[0].phase === 'base')
const said = JSON.stringify(road.map(w => w.long)); let kept = true
for (let i = 12; i > 0; i--) { const w = raceWeek(dayOf(i, 0)); kept &&= w.long === road[12 - i].long; await save(run('did' + i, dayOf(i, 6), { distance: w.long, minutes: w.long * 9.5 })) }
check('run what it says, and the plan never changes under you', kept)
check('its week is counted', raceWeek(dayOf(12, 3)).of - raceWeek(dayOf(12, 3)).left === 1 && raceWeek().left === 0)
await fresh(); await saveMany(longs(5, 3)); road = raceWeeks(half(), dayOf(5, 0)); check('started late: never more than a mile a week', road.map(w => w.long).join() === '2,4,5,6,4,0')
await fresh(); await saveMany(longs(12, 14)); check('already past the peak: it holds', raceWeeks(half(), dayOf(12, 0))[0].long === 11)
await fresh(); road = raceWeeks(half(), dayOf(12, 0)); check('no runs yet: weeks, but no made-up distances', road.length === 13 && road.every(w => !w.long))
await save({ ...S.settings, races: [half(), half('tune', '10K', 3)] }); check('a 10K on the way doesn’t take over', goalRace(dayOf(4, 0)).id === 'half' && goalRace(dayOf(3, 0)).id === 'half')
await saveMany([...longs(12, 13.1)]); await save({ ...S.settings, races: [half(), { id: 'old', date: dayOf(13, 6), distance: 'Half marathon', name: '' }, { id: 'old2', date: dayOf(14, 6), distance: 'Half marathon' }, { id: 'old3', date: dayOf(15, 6), distance: 'Half marathon' }, { id: 'old4', date: dayOf(16, 6), distance: 'Half marathon' }] }); check('a race isn’t your usual long run', raceWeeks(half(), dayOf(12, 0))[0].long === 0)

// Someone who trains most days, all the way through a build.
const all = Array.from({ length: 140 }, (_, i) => train(i + 1)).flat()
await fresh(); await saveMany(all); await save({ ...S.settings, races: [half()] })
days = Array.from({ length: 84 + (new Date().getDay() + 6) % 7 }, (_, i) => daysAgo(i)).map(d => [d, pick(d), raceWeek(d), loadPlan(d)])
const sundays = days.filter(([d]) => parseD(d).getDay() === 0)
check('the load range follows the race’s weeks', days.every(([, , w, l]) => ['build', 'back'].includes(l.mode) ? w.phase === 'build' : l.mode === w.phase))
check('the long run stays in lighter and taper weeks, only shorter', sundays.filter(([, , w]) => w.phase !== 'build').every(([, p, w]) => p.kind === 'rest' || p.title === `Long run, about ${w.long} mi`))
check('and says which week it is', sundays.some(([, p]) => /^It’s week \d+ of 13 to your half marathon\./.test(p.why)))
check('the last long run is the week before race week', days.filter(([, , w]) => !w.left).every(([, p]) => !p.title.startsWith('Long run')))
await save({ ...S.settings, races: [half('done', 'Half marathon', 1)] }); check('the week after is for recovering', loadPlan().mode === 'after')

// The new settings travel in a backup.
await fresh(); await saveMany([cls('c', '2026-12-01')]); await save({ ...S.settings, focus: { k: 'Mount|Top', from: '2026-12-01', weeks: 4 }, races: [on(30, '10K')] }); await exportBackup(); const NEW = shared.file
await fresh(); await importBackup(NEW); await reload(); check('focus and races come back from a backup', S.settings.focus.k === 'Mount|Top' && S.settings.races.length === 1)

done()
