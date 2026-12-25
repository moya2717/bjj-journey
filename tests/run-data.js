// node tests/run-data.js [-v]: backups, restores and Garmin imports, in every order. All entries are made up.
import { check, done, newPhone, pause, shared } from './phone.js'
import { S, load, onSaveFailed, remove, save, saveMany, written } from '../js/store.js'
import { exportBackup, importBackup } from '../js/backup.js'
import { randomBytes } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { readGarminZip } from '../js/garminzip.js'
import { makeZip } from '../js/zip.js'
import { forgetGarmin, importGarmin, isGarmin, once, planGarmin, readGarmin, tidyGarmin, undoGarmin } from '../js/garmin.js'
import { loadOf, output } from '../js/load.js'
import { focusBlock, focusGoal, rated } from '../js/focus.js'
import { ideas } from '../js/bring.js'
import { weekReview } from '../js/loop.js'
import { roundResults } from '../js/model.js'
import { hardestMatchup, monthlySeries, problemTrends } from '../js/analysis.js'
import { usualSpots } from '../js/picker.js'
import { candidates, thisWeek } from '../js/scenarios.js'
import { pick, suggestion } from '../js/today.js'
import { loadPlan } from '../js/loadplan.js'
import { nextQuestion, skipped } from '../js/ask.js'
import { MENU, STARTS, lineStep, newRoll, play, tapFor } from '../js/sim.js'
import { TAUGHT, WRITTEN, pickLine, yours } from '../js/lines.js'
import { LADDER, isOpen, nextUp } from '../js/ladder.js'
import { knownOf, sparring, sparringId, sparringWith } from '../js/sparring.js'
import { FINISHES, POSES } from '../js/poses.js'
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

// ---------- Garmin's zip of everything ----------
// The same seven activities the way the zip is known to hold them: milliseconds, centimeters, kilojoules, its own type names,
// and start times that can differ from the CSV's by a second.
const act = (type, local, name, { min, km = 0, hr, max = 179, moving, gain = 0, loss = 0, late = 1, ...more }) => ({ activityId: Date.parse(local) / 1000, name, activityType: type, startTimeLocal: Date.parse(local + 'Z') + late * 1200, startTimeGmt: Date.parse(local + 'Z') + 5 * 36e5, duration: min * 6e4, movingDuration: (moving || min) * 6e4, distance: km * 1e5, avgHr: hr, maxHr: max, calories: 690 * 4.184, elevationGain: gain * 100, elevationLoss: loss * 100, ...more })
const ZIPPED = [
  act('indoor_cardio', '2026-12-01T18:34:10', 'BJJ', { min: 88.67, hr: 141 }), act('mixed_martial_arts', '2026-12-03T12:02:00', 'MMA', { min: 88.67, hr: 133 }), act('indoor_cardio', '2026-12-03T18:31:05', 'BJJ', { min: 88.67, hr: 150 }),
  act('running', '2026-12-05T07:10:22', 'Morning Run', { min: 36.18, km: 6.4702, hr: 152 }), act('running', '2026-12-06T07:00:00', 'Long run', { min: 89.99, km: 15.289, hr: 149 }),
  act('strength_training', '2026-12-04T17:00:00', 'Strength', { min: 45.17, hr: 110 }), act('resort_skiing_snowboarding_ws', '2026-01-17T09:20:00', 'Ski day', { min: 312, km: 29.13, moving: 130, hr: 112, gain: 368.8, loss: 4267.8 }),
]
const listFile = (acts, n = 0) => ({ name: `DI_CONNECT/DI-Connect-Fitness/someone@example.com_${n}_summarizedActivities.json`, blob: new Blob([JSON.stringify([{ summarizedActivitiesExport: acts }])]) })
const OTHER = { name: 'DI_CONNECT/DI-Connect-User/someone@example.com-social-profile.json', blob: new Blob(['{ not even json']) }
const zipOf = async (...files) => Object.assign(await makeZip(files), { name: 'garmin.zip' })
const ZIP = await zipOf(OTHER, listFile(ZIPPED.slice(0, 4)), listFile(ZIPPED.slice(4), 1001), { name: 'DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_0-_Part1.zip', blob: new Blob(['x']) })
const bringZip = async (zip = ZIP, { answers, apart, classType = 'No-gi' } = {}) => { const plan = planGarmin(once((await readGarminZip(zip, 'mi')).items), answers, apart); await importGarmin(plan, { answers, apart, classType }); return plan }
const NUMBERS = () => [...S.session, ...S.activity].map(x => [x.kind, x.type, x.date, x.time, Math.round(x.minutes), x.distance && (+x.distance).toFixed(1), x.garmin?.avgHr, x.garmin?.calories].join()).sort().join('|')

let zipped = await readGarminZip(ZIP, 'mi')
check('the zip’s activity lists are found, and nothing else is opened', zipped.items.length === 7 && zipped.lists === 2 && zipped.others.length === 2 && !zipped.unread.length && !zipped.missing.length)
check('your email address in its file names is never shown', !zipped.others.join().includes('@'))
check('units come out right', (g => g.distance === 9.5 && g.minutes === 89.99 && g.calories === 690)(zipped.items.find(g => g.title === 'Long run')) && (g => g.minutes === 130 && g.sport === 'Skiing' && Math.abs(g.descent - 14002) < 2)(zipped.items.find(g => g.title === 'Ski day')))
check('also when the zip counts in seconds, meters and calories', (await readGarminZip(await zipOf(listFile(ZIPPED.map(a => ({ ...a, duration: a.duration / 1e3, movingDuration: a.movingDuration / 1e3, distance: a.distance / 100, elevationLoss: a.elevationLoss / 100, calories: 690 })))), 'mi')).items.every((g, i) => { const o = zipped.items[i]; return g.minutes === o.minutes && g.distance === o.distance && g.calories === o.calories }))
await fresh(); await logged(); await bring(GARMIN); const CSV_FIRST = picture(), CSV_NUMBERS = NUMBERS()
plan = await bringZip(); check('CSV first, then the zip: nothing doubled, nothing changed', plan.known === 7 && !plan.fresh.length && !plan.fills.length && picture() === CSV_FIRST)
await fresh(); await logged(); plan = await bringZip(); const ZIP_FIRST = picture()
check('the zip first: the same numbers as the CSV', plan.fills.length === 3 && plan.fresh.length === 4 && NUMBERS() === CSV_NUMBERS)
plan = await bring(GARMIN); check('then the CSV: nothing doubled, nothing changed', plan.known === 7 && !plan.fresh.length && !plan.fills.length && picture() === ZIP_FIRST)
plan = await bringZip(); check('the zip again adds nothing', plan.known === 7 && picture() === ZIP_FIRST)
await undoGarmin(); await reload(); check('undo takes the zip back out', S.session.length === 2 && S.activity.length === 1 && !S.session.some(x => x.garmin))
await fresh(); await logged(); await bring(file(...GARMIN.split('\n').slice(1, 4))); await pause(); await bringZip(); await undoGarmin(); check('undo after both only takes out the zip’s part', S.session.length === 3 && S.session.every(x => x.garmin) && S.activity.length === 1 && !S.activity[0].garmin)
await fresh(); await bringZip(); await exportBackup(); const FROM_ZIP = shared.file
await fresh(); await bring(GARMIN); await importBackup(FROM_ZIP); await reload(); check('a phone with the CSV and a backup with the zip: still seven', S.session.length + S.activity.length === 7)
await fresh(); await bring(GARMIN); const dropped = S.activity.find(a => a.date === '2026-12-06'); await remove(dropped); await forgetGarmin(dropped); plan = await bringZip(); check('deleted after the CSV, it stays out of the zip too', plan.deleted === 1 && S.activity.length === 3)
check('both files picked together count once', once([...readGarmin(GARMIN).items, ...zipped.items]).length === 7)
const twice = [act('running', '2026-12-08T07:00:00', 'Run', { min: .4, km: .05, hr: 100 }), act('running', '2026-12-08T07:00:50', 'Run', { min: 40, km: 7, hr: 150 })]
check('a false start and the real run stay two', once((await readGarminZip(await zipOf(listFile(twice)), 'mi')).items).length === 2)
check('travel: the time is the one where you were', zipped.items.find(g => g.title === 'BJJ').time === '18:34')
check('no local time: says so', (await readGarminZip(await zipOf(listFile([{ ...ZIPPED[3], startTimeLocal: undefined }])), 'mi')).noLocal)
check('no heart rate anywhere: says so', (await readGarminZip(await zipOf(listFile([{ ...ZIPPED[3], avgHr: undefined }])), 'mi')).missing.join() === 'heart rate')
check('one without a length is counted as unread', (await readGarminZip(await zipOf(listFile([ZIPPED[0], { ...ZIPPED[3], duration: 0 }])), 'mi')).unread.length === 1)
check('Garmin’s zip without a list is still known as Garmin’s', (await readGarminZip(await zipOf(OTHER), 'mi')).lists === 0)
check('someone else’s zip isn’t', await readGarminZip(await zipOf({ name: 'Media/a.jpg', blob: new Blob(['x']) }), 'mi') === null)
check('a list inside a second zip is found', (await readGarminZip(await zipOf({ name: 'DI_CONNECT/Fitness.zip', blob: await zipOf(listFile(ZIPPED)) }), 'mi')).items.length === 7)
check('so is the list on its own', (await readGarminZip(Object.assign(listFile(ZIPPED).blob, { name: 'x_0_summarizedActivities.json' }), 'mi')).items.length === 7)
check('half a download says it won’t open', await readGarminZip(Object.assign(ZIP.slice(0, ZIP.size - 200), { name: 'half.zip' }), 'mi').then(() => false, () => true))
await fresh(); plan = planGarmin((await readGarminZip(await zipOf(listFile(['Springfield', 'Riverton', 'Lakewood'].map((t, i) => act('walking', `2026-11-0${i + 1}T08:00:00`, `${t} Walking`, { min: 30, km: 2, hr: 90 })))), 'mi')).items); check('walks in three towns are one question', Object.keys(plan.ask).length === 1)
await fresh(); await bring(gym, { answers: { 'cardio|cardio': 'BJJ' } }); plan = planGarmin((await readGarminZip(await zipOf(listFile([act('indoor_cardio', '2026-12-13T12:00:00', 'Cardio', { min: 60, hr: 130 })])), 'mi')).items); check('an answer given for the CSV holds for the zip', plan.fresh[0]?.sport === 'BJJ')

// A long history, in a zip made by another program (compressed, sizes written after each file), without reading it all at once.
const years = Array.from({ length: 6000 }, (_, i) => act(['running', 'indoor_cardio', 'walking'][i % 3], new Date(Date.UTC(2026, 11, 20, 12) - i * 12 * 36e5).toISOString().slice(0, 19), i % 3 === 1 ? 'BJJ' : 'x', { min: 40 + i % 50, km: 6, hr: 140 }))
if (spawnSync('zip', ['-v']).status === 0) {
  const dir = mkdtempSync(tmpdir() + '/garmin-'), at = `${dir}/DI_CONNECT/DI-Connect-Fitness`; mkdirSync(at, { recursive: true })
  for (let i = 0; i < 6; i++) writeFileSync(`${at}/a@b.c_${i * 1000}_summarizedActivities.json`, JSON.stringify([{ summarizedActivitiesExport: years.slice(i * 1000, (i + 1) * 1000) }]))
  writeFileSync(`${dir}/DI_CONNECT/big.fit`, randomBytes(3e7))
  spawnSync('sh', ['-c', 'zip -qr plain.zip DI_CONNECT; zip -qr -fz wide.zip DI_CONNECT; zip -qr - DI_CONNECT | cat > piped.zip'], { cwd: dir })
  for (const name of ['plain.zip', 'wide.zip', 'piped.zip']) {
    let bytes = 0; const real = new Blob([readFileSync(`${dir}/${name}`)]), slow = Object.assign(Object.create(null), { name, size: real.size, slice: (a, b) => { bytes += Math.min(b, real.size) - a; return real.slice(a, b) } })
    const { items } = await readGarminZip(slow, 'mi'); check(`${name}: 6,000 activities, and the big file is left alone`, items.length === 6000 && bytes < 1e7)
  }
  rmSync(dir, { recursive: true })
}
await fresh(); let from = Date.now(); await bringZip(await zipOf(...Array.from({ length: 6 }, (_, i) => listFile(years.slice(i * 1000, (i + 1) * 1000), i * 1000)))); plan = await bringZip(await zipOf(listFile(years)))
check('years of history go in once, quickly', S.activity.length === 2000 && S.session.length === 2000 && plan.known === 4000 && Date.now() - from < 5000)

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
check('no focus: today’s focus comes from the log', ideas()[0].text.includes('Mount') || ideas()[0].text.includes('mount'))
await save({ ...S.settings, focus: { k: 'Half guard|Bottom', from: daysAgo(8), weeks: 3 } })
check('a focus knows its week', focusBlock().week === 2 && !focusBlock().over && focusBlock().name === 'Half guard bottom')
check('today’s focus follows it, and nothing else', ideas().every(f => f.goalId) && ideas()[0].goalId === 'side')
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
let days = Array.from({ length: 28 }, (_, i) => [daysAgo(i), pick(daysAgo(i))])
const lighter = days.filter(([d]) => loadPlan(d).mode === 'light')
check('it only ever talks about BJJ', days.every(([, p]) => ['class', 'light', 'rest', 'off'].includes(p.kind) && !/\brun\b|miles|\bmi\b/i.test(p.title + p.why)))
check('a heavy but usual month is never called too much', days.every(([d, p]) => !['light', 'rest'].includes(p.kind) || loadPlan(d).mode === 'light'))
check('one week in four is a lighter one', lighter.length <= 7 + 6 && lighter.every(([, p]) => p.kind === 'off' || /lighter week/.test(p.why)))
check('no class on a day that never has one', days.every(([d, p]) => [0, 6].includes(parseD(d).getDay()) === (p.kind === 'off')))
const on = (n, distance) => { const d = parseD(today()); d.setDate(d.getDate() + n); return { id: 'race', date: isoDate(d), distance, name: '' } }
const nextOn = wd => { const d = new Date(); do d.setDate(d.getDate() - 1); while (d.getDay() !== wd); return isoDate(d) } // the latest past Tuesday, say
const racing = async (day, n, distance) => { const d = parseD(day); d.setDate(d.getDate() + n); await save({ ...S.settings, lightSkip: loadPlan(day).from, races: [{ id: 'race', date: isoDate(d), distance, name: '' }] }); return pick(day) }
const tue = nextOn(2)
check('race day', (await racing(tue, 0, '10K')).kind === 'race')
check('the day before a race is rest', (await racing(tue, 1, 'Half marathon')).kind === 'rest')
check('close to a race, class is light', /half marathon is 6 days away/.test((await racing(tue, 6, 'Half marathon')).why) && pick(tue).kind === 'light')
check('further out, it isn’t', (await racing(tue, 9, 'Half marathon')).kind === 'class')
check('a 10K needs fewer light days than a half', (await racing(tue, 6, '10K')).kind === 'class' && (await racing(tue, 4, '10K')).kind === 'light')
check('after a race, light again', (await racing(tue, -2, 'Half marathon')).kind === 'light')
await save({ ...S.settings, races: [] })
await saveMany([1, 2].map(n => { const d = parseD(tue); d.setDate(d.getDate() - n); return run('huge' + n, isoDate(d), { distance: 20, minutes: 240, rpe: 9 }) }))
check('big runs count: BJJ gives way when the whole week is heavy', pick(tue).kind !== 'class')
await save({ ...S.settings, checkin: { date: today(), sleep: 'poor', energy: 'low' } }); check('a bad night and no energy means rest', suggestion().kind === 'rest'); await save({ ...S.settings, checkin: null })
await save(cls('now', today())); check('once class is in, it says so', suggestion().kind === 'done')
await fresh(); await saveMany(busy.filter(x => x.date < daysAgo(9))); check('back after a gap: ease in', pick(today()).kind === 'off' || /ease back in/.test(pick(today()).why))

// ---------- What a week adds up to ----------
await fresh(); await saveMany([
  cls('o1', '2026-12-01', { rpe: 6, minutes: 90, garmin: { key: '2026-12-01T18:30:00', avgHr: 140, calories: 700 } }), cls('o2', '2026-12-02', { rpe: 5, minutes: 60 }),
  run('o3', '2026-12-03', { rpe: 4, minutes: 30, distance: 3.2, garmin: { key: '2026-12-03T07:00:00', avgHr: 160, calories: 350 } }),
  { id: 'o4', kind: 'activity', type: 'Strength training', date: '2026-12-04', minutes: 40, rpe: 5 }, { id: 'o5', kind: 'activity', type: 'Skiing', date: '2026-12-05', minutes: 130, rpe: 3 }, cls('out', '2026-12-08')])
const week = output('2026-11-30', '2026-12-06')
check('each session counts once, as minutes × effort', week.load === 540 + 300 + 120 + 200 + 390 && week.n === 5 && week.minutes === 350)
check('calories and heart rate sit beside it, from the sessions that have them', week.calories === 1050 && week.counted === 2 && week.heart === 145)
check('split by kind', week.kinds.map(k => k.name).join() === 'BJJ,Skiing,Lifting,Running' && week.kinds.find(k => k.name === 'Running').dist.toFixed(1) === '3.2' && week.kinds[0].n === 2)
check('an empty week is empty', !output('2025-01-06', '2025-01-12').n)

// ---------- The question on Home ----------
const asks = async (hour, ...recs) => { await fresh(); await saveMany(recs); return nextQuestion(hour) }, skip = (key, date = today()) => save({ ...S.settings, askSkip: skipped(key, date) })
const noted = n => cls('told' + n, daysAgo(n), { worked: 'Framing' }), backed = { ...S.settings, lastBackup: today(), id: 'settings_main', kind: 'settings', askSkip: null, checkin: null, races: null, focus: null }
let q = await asks(19); check('a new journal: did you train today?', q.key === 'trained' && q.answers.map(a => a.act).join() === 'new-session,new-run,new-lift,new-activity,new-activity' && q.answers.every(a => a.date === today()))
await skip('trained'); check('“not today” puts it away, and nothing nags an empty journal', nextQuestion(19) === null)
q = await asks(7, noted(1), backed); check('in the morning: how you slept', q.key === 'sleep')
await save({ ...S.settings, checkin: { date: today(), sleep: 'good' } }); check('then your energy', nextQuestion(7).key === 'energy')
await save({ ...S.settings, checkin: { date: today(), sleep: 'good', energy: 'ok' } }); check('then today', nextQuestion(7).key === 'trained' && nextQuestion(7).date === today())
q = await asks(7, noted(2), backed); await skip('sleep'); await skip('energy'); check('yesterday, if nothing got logged', nextQuestion(7).date === daysAgo(1))
await skip('trained', daysAgo(1)); check('a day off yesterday isn’t asked twice', nextQuestion(7).date === today())
check('in the evening it doesn’t ask about sleep', (await asks(19, noted(1), backed)).key === 'trained')
q = await asks(19, cls('g', daysAgo(1), { notes: '', garmin: { key: daysAgo(1) + 'T18:00:00' } }), backed); check('a class Garmin brought in gets its questions', q.text === 'How was class yesterday?' && q.answers[0].id === 'g')
check('once you’ve said how hard it was, it leaves you alone', (await asks(19, cls('g', daysAgo(1), { notes: '', rpe: 7 }), backed)).key === 'trained')
await asks(19, cls('g', daysAgo(1), { notes: '' }), backed); await skip(q.key); check('one at a time: skipping shows the next', nextQuestion(19).key === 'trained')
check('an old class without notes is left alone', (await asks(19, cls('g', daysAgo(5), { notes: '' }), backed)).key === 'trained')
await asks(19, cls('d', today(), { worked: 'x' })); const later = nextQuestion(19); check('after you’ve logged, what’s due', ['backup', 'review'].includes(later.key))
await asks(19, cls('d', today(), { worked: 'x' }), noted(1), { ...backed, reviewedWeek: 'x' }, { id: 'rx', kind: 'roll', date: daysAgo(3), position: 'Mount', role: 'Top', result: 'worked', reasons: [], tryNext: 'Hip in first', tryStatus: 'open' })
q = nextQuestion(19); if (q?.key === 'review') { await skip('review'); q = nextQuestion(19) } check('then an idea from a roll, in your words', q.quote === 'Hip in first' && q.answers.map(a => a.status).join() === 'worked,failed')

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
p = await planFor([1, 1, .6, 1, 1], ...[1, 2, 3, 4].map(i => run('j' + i, dayOf(i, 1), { minutes: 40, rpe: 5 })), run('jump', dayOf(0, 0), { minutes: 90, rpe: 6 })); check('running counts toward the week', p.state === 'under' && p.types[1].now === 540)
p = await planFor([1, 1, .6, 1, 1], ...[0, 0].map((n, i) => ({ id: 'l' + i, kind: 'activity', type: 'Strength training', date: dayOf(0, 0), minutes: 40, rpe: 5, exercises: [{ name: 'Squat', sets: 3, reps: 8, weight: 135 }] }))); check('lifts count on their own line', p.types[2].name === 'Lifts' && p.types[2].now === 400)
await exportBackup(); const LIFTS = shared.file; await fresh(); await importBackup(LIFTS); await reload(); check('sets and reps come back from a backup', S.activity[0].exercises[0].weight === 135)
await fresh(); const beat = (id, avgHr, maxHr) => run(id, '2026-12-01', { rpe: '', intensity: 'Moderate', minutes: 10, garmin: { key: id, avgHr, maxHr } })
await saveMany([beat('a', 120, 190), beat('b', 152, 190), beat('c', 171, 190), beat('d', 152, 240)]); const [ha, hb, hc] = S.activity.map(loadOf)
check('without an effort tap, heart rate sets a run’s effort, and one wild reading is ignored', ha === 30 && hb === 60 && hc === 80)
check('your own tap always wins', loadOf({ ...S.activity[0], rpe: 9 }) === 90)

// ---------- How each round went ----------
const roll = (id, date, more) => ({ id, kind: 'roll', date, sessionId: '', partner: '', level: 'Unknown', position: '', role: '', result: 'broke', reasons: [], what: '', tryNext: '', ...more })
const TAPPED = ['worked', '', 'broke', 'worked', 'partial']
await fresh(); await saveMany([cls('e1', today(), { rpe: '', notes: '', results: TAPPED }), roll('t3', today(), { sessionId: 'e1', round: 3, result: 'partial', position: 'Mount', role: 'Bottom' })])
check('a round you told more about has the last word', roundResults(S.session[0]).join() === 'worked,,partial,worked,partial' && S.session[0].results.join() === TAPPED.join())
check('every round counts once in its week', (w => w.n === 4 && w.worked === 2 && w.partial === 2 && w.broke === 0)(weekReview().rolls))
await save({ ...S.roll[0], sessionId: '' }); check('a roll whose class is gone still counts', weekReview().rolls.n === 5)
await exportBackup(); const TAPS = shared.file; await fresh(); await importBackup(TAPS); await reload(); check('round taps come back from a backup', S.session[0].results.join() === TAPPED.join())
check('an older class has no taps, and says nothing', roundResults(cls('old', '2026-01-01')).length === 0)

// A month where every round is tapped must read the same as one where only the told rounds were kept.
const months = [...Array(12)].flatMap((_, i) => [cls('m' + i, daysAgo(i * 4)), roll('n' + i, daysAgo(i * 4), { sessionId: 'm' + i, round: 1, level: i % 2 ? 'Purple' : 'Blue', result: i % 3 ? 'broke' : 'worked', position: 'Half guard', role: 'Bottom', reasons: i % 3 ? ['Frames'] : [] })])
const reads = () => JSON.stringify([monthlySeries(3), problemTrends(), hardestMatchup(S.roll)])
await fresh(); await saveMany(months.map(x => ({ ...x }))); const UNTAPPED = reads(); await saveMany(S.session.map(s => ({ ...s, results: TAPPED }))); check('taps don’t move your success rate, trends or matchups', reads() === UNTAPPED)
await fresh(); await saveMany(['Mount|Bottom', 'Half guard|Top', 'Half guard|Top', 'Standing|Neutral', '|'].map((k, i) => roll('u' + i, daysAgo(i), { position: k.split('|')[0], role: k.split('|')[1] }))); check('your usual spots come most often first, and blanks don’t count', usualSpots()[0] === 'Half guard|Top' && usualSpots().length === 3)
await fresh(); await save(roll('b1', today(), { round: 2 })); check('a round with no position is never a situation to study', !candidates().length)
await save(roll('b2', daysAgo(1), { result: 'worked', tryNext: 'Hip in first', tryStatus: 'open' })); check('an idea without a position still reads right', candidates()[0]?.prompt === 'You planned to test “Hip in first”. How will you set it up in your next roll?')
check('a class with only round taps isn’t asked about again', (await asks(19, cls('g', daysAgo(1), { notes: '', results: ['worked'] }), backed)).key === 'trained')

// The new settings travel in a backup.
await fresh(); await saveMany([cls('c', '2026-12-01')]); await save({ ...S.settings, focus: { k: 'Mount|Top', from: '2026-12-01', weeks: 4 }, races: [on(30, '10K')] }); await exportBackup(); const NEW = shared.file
await fresh(); await importBackup(NEW); await reload(); check('focus and races come back from a backup', S.settings.focus.k === 'Mount|Top' && S.settings.races.length === 1)

// Live roll: every position can be drawn, the ladder opens in order, and good taps win.
const poses = [...Object.values(POSES), ...FINISHES.map(f => f[1]).filter(f => f.bodies)]
check('every position has two whole bodies', Object.keys(MENU).every(k => POSES[k.split('|')[0]]) && poses.every(x => x.bodies.every(b => b.p.length === 22 && b.p.every(Number.isFinite))))
check('the ladder opens one at a time', nextUp([]).id === LADDER[0].id && !isOpen(LADDER[1].id, []) && isOpen(LADDER[1].id, [LADDER[0].id]) && nextUp(LADDER.map(x => x.id)) === null)
await fresh(); let taps = 0, fair = true, shownAll = true
for (let n = 0; n < 200; n++) for (const g = newRoll(Object.keys(STARTS)[n % 4], LADDER[n % 6].id); !g.over;) {
  const i = n % g.options.length, tap = tapFor(g, i)
  play(g, i, tap && 'hit')
  if (tap) { taps++; fair &&= tap.zones.every(z => z >= 0.02 && z < 0.5) && (tap.kind === 'finish' ? g.over?.result === 'win' : !!g.log[0].worked) }
  shownAll &&= g.log[0].beats.length > 0 && g.log[0].beats.map(b => b.text).join(' ') === g.log[0].text
}
check('landing every tap finishes it, or gets you out', taps > 30 && fair)
check('the figures are told everything the log says', shownAll)
const green = (at, id) => { const g = Object.assign(newRoll('standing', 'even'), { momentum: false }, at); g.options = [{ id }]; const t = tapFor(g, 0); return t.zones.at(-1) * t.pace }
const greens = [green({ pos: 'Standing', role: 'Neutral' }, 'c:standing-guillotine'), green({ pos: 'Closed guard', role: 'Bottom' }, 'c:kimura'), ...[0, 1, 2].map(momentum => green({ pos: 'Mount', role: 'Top', momentum }, 'c:armbar-from-mount'))]
check('the more control, the easier the finish', greens.every((x, i) => !i || x > greens[i - 1] * 1.2))

// The sequences: every move can be played where it's written, and following one always leads through it.
check('every sequence plays to its last step', TAUGHT.length > 20 && TAUGHT.every(l => l.steps.length === WRITTEN[l.id] && l.steps.every(x => x.who === 'them' ? x.label : x.why)))
const follow = l => { const g = newRoll(l.start, 'noodle', { line: l }); while (!g.over) { const i = g.options.findIndex(o => g.threat ? o.defend : lineStep(g) && o.step >= 0); if (i < 0 && lineStep(g) && !g.threat) return 'lost'; play(g, Math.max(0, i), tapFor(g, Math.max(0, i)) && 'hit') } return l.steps.every((x, k) => x.who === 'them' || g.line.hit.includes(k)) }
check('and you can find every step', TAUGHT.every(l => { for (let n = 0; n < 300; n++) { const done = follow(l); if (done === 'lost') return false; if (done) return true } return false }))
const rolled = [], spots = []; for (let n = 0; n < TAUGHT.length; n++) { const l = pickLine({ seen: rolled }); rolled.push(l.id); spots.push(l.start) }
check('no sequence repeats until you’ve seen them all', new Set(rolled).size === TAUGHT.length && spots.filter((k, i) => k === spots[i - 1]).length < 4)
check('one you take out stays out', Array.from({ length: 80 }, () => pickLine({ start: 'Mount|Top', out: ['high-mount-to-the-back'] }).id).every(id => id === 'high-mount-to-cross-choke'))
const kept = TAUGHT[0]; await save({ id: 'mine', kind: 'seq', name: kept.name, position: 'Closed guard', role: 'Bottom', nodes: kept.steps.map((x, i) => ({ id: 'n' + i, parentId: i ? 'n' + (i - 1) : null, who: x.who, label: x.label || '', techId: x.id || '', note: x.why || '' })) })
check('a saved one becomes yours to roll', yours().length === 1 && yours()[0].steps.length === kept.steps.length && yours()[0].steps[0].why === kept.steps[0].why)

// The people you log, as partners in the game. Every name here is made up.
const TEST = 'Test Partner', met = (id, n, more = {}) => roll(id, daysAgo(n), { partner: TEST, level: 'Unknown', size: '', styles: [], position: 'Half guard', role: 'Top', reasons: [], moves: [], chain: [], ...more })
const kimura = { techId: 'c:kimura-from-half-guard', outcome: 'caughtBy' }, knee = outcome => ({ techId: 'c:knee-cut-pass', outcome })
await fresh(); check('nobody to roll with until you name someone', !sparring().length)
await save(met('p1', 3, { level: 'Brown', size: 'Heavier' })); const first = sparring()[0]
check('a name on a roll becomes a partner', first.name === TEST && first.belt === 'Brown' && /^Only 1 roll .*their belt and size/.test(knownOf(first)))
await save(met('p2', 2, { partner: 'Newer Partner' })); check('someone new comes first', sparring()[0].name === 'Newer Partner' && /someone at your level/.test(knownOf(sparring()[0])))
const you = async (result, n, more) => { await fresh(); await saveMany(Array.from({ length: n }, (_, i) => met('q' + i, i, { result, ...more }))); return sparring()[0] }
const even = await you('partial', 1), losing = [await you('broke', 2), await you('broke', 12)], winning = [await you('worked', 2), await you('worked', 12)]
check('the more you log, the closer they get to how it really goes', losing[1].you < losing[0].you && losing[0].you < even.you && even.you < winning[0].you && winning[0].you < winning[1].you && losing[1].sweep < winning[1].sweep)
check('a heavier, higher belt starts out harder', (await you('partial', 1, { level: 'Black', size: 'Heavier' })).you < even.you && even.you < (await you('partial', 1, { size: 'Lighter' })).you)
const often = await you('broke', 6, { moves: [kimura, knee('tried')] }), open = await you('worked', 6, { moves: [knee('landed')] })
check('what you land gets easier, what they stop gets harder', open.edge['c:knee-cut-pass'] > 0.1 && often.edge['c:knee-cut-pass'] < -0.1 && !often.edge['c:kimura-from-half-guard'])
const theirMoves = (foe, id) => { let n = 0; for (let i = 0; i < 600; i++) { const g = newRoll('Half guard|Top', foe); g.options = [{ id: 'c:knee-cut-pass' }]; play(g, 0, 'miss'); n += g.threat?.id === id } return n / 600 }
check('they go for what has caught you', theirMoves(often, 'c:kimura-from-half-guard') > 0.25 && theirMoves(open, 'c:kimura-from-half-guard') < 0.15)
await fresh(); await save({ id: 'g1', kind: 'round', date: today(), partner: TEST, position: 'Mount', role: 'Bottom', side: 'Bottom', tries: 5, wins: 1, losses: 4, moves: [] })
check('positional rounds count too', sparring()[0].n === 1 && sparring()[0].you < even.you)
await fresh(); await save(met('p1', 3)); const before = sparring()[0].id
await saveMany([{ id: 'partner_t', kind: 'partner', name: TEST, belt: 'Blue', size: 'Lighter', styles: ['Wrestler'], notes: [], look: { cut: 'Bun' } }, { ...S.roll[0], partnerId: 'partner_t' }])
check('making a profile keeps them the same person', sparring().length === 1 && sparringWith(before)?.id === 'real:partner_t' && sparringId(S.roll[0]) === 'real:partner_t' && sparring()[0].belt === 'Blue')
let whole = true
for (const foe of [even, often, open, losing[1], sparring()[0]]) for (let n = 0; n < 150; n++) for (const g = newRoll(Object.keys(MENU)[n % Object.keys(MENU).length], foe, { personal: n % 2 === 0, rehearse: true }); !g.over;) {
  const i = Math.floor(Math.random() * g.options.length), tap = tapFor(g, i)
  whole &&= g.options.length >= 3 && (!tap || tap.zones.every(z => z >= 0.02 && z < 0.5))
  play(g, i, tap && ['hit', 'close', 'miss'][n % 3])
}
check('every roll with them plays to the end', whole)

done()
