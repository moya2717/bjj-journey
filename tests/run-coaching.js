// node tests/run-coaching.js [-v]: what the app tells you, held against made-up journals where the right answer is known.
// Each check is a mistake it once made. How hard to go is in run-today.js, moves you count in run-moves.js.
import { check, done, newPhone } from './phone.js'
import { S, load, save, saveMany } from '../js/store.js'
import { badSpots, techStats } from '../js/analysis.js'
import { coaching } from '../js/coach.js'
import { focusIdeas } from '../js/loop.js'
import { candidates } from '../js/scenarios.js'
import { daysAgo } from '../js/util.js'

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
done()
