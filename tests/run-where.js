// node tests/run-where.js [-v]: where a round happened. What the moves already say, when there's a question, and what
// it offers to tap. Made-up entries.
import { check, done, newPhone } from './phone.js'
import { S, load, saveMany } from '../js/store.js'
import { settled, unclear } from '../js/where.js'
import { badSpots, spotLine } from '../js/analysis.js'
import { CATALOG } from '../js/catalog.js'
import { TABLE, spotFor, spotsOf } from '../js/sim.js'
import { gamePlan } from '../js/gameplan.js'
import { daysAgo } from '../js/util.js'

const move = (outcome, id) => ({ techId: 'c:' + id, outcome })
const round = (result, ...moves) => ({ id: 'r', kind: 'roll', date: daysAgo(2), position: '', role: '', result, reasons: [], chain: [], moves })
const got = id => move('caughtBy', id), landed = id => move('landed', id), tried = id => move('tried', id)
newPhone(); await load()

// ---------- When the moves already say it ----------
const choke = round('broke', got('rear-naked-choke'))
check('a choke from the back happened there', settled(choke).position === 'Back' && settled(choke).role === 'Bottom' && !unclear(choke))
check('your entry stays as you logged it', choke.position === '')
check('a round that worked isn’t given a place', !settled(round('worked', got('rear-naked-choke'))).position)
check('a place you gave stays', settled({ ...choke, position: 'Mount', role: 'Bottom' }).position === 'Mount' && !unclear({ ...round('broke', got('guillotine')), position: 'Half guard', role: 'Top' }))
check('a throw the table doesn’t have still starts standing', spotFor(round('broke'), got('tomoe-nage')) === 'Standing|Neutral')

// ---------- When there's a question ----------
const guillotine = unclear(round('broke', got('guillotine')))
check('one move from two places asks which, on your side of it', guillotine.text === 'Where did the guillotine get you?' && guillotine.spots.join() === 'Closed guard|Top,Half guard|Top')
check('two moves from two places ask where it turned', unclear(round('partial', got('double-leg'), got('rear-naked-choke'))).text === 'Where did it turn?')
const blank = unclear(round('broke'), ['Turtle|Bottom'])
check('a round you lost with no moves asks, your usual spots first', blank.text === 'Where did it go wrong?' && blank.spots[0] === 'Turtle|Bottom' && blank.spots.length === 6)
check('or where you were trying something', unclear(round('broke', tried('omoplata'))).spots.slice(0, 2).join() === 'Closed guard|Bottom,Open guard|Bottom')
check('a move you landed from more than one place asks where', unclear(round('worked', landed('knee-cut-pass'))).spots.join() === 'Open guard|Top,Half guard|Top')
check('one with a single place doesn’t', !unclear(round('worked', landed('scissor-sweep'))))
check('a round that worked with no moves doesn’t', !unclear(round('worked')) && !unclear(round('worked', tried('knee-cut-pass'))))
check('nothing is asked before you say how it went', !unclear(round('')))
check('whatever got you, there’s something to tap or nothing to ask', CATALOG.filter(t => t.type !== 'Movement').every(t => { const q = unclear(round('broke', got(t.id.slice(2)))); return !q || q.spots.length > 1 && q.spots.length <= 6 && q.spots.every(k => TABLE[k]) }))

// ---------- What the answer does ----------
const answer = { ...round('broke', got('guillotine'), tried('knee-cut-pass')), position: 'Half guard', role: 'Top' }
check('one tap places every move that starts there', answer.moves.every(m => spotFor(answer, m) === 'Half guard|Top') && spotsOf(answer.moves[0]).length === 2)
await saveMany([{ ...choke, id: 'a' }, { ...choke, id: 'b' }, { ...answer, id: 'c' }, { ...round('broke', got('guillotine')), id: 'd' }])
const { bad, groups } = badSpots(daysAgo(59))
check('quick rounds show up in your trouble spots', bad.length === 4 && groups[0].position === 'Back' && groups[0].n === 2 && groups.some(g => g.position === 'Half guard' && g.role === 'Top'))
check('and it only says what it knows', spotLine(groups[0]) === '2 rolls went wrong there in 60 days')
check('one nobody can place stays unplaced', gamePlan().unplaced.length === 1 && S.roll.find(r => r.id === 'a').position === '')
done()
