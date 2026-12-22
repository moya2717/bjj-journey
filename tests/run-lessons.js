// node tests/run-lessons.js [-v]: bringing in an instructor's lessons, updating them, and which cue turns up when.
// The list here is made up.
import { check, done, newPhone, pause, shared } from './phone.js'
import { S, load, save, saveMany, written } from '../js/store.js'
import { exportBackup, importBackup } from '../js/backup.js'
import { cueToday, cuesFor, cuesForRoll, cuesOn, lessons, lessonsFor, partsAt, partsFor, planLessons, readLessons } from '../js/classnotes.js'
import { candidates } from '../js/scenarios.js'
import { todaysFocus } from '../js/loop.js'
import { today } from '../js/util.js'

// The screens only need somewhere to listen.
globalThis.document = { addEventListener() {} }
globalThis.addEventListener = () => {}
const { coachChips, coachCues, lessonsHub, moveLessons, spotLessons } = await import('../js/views/classnotes.js')

const site = 'https://lessons.example/', part = (title, at, cues, more = {}) => ({ title, video: site + 'v', at, cues, ...more })
const LIST = [
  { section: 'Basics', title: 'Hello', url: site },
  { section: 'Half guard', title: 'Test half guard', url: site + 'half', about: 'Made up', parts: [
    part('General', ['Half guard|Bottom'], [{ text: 'General one' }, { text: 'Frame one', why: ['Frames'] }]),
    part('Shield', ['Half guard|Bottom'], ['Shield one', { text: 'Shield grips', why: ['Grips'] }], { moves: ['Knee shield'] }),
    part('Top', ['Half guard|Top'], ['Top one']) ] },
  { section: 'Closed guard', title: 'Test closed guard', url: site + 'closed', parts: [
    part('Counter', ['Closed guard|Top'], ['Counter one'], { vs: ['Hip bump sweep'] }),
    part('Clinch', ['Closed guard|Top'], ['Clinch one', { text: 'Kimura one', vs: ['Kimura'] }]) ] },
]
const file = (list = LIST, more) => JSON.stringify({ app: 'elmoya-lessons', name: 'Test lessons', lessons: list, ...more })
const bring = async json => { const plan = planLessons(readLessons(json)); await saveMany([...plan.fresh, ...plan.changed]); return plan }
const fresh = async () => { newPhone(); await load() }
const texts = list => list.map(c => c.text).join()

// ---------- Reading a list ----------
await fresh()
check('only a lesson list is one', !readLessons('nope') && !readLessons('{"records":[]}') && !readLessons('null') && readLessons(file()).lessons.length === 3)
const odd = readLessons(file([...LIST, LIST[1], { title: 'No link' }, { title: 'Bad link', url: 'javascript:alert(1)' }, { title: 'Odd', url: site + 'odd', parts: [part('P', ['Nowhere|Top'], ['x', '', { text: 'y', why: ['Luck'] }], { moves: ['No such move'], video: 'javascript:1' })] }]))
check('a page twice, or without a real link, is left out', odd.lessons.length === 4)
check('and so is any move, place or cause the app doesn’t know', JSON.stringify(odd.lessons[3].parts[0]) === JSON.stringify({ title: 'P', video: '', at: [], moves: [], vs: [], cues: [{ text: 'x', why: [] }, { text: 'y', why: [] }] }))

// ---------- Bringing it in, and again ----------
check('nothing shows before there are lessons', !cuesFor({ at: ['Half guard|Bottom'] }).length && !cueToday({ k: 'Half guard|Bottom' }) && !moveLessons('c:knee-shield') && !spotLessons('Mount|Top') && lessonsHub().includes('No lessons yet'))
let plan = await bring(file())
check('all of it comes in, in the site’s order', plan.fresh.length === 3 && lessons().map(l => l.title).join() === 'Hello,Test half guard,Test closed guard')
plan = await bring(file())
check('the same list again changes nothing', S.lesson.length === 3 && plan.same === 3 && !plan.changed.length && !plan.gone.length)
const half = () => S.lesson.find(l => l.title.includes('half'))
await save({ ...half(), mine: 'my note', done: '2026-12-01' })
plan = await bring(file([{ ...LIST[1], title: 'New half guard' }, LIST[2], { title: 'Fourth', url: site + 'four' }]))
check('a newer list updates without doubles', S.lesson.length === 4 && plan.fresh.length === 1 && plan.changed.some(l => l.title === 'New half guard'))
check('and keeps what you added', half().mine === 'my note' && half().done === '2026-12-01')
check('a lesson that left the list goes', plan.gone.map(l => l.title).join() === 'Hello')
check('unless you added something to it', planLessons(readLessons(file([LIST[2]]))).gone.every(l => !l.mine))

await exportBackup(); const backup = shared.file
await fresh(); await importBackup(backup); await written(); await load()
check('lessons and your notes on them are in the backup', S.lesson.length === 4 && half().mine === 'my note')
await pause(); await bring(file()); await importBackup(backup)
check('an older backup doesn’t undo a newer list', half().title === 'Test half guard' && half().mine === 'my note')

// ---------- The right cue ----------
await fresh(); await bring(file())
const roll = more => ({ id: 'r1', kind: 'roll', date: today(), result: 'broke', position: 'Half guard', role: 'Bottom', reasons: [], moves: [], chain: [], ...more })
const move = (techId, outcome) => ({ techId, outcome })
check('a round that worked has nothing to fix', !cuesForRoll(roll({ result: 'worked' })).length)
check('what went wrong comes first', cuesForRoll(roll({ reasons: ['Frames'] }))[0].text === 'Frame one')
check('a move you tried comes first', cuesForRoll(roll({ moves: [move('c:knee-shield', 'tried')] }))[0].part === 'Shield')
check('a move that landed isn’t the trouble', cuesForRoll(roll({ moves: [move('c:knee-shield', 'landed')] }))[0].text === 'General one')
check('trying something else leaves that move’s cues out', texts(cuesForRoll(roll({ moves: [move('c:lockdown', 'tried')] }))) === 'General one,Frame one')
check('it knows your side', texts(cuesForRoll(roll({ role: 'Top' }))) === 'Top one')
check('no position and no moves, no guess', !cuesForRoll(roll({ position: '', role: '', reasons: ['Frames'] })).length)
check('a position without lessons stays quiet', !cuesForRoll(roll({ position: 'Turtle', role: 'Top' })).length)
const turned = roll({ chain: [{ position: 'Half guard', role: 'Bottom', ...move('c:underhook-sweep', 'landed') }, { position: 'Closed guard', role: 'Top', ...move('c:hip-bump-sweep', 'caughtBy') }], moves: [move('c:underhook-sweep', 'landed'), move('c:hip-bump-sweep', 'caughtBy')] })
check('it goes by where the round turned and what caught you', texts(cuesForRoll(turned)) === 'Counter one,Clinch one')
check('one cue can answer its own move', cuesForRoll(roll({ position: 'Closed guard', role: 'Top', moves: [move('c:kimura', 'caughtBy')] }))[0].text === 'Kimura one')
check('a cause finds its cues anywhere', texts(cuesOn('Grips')) === 'Shield grips')
check('a move and a position find their parts', partsFor('c:hip-bump-sweep').length === 1 && partsFor('c:kimura')[0].title === 'Clinch' && partsAt('Half guard|Bottom').length === 2 && lessonsFor(['c:knee-shield', 'c:kimura']).length === 2)
const days = [0, 1, 2].map(d => cueToday({ k: 'Half guard|Bottom' }, d).text)
await save({ id: 'q1', kind: 'seq', name: 'Test', position: 'Half guard', role: 'Top', nodes: [] })
check('a sequence to work on brings its position’s cue', cueToday({ seqId: 'q1' }).text === 'Top one')
check('equally good cues take turns', new Set(days).size === 3)

// ---------- Where they show ----------
await save(roll({ reasons: ['Frames'] }))
check('in Study, next to the fix', candidates().find(s => s.id === 'roll:r1').coach[0].text === 'Frame one')
await save({ ...S.settings, focus: { k: 'Half guard|Bottom', from: today(), weeks: 3 } })
check('on what to bring to class', !!cueToday(todaysFocus()[0]))
const html = coachCues(cuesForRoll(S.roll[0])) + coachChips(cuesForRoll(S.roll[0])) + moveLessons('c:knee-shield') + spotLessons('Half guard|Bottom') + lessonsHub()
check('each with a link to its lesson', html.split(`href="${site}half"`).length > 4 && html.includes('Your instructor') && html.includes('data-cue="Frame one"'))
await bring(file([{ title: '<img src=x onerror=alert(1)>', url: site + 'x', parts: [part('<b>', ['Mount|Top'], ['<script>'], {})] }]))
check('a list can’t slip code into the page', !/<img|<script/.test(lessonsHub() + spotLessons('Mount|Top') + coachCues(cuesFor({ at: ['Mount|Top'] }))))

done()
