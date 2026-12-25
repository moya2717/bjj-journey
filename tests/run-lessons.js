// node tests/run-lessons.js [-v]: bringing in an instructor's lessons, updating them, and which cue turns up when.
// The list here is made up.
import { check, done, newPhone, pause, shared } from './phone.js'
import { S, load, save, saveMany, written } from '../js/store.js'
import { exportBackup, importBackup } from '../js/backup.js'
import { cueToday, cuesFor, cuesForRoll, cuesOn, lessons, lessonsFor, opens, partsAt, partsFor, planLessons, readLessons, who } from '../js/classnotes.js'
import { chartNodes } from '../js/flowchart.js'
import { yours } from '../js/lines.js'
import { find } from '../js/find.js'
import { UI } from '../js/ui.js'
import { candidates } from '../js/scenarios.js'
import { todaysFocus } from '../js/loop.js'
import { today } from '../js/util.js'

// The screens only need somewhere to listen.
globalThis.document = { addEventListener() {}, querySelector: () => ({ classList: { add() {}, remove() {} } }) } // a toast needs somewhere to go
globalThis.addEventListener = globalThis.scrollTo = () => {}
const { actions, coachChips, coachCues, lessonPage, lessonsAt, lessonsCards, lessonsHub, moveLessons, spotLessons } = await import('../js/views/classnotes.js')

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
const html = coachCues(cuesForRoll(S.roll[0])) + coachChips(cuesForRoll(S.roll[0])) + moveLessons('c:knee-shield') + spotLessons('Half guard|Bottom') + lessonsHub('Test lessons')
check('each with a link to its lesson', html.split(`href="${site}half"`).length > 4 && html.includes('Your instructor') && html.includes('data-cue="Frame one"'))
await bring(file([{ title: '<img src=x onerror=alert(1)>', url: site + 'x', parts: [part('<b>', ['Mount|Top'], ['<script>'], {})] }]))
check('a list can’t slip code into the page', !/<img|<script/.test(lessonsHub('Test lessons') + spotLessons('Mount|Top') + coachCues(cuesFor({ at: ['Mount|Top'] }))))

// ---------- Class notes with no page on the web, next to the first list ----------
const NOTES = [
  { section: 'Half guard', title: 'Week 1', about: 'Made-up week', parts: [
    { title: 'Underneath', at: ['Half guard|Bottom'], about: 'Made-up thinking', cues: [{ text: 'Note frame', why: ['Frames'] }, 'Note one'], videos: [{ title: 'Clip', url: site + 'clip' }, { title: 'Bad', url: 'javascript:1' }] }] },
  { section: 'Turtle', title: 'Week 2', chart: { title: 'Test chart', at: 'Turtle|Top', steps: [
    { title: 'Start', move: 'Spiral ride', next: [{ to: 2 }, { they: 'They turn', to: 4 }, { to: 9 }] },
    { title: 'Choke', move: 'Clock choke', tip: 'Tip two', next: [{ they: 'They hide the neck', to: 3 }, { they: 'Still hidden', to: 4 }] },
    { title: 'Bait', move: 'Crucifix', next: [{ to: 2 }] },
    { title: 'Finish', move: 'Anaconda choke' }] } },
  { section: 'Turtle', title: 'Empty week' }]
const notes = (list = NOTES) => file(list, { name: 'Test notes', by: 'Your coach' })
await fresh(); await bring(file())
plan = await bring(notes())
check('a second list joins the first and takes nothing out', plan.fresh.length === 2 && !plan.gone.length && S.lesson.length === 5)
check('a week with nothing in it and no page is left out', !S.lesson.some(l => l.title === 'Empty week'))
const week = n => S.lesson.find(l => l.title === 'Week ' + n)
await save({ ...week(1), mine: 'week note', done: '2026-12-02' })
plan = await bring(notes([{ ...NOTES[0], about: 'Newer' }, NOTES[1]]))
check('it updates by title, and what you added stays', S.lesson.length === 5 && plan.changed.length === 1 && week(1).about === 'Newer' && week(1).mine === 'week note')
plan = await bring(file())
check('and the first list leaves the notes alone', !plan.gone.length && S.lesson.length === 5)
await exportBackup(); const both = shared.file
await fresh(); await importBackup(both); await written(); await load()
check('both are in the backup, chart and all', S.lesson.length === 5 && week(2).chart.steps.length === 4 && week(1).mine === 'week note')
check('each says whose it is', who(week(1)) === 'Your coach' && who(half()) === 'Your instructor')
check('and opens where it lives', opens(half()).url === site + 'half' && opens(week(1)).act === 'lesson-open')
check('only real links to videos', week(1).parts[0].videos.map(v => v.title).join() === 'Clip')
check('equal cues take turns between the two', cuesFor({ at: ['Half guard|Bottom'], why: ['Frames'] }).slice(0, 2).map(c => c.text).sort().join() === 'Frame one,Note frame')
const mixed = coachCues(cuesForRoll(roll({ reasons: ['Frames'] })))
check('a lost round shows both, under their names', ['Your coach', 'Your instructor', 'Note frame', 'Frame one', `data-id="${week(1).id}"`].every(x => mixed.includes(x)))
check('a form names a week without leading you out of it', !coachChips(cuesForRoll(roll({ reasons: ['Frames'] }))).includes('lesson-open'))

const [title, page, , back] = lessonPage(week(1).id)
check('a week opens here, with its thinking, cues and videos', title === 'Week 1' && ['Made-up thinking', 'Note one', site + 'clip', 'week note', '1 of 2', `data-id="${week(2).id}"`].every(x => page.includes(x)) && back === 'lessons:Test notes')
check('a week that’s gone leads back to the start', lessonPage('nope') === null)
check('each list has its card, and all of them one screen', lessonsCards().includes('Your coach') && lessonsCards().includes('Your instructor') && lessonsHub().includes('Test notes') && lessonsHub().includes('Test lessons') && !lessonsHub('Test notes').includes('Test closed guard'))
check('a position has the notes on it, from either side', lessonsAt('Half guard').includes('Week 1') && lessonsAt('Turtle').includes('Week 2') && spotLessons('Half guard|Bottom').includes('Made-up thinking') && !spotLessons('Half guard|Top').includes('Made-up thinking'))
check('the search reaches into weeks and charts', find('made up thinking')[0][0] === 'Your coach' && find('tip two')[0][1][0].act === 'lesson-open')

// ---------- A flow chart ----------
const chart = week(2).chart
check('an arrow to nowhere is dropped', chart.steps[0].next.length === 2)
check('a move they stopped brings the chart’s answer', cuesFor({ tried: ['c:clock-choke'], at: ['Turtle|Top'] })[0].text === 'They hide the neck? Bait')
const nodes = chartNodes(chart), paths = nodes.filter(n => !nodes.some(x => x.parentId === n.id)).map(n => { const out = []; for (let x = n; x; x = nodes.find(y => y.id === x.parentId)) out.unshift(x.label); return out.join(' > ') })
check('as a tree, a loop goes round once', paths.join(' | ') === 'Start > Choke > They hide the neck > Bait > Choke > Still hidden > Finish | Start > Choke > Still hidden > Finish | Start > They turn > Finish')
const press = (act, data) => actions[act]({ dataset: data, closest: () => null }), shows = () => lessonPage(week(2).id)[1], id = week(2).id
check('it starts at step 1, with their reactions and your choices', /Step 1 of 4/.test(shows()) && shows().includes('They turn') && shows().includes('Or you choose'))
press('chart-go', { id, to: '2' }); press('chart-go', { id, to: '3' })
check('a tap follows the arrow, and one can lead back', /Step 3 of 4/.test(shows()) && shows().includes('Back to 2. Choke'))
press('chart-back')
check('back a step', /Step 2 of 4/.test(shows()) && shows().includes('Tip two'))
press('chart-add', { id }); await written()
check('it goes into your sequences once, ready for the live roll', S.seq.some(s => s.fromMap === id && s.role === 'Top') && shows().includes('In your sequences') && yours().some(l => l.steps.length === 7))
press('lesson-open', { id })
check('a lesson opens from anywhere', UI.view === 'resources' && UI.sub.resources === 'lesson:' + id)
await bring(notes([{ title: '<img src=x>', about: '<script>', parts: [{ title: '"><img>', at: ['Mount|Top'], about: '<script>', cues: ['<script>'], videos: [{ title: '<img>', url: site + 'v' }] }], chart: { title: '<img>', at: 'Mount|Top', steps: [{ title: '<img>', tip: '<script>', next: [{ they: '<img>', to: 2 }] }, { title: '<img>' }] } }]))
const bad = S.lesson.find(l => l.title.startsWith('<img'))
check('notes can’t slip code into the page either', !/<img|<script/.test(lessonPage(bad.id)[1] + lessonsCards() + lessonsHub('Test notes') + spotLessons('Mount|Top') + lessonsAt('Mount')))

done()
