// node tests/run-recall.js [-v]: bringing back your last class. When Home asks, what there is to tap, and what
// saving it does to the class. Made-up entries.
import { check, done, newPhone } from './phone.js'
import { S, load, keepMany, saveMany, saveSettings } from '../js/store.js'
import { nextQuestion, skipped } from '../js/ask.js'
import { compare, landingsFor, lastClass, loggedIn, movesAt, movesIn, readWalk, startsFor, withWalks } from '../js/recall.js'
import { masteryOf, techById } from '../js/model.js'
import { legal, legalFrom } from '../js/rules.js'
import { bring, ideas } from '../js/bring.js'
import { studyNext } from '../js/studynext.js'
import { coaching } from '../js/coach.js'
import { gamePlan, isPlace } from '../js/gameplan.js'
import { TABLE } from '../js/sim.js'
import { daysAgo, today } from '../js/util.js'

const DAY = 864e5
const klass = (id, days, more = {}) => ({ id, kind: 'session', type: 'Gi', date: daysAgo(days), minutes: 60, rpe: 6, focus: [], drilled: ['c:double-leg'], reps: [], photos: [], createdAt: Date.now() - days * DAY, updatedAt: Date.now() - days * DAY, ...more })
const start = async (...recs) => { newPhone(); await load(); await saveSettings({ lastBackup: today() }); await keepMany(recs) }
const asks = (hour = 13) => nextQuestion(hour)?.key

// ---------- When it asks ----------
await start(klass('a', 1), klass('b', 3))
check('it asks about the last class, at midday', asks() === 'recall a' && lastClass().id === 'a')
check('in the evening, whether you trained today comes first', asks(18) === 'trained')
await saveSettings({ askSkip: skipped('trained', today()) })
check('and then your last class', asks(18) === 'recall a')
await saveSettings({ recalled: 'a' })
check('skipped or answered, it doesn’t come back, and an older class doesn’t take its place', !lastClass())
await start(klass('a', 1), klass('t', 0))
check('not once you’ve trained today', !lastClass())
await start(klass('a', 1, { updatedAt: Date.now() }))
check('not on the day you wrote about it', !lastClass())
await start(klass('a', 7))
check('not after a week', !lastClass())
await start(klass('a', 1, { type: 'Open mat' }))
check('not after an open mat', !lastClass())
await start(klass('a', 1, { rpe: '', drilled: [] }))
check('a class with nothing on it is asked how it was', asks() === 'class a')
await saveSettings({ askSkip: skipped('class a', today()) })
check('and not about what you drilled on the same day', asks() === 'trained')

// ---------- The walk ----------
const WALK = ['Standing|Neutral', 'Takedown', 'c:double-leg', 'Half guard|Top', 'Pass', 'c:knee-cut-pass', 'Side control|Top', 'Submission', 'c:americana', 'finish']
const w = readWalk(WALK)
check('the taps read back as moves in order', w.steps.map(s => s.id).join() === 'c:double-leg,c:knee-cut-pass,c:americana' && w.steps[1].from === 'Half guard|Top' && !w.k && !w.open)
check('taking taps off goes back one question at a time', readWalk(WALK.slice(0, 1)).k === 'Standing|Neutral' && readWalk(WALK.slice(0, 2)).open.kind === 'Takedown' && readWalk(WALK.slice(0, 3)).open.id === 'c:double-leg' && readWalk(WALK.slice(0, 4)).k === 'Half guard|Top')
check('a move that stays leaves you where you were', readWalk(['Mount|Top', 'Control', 'c:high-mount', 'stay']).k === 'Mount|Top')
check('stopping before you say where it landed keeps the move', movesIn([WALK.slice(0, 3)]).join() === 'c:double-leg')

// ---------- What there is to tap ----------
await start(klass('a', 1))
const everywhere = Object.keys(TABLE)
check('every main position is a place to start, and the last one you used comes first', startsFor([['Mount|Top'], []])[0] === 'Mount|Top' && startsFor([[]])[0] === 'Standing|Neutral')
check('every position has moves to tap', everywhere.every(k => movesAt(k).length > 0 && movesAt(k).every(techById)))
check('one that isn’t legal at your belt is there too, after all the others', everywhere.every(k => !movesAt(k).map(id => legal(id)).join().includes('false,true')) && movesAt('Leg entanglement|Bottom').some(id => !legal(id)))
check('every move has somewhere to land, without repeats', everywhere.every(k => movesAt(k).every(id => { const l = landingsFor(id, k); return l.length > 1 && new Set(l).size === l.length && l.every(x => ['finish', 'stay'].includes(x) || TABLE[x] || isPlace(x)) })))
check('a takedown lands in a guard first', landingsFor('c:double-leg', 'Standing|Neutral')[0] === 'Half guard|Top' && landingsFor('c:double-leg', 'Standing|Neutral').at(-1) === 'stay')
check('pulling guard lands you on the bottom', landingsFor('c:guard-pull', 'Standing|Neutral').filter(isPlace).every(k => k.endsWith('Bottom')))
check('a pass doesn’t land back in closed guard', !landingsFor('c:knee-cut-pass', 'Half guard|Top').includes('Closed guard|Top') && landingsFor('c:knee-cut-pass', 'Half guard|Top')[0] === 'Side control|Top')
check('a submission can finish', landingsFor('c:americana', 'Side control|Top')[0] === 'finish')
await saveSettings({ knows: { 'Standing|Neutral': { moves: ['c:ouchi-gari'], done: true } } })
check('your own moves come first', movesAt('Standing|Neutral')[0] === 'c:ouchi-gari')
await saveMany([{ id: 'lesson_x', kind: 'lesson', from: 'X', n: 0, title: 'X', section: 'X', parts: [{ title: 'Trips', at: ['Standing|Neutral'], moves: ['c:kosoto-gari', 'c:knee-cut-pass'], vs: [], cues: [] }] }])
check('then your lessons’, when they start from there', movesAt('Standing|Neutral')[1] === 'c:kosoto-gari' && !movesAt('Standing|Neutral').includes('c:knee-cut-pass'))

// ---------- What you logged next to it, and saving ----------
const a = () => S.session.find(s => s.id === 'a')
await keepMany([{ ...a(), drilled: ['c:double-leg', 'c:torreando-pass'], focus: ['Open guard'], notes: 'Mine', reps: [{ techId: 'c:armbar-from-guard', count: 10 }] }])
const both = compare(a(), [WALK])
check('what you got, and what’s new', loggedIn(a()).length === 3 && both.got.join() === 'c:double-leg' && both.fresh.join() === 'c:knee-cut-pass,c:americana')
const before = JSON.stringify(a())
withWalks(a(), [WALK])
check('looking changes nothing on the class', JSON.stringify(a()) === before)
await saveMany([withWalks(a(), [WALK, ['Mount|Top']])])
check('saving adds to what was there', a().drilled.join() === 'c:double-leg,c:torreando-pass,c:knee-cut-pass,c:americana' && a().focus.join() === 'Open guard,Standing' && a().notes === 'Mine' && a().reps.length === 1)
check('the order is kept, without the start you never followed', a().walks.length === 1 && a().walks[0].join() === WALK.join())
check('it counts as drilled, never as tried or landed', masteryOf(techById('c:americana')).level === 2 && Object.values(gamePlan().nodes).every(x => x.moves.every(m => !m.landed && !m.tried)))

// ---------- A move your class taught that isn't legal at your belt ----------
const HOOKS = ['Leg entanglement|Bottom', 'Submission', 'c:inside-heel-hook', 'finish'], BAR = ['Closed guard|Bottom', 'Submission', 'c:kneebar', 'finish']
const banned = [HOOKS, BAR].map(w => w[2])
check('both are in the library, and neither is legal for you', banned.every(id => techById(id) && !legal(id) && legalFrom(id)))
await saveMany([withWalks(a(), [HOOKS, BAR])])
check('it saves on the class like any other', banned.every(id => a().drilled.includes(id)))
const said = JSON.stringify([ideas(), bring(), studyNext(), coaching(), gamePlan().gaps.flatMap(g => g.suggest || [])])
check('and nothing suggests it', banned.every(id => !said.includes(id) && !said.toLowerCase().includes(techById(id).name.toLowerCase())))
done()
