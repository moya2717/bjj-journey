// node tests/run-coaching.js [-v]: what the app tells you, held against made-up journals where the right answer is known.
// Each check is a mistake it once made. How hard to go is in run-today.js, moves you count in run-moves.js.
import { check, done, newPhone } from './phone.js'
import { S, load, save, saveMany } from '../js/store.js'
import { badSpots, gameMap, pushes, techStats } from '../js/analysis.js'
import { coaching } from '../js/coach.js'
import { FIXES, fixAt } from '../js/fixes.js'
import { allTechs, givesTop } from '../js/model.js'
import { FLOW } from '../js/flow.js'
import { gamePlan } from '../js/gameplan.js'
import { lessonsIn } from '../js/lessons.js'
import { buildQuiz } from '../js/quiz.js'
import { focusIdeas } from '../js/loop.js'
import { candidates } from '../js/scenarios.js'
import { spotRecord, studyFor } from '../js/studynext.js'
import { daysAgo, lower, today } from '../js/util.js'

globalThis.document = { addEventListener() {}, querySelector: () => null, createElement: () => ({ setAttribute() {} }), body: { append() {} } }
globalThis.addEventListener = () => {}
const stats = await import('../js/views/stats.js')
const { UI } = await import('../js/ui.js')

const KNEE = 'c:knee-cut-pass', ARMBAR = 'c:armbar-from-guard', AMERICANA = 'c:americana', DOUBLE = 'c:double-leg'
let n = 0
// A roll by its chain: [move, outcome, position, role], where you were when it happened.
const roll = (ago, at, result, chain = [], more = {}) => {
  const [position = '', role = ''] = at.split('|')
  return { id: 'r' + n++, kind: 'roll', date: daysAgo(ago), partner: '', level: 'Unknown', position, role, result, reasons: [], ...more,
    chain: chain.map(([techId, outcome, spot = at]) => ({ techId, outcome, position: spot.split('|')[0], role: spot.split('|')[1], who: outcome === 'caughtBy' ? 'them' : 'me' })), moves: chain.map(([techId, outcome]) => ({ techId, outcome })) }
}
const times = (k, f) => Array.from({ length: k }, (_, i) => f(i + 1))
const fresh = async (recs, settings = {}) => { newPhone(); await load(); if (recs.length) await saveMany(recs); await save({ ...S.settings, ...settings }) }
const screen = sub => { UI.view = 'stats'; UI.sub = { stats: sub }; return stats.view().replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }
const ideas = () => focusIdeas().map(f => f.text + '. ' + f.why).join('\n')

// ---------- Counts ----------
await fresh(times(3, i => roll(i, 'Half guard|Top', 'broke', [[KNEE, 'landed']])))
check('a move that landed every time has landed every time, whatever became of the roll', techStats(KNEE).rate === 1 && !/aren’t landing/.test(screen('next')) && coaching().some(c => c.kind === 'build' && c.id === KNEE))
await fresh(times(3, i => roll(i, 'Half guard|Top', 'worked', [[KNEE, 'tried']])))
check('and one that never landed hasn’t, even in rolls that went well', techStats(KNEE).rate === 0 && /Landed none of 3 tries/.test(screen('next')))
await fresh([roll(1, 'Half guard|Top', 'partial')])
check('one roll is one roll, not a top problem', /one roll from there/.test(ideas()) && !/top problem|breakdown/.test(ideas()))
check('nor does it keep happening', !candidates().some(s => /keep/.test(s.coachQ)))
await fresh([...times(3, i => roll(i, 'Mount|Bottom', 'broke')), ...times(2, i => roll(i + 3, 'Mount|Bottom', 'worked'))])
check('trouble is told next to how often you were there', badSpots(daysAgo(59)).groups[0].of === 5 && /3 of your 5 rolls/.test(ideas()) && /3 of 5 rolls/.test(screen('wrong')))
await fresh(times(4, i => roll(i, '', 'broke', [], { reasons: ['Grips'] })))
check('rolls that went wrong count without a position', /4 of 4 rolls didn’t go your way/.test(screen('wrong')) && /grips \(4\)/.test(screen('wrong')))

// ---------- Whose move, and where ----------
const caught = () => candidates().find(s => s.id.startsWith('caught:'))
await fresh(times(3, i => roll(i, 'Standing|Neutral', 'broke', [[DOUBLE, 'landed'], [ARMBAR, 'caughtBy', 'Closed guard|Top']])))
check('a move caught you where you were by then, not where the roll started', /^Closed guard top/.test(caught().tag) && /in closed guard top/.test(caught().coachQ) && caught().next.lines[0] === 'Armbar defense (stack)')
await fresh(times(3, i => ({ ...roll(i, '', 'broke'), moves: [{ techId: 'c:rear-naked-choke', outcome: 'caughtBy' }, { techId: 'c:guard-pull', outcome: 'caughtBy' }], chain: [] })))
check('counted moves have a place when there’s only one', /^Back bottom/.test(caught().tag) && !candidates().some(s => /guard pull/i.test(s.prompt)))
const node = (id, who, techId, parentId = '') => ({ id, parentId, who, label: techId === KNEE ? 'Knee cut' : 'They shoot the triangle', techId, note: '' })
await fresh([{ id: 'seq', kind: 'seq', name: 'Half', position: 'Half guard', role: 'Top', notes: '', nodes: [node('a', 'me', KNEE), node('b', 'them', 'c:triangle-choke', 'a')] }, ...times(2, i => roll(i, 'Half guard|Top', 'broke', [], { seqId: 'seq', nodeId: 'b' }))])
const weak = focusIdeas().find(f => f.seqId === 'seq')
check('their move is something to answer, never yours to drill', /^Find an answer to/.test(weak.text) && !weak.techId && weak.caught === 'c:triangle-choke')
await fresh([roll(1, 'Side control|Top', 'worked', [[AMERICANA, 'landed']])], { focus: { k: 'Side control|Bottom', from: daysAgo(3), weeks: 3 } })
check('with a focus on the bottom, nothing from the top', !/Americana/.test(ideas()))
await save({ ...S.settings, focus: { k: 'Side control|Top', from: daysAgo(3), weeks: 3 } }); check('and it’s there when the focus is the top', /Americana/.test(ideas()))
await fresh(times(3, i => roll(i, 'Half guard|Top', 'broke', [[KNEE, 'landed'], [AMERICANA, 'tried', 'Side control|Top']])))
check('what failed later in the roll isn’t trouble where it started', !spotRecord('Half guard|Top').tried.length && studyFor('Half guard|Top').video?.title !== 'Americana counters')

// ---------- Tips that fit ----------
const beaten = id => times(3, i => ({ ...roll(i, '', 'broke'), moves: [{ techId: id, outcome: 'caughtBy' }], chain: [] }))
const tips = async id => { await fresh(beaten(id)); return coaching().find(c => c.kind === 'fix')?.tips.map(t => t.by + ': ' + t.text).join(' ') || '' }
check('a sprawl answers a shot, not a throw', /Sprawl/.test(await tips(DOUBLE)) && !/Sprawl|prawl/.test(await tips('c:osoto-gari')))
check('posture is for their guard, not for the bottom of mount or a leg lock', /Head up/.test(await tips(ARMBAR)) && !/Head up/.test(await tips('c:americana-from-mount')) && !/Head up/.test(await tips('c:kneebar')))
const bare = []
for (const t of allTechs().filter(t => t.type !== 'Movement')) if (!givesTop(t) && !await tips(t.id)) bare.push(t.name)
check('every move that beats you comes with something to do', !bare.length)
const landing = async id => { await fresh(times(3, i => ({ ...roll(i, '', 'worked'), moves: [{ techId: id, outcome: 'landed' }], chain: [] }))); return coaching().find(c => c.kind === 'build') }
check('a drill or an escape isn’t a game to build', !await landing('c:shrimp') && !await landing('c:elbow-knee-escape'))
check('you don’t need a way into standing', !/Ways into/.test(JSON.stringify(await landing(DOUBLE))) && /Ways into closed guard bottom/.test(JSON.stringify(await landing(ARMBAR))))
check('names keep their capitals', /the John Wayne sweep/.test((await landing('c:john-wayne-sweep')).title) && lower('De La Riva sweep') === 'De La Riva sweep' && lower('Knee cut pass') === 'knee cut pass')
check('a fix is only shown from the side it’s about', fixAt('Frames', 'Mount|Bottom') && !fixAt('Frames', 'Mount|Top') && !fixAt('Posture', 'Butterfly guard|Bottom') && fixAt('Timing', 'Mount|Top') && fixAt('Base'))
check('no fix asks for more training on top of your week', !Object.values(FIXES).some(f => /sessions a week/.test(f.drill)))

// ---------- My game ----------
const gap = (k, what) => gamePlan().gaps.find(g => g.id === k + '|' + what)
await fresh(times(3, i => ({ ...roll(i, '', 'worked'), moves: [{ techId: 'c:elbow-knee-escape', outcome: 'landed' }], chain: [] })))
check('an escape you counted without a place could be from either, so neither is called a gap', !gap('Side control|Bottom', 'escape') && !gap('Mount|Bottom', 'escape') && gap('Back|Bottom', 'escape').level === 'missing')
await fresh(times(3, i => ({ ...roll(i, '', 'broke'), moves: [{ techId: 'c:elbow-knee-escape', outcome: 'tried' }], chain: [] })))
check('one that never landed leaves the gap', !!gap('Side control|Bottom', 'escape'))

// ---------- Your words ----------
const why = text => lessonsIn(text).reasons.join()
for (const text of ['He was too fast for me', 'He was too slow', 'He hesitated and I passed', 'He had no base', 'He lost his base', 'I got him off balance', 'He didn’t know what to do', 'She never saw it coming',
  'I won the grip fight', 'I broke the grips', 'I broke his grips', 'My grips were strong', 'My frames were good', 'I was too heavy for him', 'He got lost']) check(`about them, or good news, isn’t what went wrong: ${text}`, why(text) === '')
for (const [text, reason] of [['He was too heavy', 'Size / strength'], ['He broke my grips', 'Grips'], ['He won the grip fight', 'Grips'], ['I lost my grips', 'Grips'], ['I was too slow', 'Timing'], ['I hesitated', 'Timing'], ['I had no base', 'Base'], ['I never saw it', 'Didn’t read the reaction'],
  ['I didn’t know what to do', 'Didn’t know the next step'], ['I was off balance', 'Base'], ['He was gassed but so was I, I was gassed', 'Cardio'], ['My frames were weak and my frames collapsed', 'Frames'], ['I rushed it', 'Rushed it']]) check(`about you still is: ${text}`, why(text) === reason)

// ---------- Game map ----------
await fresh([])
const starts = gameMap().axes.map(a => pushes(a).map(p => p.tech.name))
check('a new side starts with the basics, not a flying armbar or jumping guard', starts.every(list => list.length === 3) && starts.flat().includes('Armbar from guard') && !/flying|jumping/i.test(starts.join()))
await fresh([{ id: 'g', kind: 'roll', date: today(), position: 'Standing', role: 'Neutral', result: 'partial', reasons: [], moves: [{ techId: 'c:guard-pull', outcome: 'caughtBy' }, { techId: DOUBLE, outcome: 'caughtBy' }] }])
check('someone pulling guard hasn’t caught you with it', gameMap().axes.flatMap(a => a.traps).map(m => m.tech.name).join() === 'Double leg')

// ---------- Quiz ----------
await fresh([])
const asked = times(8, () => buildQuiz('all', 2000)).flat(), wrong = q => q.options.filter((_, i) => i !== q.answer).map(o => o.text)
check('no wrong answer that’s also right', asked.filter(q => /^lib:.*:position$/.test(q.key)).every(q => { const from = (FLOW[q.key.slice(4, -9)] || []).map(r => r.from.split('|')[0]); return !wrong(q).some(p => from.includes(p)) }))
check('a reaction reads as written', asked.some(q => /^You go for “.*They do this: “/.test(q.prompt)) && !asked.some(q => /Your partner/.test(q.prompt)))
done()
