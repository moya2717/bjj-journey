// node tests/run-resources.js [-v]: what Study next picks, what it says it goes by, and the search. Made-up entries.
import { check, done, newPhone } from './phone.js'
import { S, load, save, saveMany } from '../js/store.js'
import { UI } from '../js/ui.js'
import { planLessons, readLessons } from '../js/classnotes.js'
import { nextBeltMoves, recordLine, spotRecord, studyNext } from '../js/studynext.js'
import { find } from '../js/find.js'
import { daysAgo, today } from '../js/util.js'

// The screens only need somewhere to listen.
globalThis.document = { addEventListener() {}, querySelector: () => null }
globalThis.addEventListener = () => {}
const { actions, view } = await import('../js/views/resources.js')

const site = 'https://lessons.example/'
const LIST = JSON.stringify({ app: 'elmoya-lessons', name: 'Test', lessons: [
  { section: 'Start', title: 'Hello', url: site },
  { section: 'Half guard', title: 'Half guard one', url: site + '1', parts: [{ title: 'Shield', at: ['Half guard|Bottom'], cues: [{ text: 'Elbow inside the knee', why: ['Frames'] }] }] },
  { section: 'Half guard', title: 'Half guard two', url: site + '2', parts: [{ title: 'Hips', at: ['Half guard|Bottom'], cues: ['Stay on your side'] }] }] })
const bring = () => saveMany(planLessons(readLessons(LIST)).fresh)
let n = 0
const roll = (position, role, result, more) => ({ id: 'r' + ++n, kind: 'roll', date: daysAgo(3), position, role, result, reasons: [], moves: [], chain: [], ...more })
const at = sub => { UI.sub.resources = sub; return view() }

// ---------- With nothing logged ----------
newPhone(); await load()
check('no rounds, no guess', !studyNext().length && nextBeltMoves().moves.length === 3)
check('and it says so, with a way to bring in lessons', /Once you log a round/.test(at('')) && at('').includes('data-lessons-file'))

// ---------- What to study next ----------
await saveMany([roll('Half guard', 'Bottom', 'broke', { reasons: ['Frames'] }), roll('Half guard', 'Bottom', 'partial', { reasons: ['Frames', 'Grips'] }), roll('Half guard', 'Bottom', 'worked'),
  roll('Mount', 'Bottom', 'broke'), roll('Back', 'Top', 'worked'), roll('Turtle', 'Top', 'broke', { date: daysAgo(90) })])
check('the spot that goes wrong most leads, and one that works stays out', studyNext().map(s => s.k).join() === 'Half guard|Bottom,Mount|Bottom')
check('it says what it’s for and what it goes by', /^For what you’re working on, “/.test(studyNext()[0].why) && studyNext()[0].why.endsWith('2 of your 3 rounds from here in the last 60 days didn’t go your way. Frames was the reason 2 times.'))
check('and when that’s too little', /^Your one round .* didn’t go your way\. That’s too few/.test(studyNext()[1].why))
check('a good record reads as one', /^Your one round .* went your way/.test(recordLine(spotRecord('Back|Top'))) && /^No rounds/.test(recordLine(spotRecord('Turtle|Top'))))
check('without lessons there’s still a fix and a map', !studyNext()[0].cue && studyNext()[0].cause === 'Frames' && studyNext()[0].map.id === 'half-guard-bottom')
check('a video only when it teaches a move from right there', !studyNext()[0].video && studyNext()[1].video.position === 'Mount')
await bring()
check('your instructor’s lesson on what went wrong', studyNext()[0].cue.text === 'Elbow inside the knee')
await save({ ...S.lesson.find(l => l.title === 'Half guard one'), done: today() })
check('then the one you haven’t gone through', studyNext()[0].cue.lesson.title === 'Half guard two')
await save(roll('Half guard', 'Bottom', 'broke', { moves: [{ techId: 'c:triangle-choke', outcome: 'caughtBy' }] }))
check('a video on the move that caught you isn’t the answer to it', !studyNext()[0].video?.techIds.includes('c:triangle-choke'))
await save({ ...S.settings, focus: { k: 'Mount|Bottom', from: today(), weeks: 3 } })
check('your position goes first, once', studyNext().map(s => s.k).join() === 'Mount|Bottom,Half guard|Bottom' && /^For what you’re working on, “/.test(studyNext()[0].why))
actions['study-step']({ dataset: { d: '1' } })
check('the arrow moves to the next one', /2 of 2/.test(at('')) && at('').includes('Half guard two'))
actions['study-step']({ dataset: { d: '-1' } })

// ---------- Search ----------
const kinds = q => find(q).map(([kind]) => kind).join(), first = (q, kind) => find(q).find(([k]) => k === kind)?.[1][0].title
check('one word finds it everywhere', kinds('half guard').startsWith('Your instructor,Positions,Moves,Game maps,Videos') && first('triangle', 'Moves').startsWith('Triangle'))
check('down to a tip inside a lesson', first('elbow inside', 'Your instructor') === 'Half guard one')
check('every word has to be there, in any order', first('guard half', 'Game maps').startsWith('Half guard') && !find('triangle zzz').length)
check('plain spelling is enough', first('DAquino', 'Websites and courses') === 'Matt D’Aquino' && !find('  ').length)
check('a saved link too', (await save({ id: 'l1', kind: 'link', name: 'Knee cut masterclass', url: 'https://x.example', note: '' }), first('masterclass', 'My links') === 'Knee cut masterclass'))
UI.resQ = '<img src=x>'
check('what you type can’t break the page', !at('').includes('<img') && at('').includes('Nothing here for'))
UI.view = 'library'
globalThis.scrollTo = () => {}
actions.resources()
check('coming back in starts at the top', UI.view === 'resources' && at('').includes('Study next'))

// ---------- Every screen still opens ----------
await save({ id: 'l2', kind: 'link', name: 'Another', url: 'https://y.example', note: '' })
const subs = ['positions', 'maps', 'belts', 'lessons', 'videos', 'instructors', 'links', 'glossary', 'points', 'sites']
check('all of what was there is one tap away', subs.every(s => at('').includes(`data-sub="${s === 'lessons' ? 'lessons:Test' : s}"`) && at(s).includes('sub-head') && at(s).length > 400))
check('a position has its lessons, maps and videos together', ['Half guard one', 'the underhook game', '<h2>Videos</h2>', 'data-k="Half guard|Bottom"'].every(x => at('at:Half guard').includes(x)))
check('a map opens on its own, unfolded', /<details class="map-card"[^>]* open>/.test(at('map:mount-escapes')))
check('one section of the lessons', at('lessons:Test').includes('Half guard one') && at('lessons:Test:Start').includes('Hello') && !at('lessons:Test:Start').includes('Half guard one'))
check('an old address goes back to the start', at('nope').includes('id="res-search"'))

// ---------- Pictures of the positions ----------
const { still } = await import('../js/still.js'), { OBJECTIVES } = await import('../js/objectives.js'), { POSITIONS } = await import('../js/vocab.js')
const svg = k => decodeURIComponent(still(k).match(/svg\+xml,([^"]+)/)[1])
check('every position and position page has a picture, whole', [...POSITIONS, ...Object.keys(OBJECTIVES)].every(k => /^<svg .*<\/svg>$/.test(svg(k)) && !/NaN|undefined/.test(svg(k))))
check('you on top and you underneath are different pictures', Object.keys(OBJECTIVES).filter(k => k.endsWith('Top')).every(k => svg(k) !== svg(k.replace('Top', 'Bottom'))))
check('without a side, it’s the side that attacks', svg('Closed guard') === svg('Closed guard|Bottom') && svg('Mount') === svg('Mount|Top'))
check('a place with no pose has none', still('Solo drills') === '')
check('they’re where you pick a position', at('').includes('class="still') && at('positions').includes('class="still') && at('at:Mount').includes('class="still'))

done()
