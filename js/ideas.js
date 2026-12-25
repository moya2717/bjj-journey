// Where the ideas for what to work on come from: the position you're staying with, and what your log says. Nothing is
// saved here. js/bring.js puts them in order, behind what you picked yourself, and picks the one that leads.
import { S, cached } from './store.js'
import { daysAgo, fmtDate, topKeys, trunc } from './util.js'
import { masteryOf, myTechs, seqById } from './model.js'
import { badSpots, spotLine, weakestStep } from './analysis.js'
import { suggestedGame } from './rounds.js'
import { focusBlock, isHere, weekLine } from './focus.js'
import { startsOf } from './sim.js'
import { problemMove } from './coach.js'
import { legal, legalSeq } from './rules.js'
import { recentNotes } from './loop.js'

const LIVE_NOTE = /^From live roll on (\d{4}-\d\d-\d\d)/
const NEXT_STEP = ['Drill', 'Drill', 'Land', 'Land'], NEXT_WHERE = ['', '', ' in a live roll', ' in a live roll', ' on a higher belt']
const firstMove = seq => seq.nodes.find(n => n.who === 'me' && n.techId)?.techId || ''

// Sequences saved from Live roll carry a note with the date, on the sequence or on the steps added.
export const liveRollSeqs = () => S.seq.map(s => {
  const date = [s.notes, ...s.nodes.map(n => n.note)].map(x => LIVE_NOTE.exec(x || '')?.[1]).filter(Boolean).sort().pop()
  return date && { seq: s, date }
}).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date))

// The next objectives of the position you're staying with. The move that keeps beating you comes second, wherever it's
// from, so it's one tap away.
export const goalIdeas = () => cached('goalIdeas', () => {
  const b = focusBlock()
  if (!b) return []
  const [first, ...rest] = b.goals.filter(g => g.rating < 3).slice(0, 3).map(g => ({ text: g.text, goalId: g.id, k: b.k, techId: '', seqId: '', why: `${b.name}, ${weekLine(b).toLowerCase()}` }))
  return [first, problem(), ...rest].filter(Boolean)
})

// What your log suggests, most specific first. With a position, only what's from there or in your own words.
export const logIdeas = () => cached('logIdeas', () => {
  const b = focusBlock()
  return b ? fromLog(b.k).filter(f => !f.at || isHere(b.k)(f.at)) : fromLog()
})

// The move that's been beating you, with an answer to it.
function problem() {
  const fix = problemMove()
  if (!fix) return null
  const [position, role] = fix.at.split('|')
  return { at: { position, role }, text: fix.title, caught: fix.id, techId: fix.answer, seqId: '', cause: fix.cause, why: fix.why }
}

function fromLog(k) {
  const list = [problem()].filter(Boolean)
  const live = liveRollSeqs().find(x => legalSeq(x.seq))
  if (live) list.push({ at: live.seq, text: `Drill ${live.seq.name}`, techId: firstMove(live.seq), seqId: live.seq.id, why: 'Saved from Live roll' })
  // A positional round for your weakest spot: the cleanest way to get reps where you lose.
  const game = suggestedGame()
  if (game) list.push({ at: game, text: game.text, techId: '', seqId: '', why: game.why, game })
  const weak = weakestStep(daysAgo(59))
  if (weak) list.push({ at: seqById(weak.seqId), text: `${weak.theirs ? 'Find an answer to' : 'Fix'} “${weak.label}” (${weak.seq})`, techId: weak.theirs ? '' : weak.techId, caught: weak.theirs ? weak.techId : '', seqId: weak.seqId, why: `Went wrong in ${weak.broke + weak.partial} of ${weak.n} rolls` })
  const spot = badSpots(daysAgo(59)).groups[0]
  if (spot) {
    const where = spot.position + (spot.role && spot.role !== 'Neutral' ? ', ' + spot.role.toLowerCase() : ''), cause = topKeys(spot.reasons, 1)[0]
    list.push({ at: spot, text: `Work on ${where}${cause ? `: ${cause.toLowerCase()}` : ''}`, cause, techId: '', seqId: '', why: spotLine(spot) })
  }
  // A move you use that's one step from its next mastery level, the most used first. Solo drills don't count.
  const move = myTechs().filter(t => t.type !== 'Movement' && legal(t.id) && (!k || (startsOf(t.id).length ? startsOf(t.id).includes(k) : t.position === k.split('|')[0]))).map(t => ({ t, level: masteryOf(t).level })).find(x => x.level >= 1 && x.level < 4)
  if (move) list.push({ text: `${NEXT_STEP[move.level]} ${move.t.name}${NEXT_WHERE[move.level + 1]}`, techId: move.t.id, seqId: '', why: `Next mastery level for a move you use` })
  // The newest "Something to fix" from the last two weeks, so even a simple log gets a focus.
  const note = recentNotes('struggled', 13)[0]
  if (note) list.push({ text: `Work on: ${trunc(note.struggled, 70)}`, techId: '', seqId: '', why: `Something to fix, from ${fmtDate(note.date)}` })
  return list
}
