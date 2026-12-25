// What to study next, for the top of Resources: how to learn what you're working on, then your position, then where the move that beats you most comes from,
// then the positions where your rounds went wrong most in the last 60 days. Each comes with what you have on it: a lesson, a map, a video and the usual fix.
// It says how many rounds it goes by, and with none at all it falls back on your belt checklist and says so.
import { S, cached } from './store.js'
import { daysAgo, slug, topKeys, uniq } from './util.js'
import { badSpots } from './analysis.js'
import { cuesFor, spotOf } from './classnotes.js'
import { fixAt } from './fixes.js'
import { movesFrom } from './flow.js'
import { focusBlock, focusName, isHere, weekLine } from './focus.js'
import { GAME_MAPS } from './maps.js'
import { currentRank, masteryOf, techById } from './model.js'
import { placed } from './sim.js'
import { OBJECTIVES } from './objectives.js'
import { CHECKLISTS } from './resources.js'
import { VIDEOS } from './videos.js'
import { bring, quote } from './bring.js'
import { problemMove } from './coach.js'
import { legal } from './rules.js'

const DAYS = 60, FEW = 3

export const beltMoves = list => list.moves.map(name => techById('c:' + slug(name))).filter(Boolean)
export const learned = t => masteryOf(t).level >= 3

// How your rounds from here went lately, the cause you ticked most when they went wrong, and the moves that failed
// or caught you right here, not later in the round.
export const spotRecord = k => cached('spotRecord ' + k, () => {
  const rolls = S.roll.filter(r => r.date >= daysAgo(DAYS - 1) && isHere(k)(r)), bad = rolls.filter(r => r.result !== 'worked'), causes = {}
  bad.forEach(r => (r.reasons || []).forEach(x => causes[x] = (causes[x] || 0) + 1))
  const [cause = ''] = topKeys(causes, 1), did = outcome => bad.flatMap(placed).filter(m => m.k === k && m.outcome === outcome).map(m => m.techId)
  return { n: rolls.length, bad: bad.length, cause, times: causes[cause] || 0, tried: did('tried'), caught: did('caughtBy') }
})

export function recordLine({ n, bad, cause, times }) {
  if (!n) return `No rounds from here in the last ${DAYS} days.`
  const which = n === 1 ? 'Your one round' : !bad ? `All ${n} of your rounds` : `${bad} of your ${n} rounds`
  return `${which} from here in the last ${DAYS} days ${bad ? 'didn’t go' : 'went'} your way.${times > 1 ? ` ${cause} was the reason ${times} times.` : ''}${n < FEW ? ' That’s too few to call a pattern.' : ''}`
}

export const studyNext = () => cached('studyNext', () => {
  const now = bring(), b = focusBlock(), focus = b && !b.over ? b.k : '', fix = problemMove(), trouble = [fix?.at, ...badSpots(daysAgo(DAYS - 1)).groups.map(spotOf)].filter(k => OBJECTIVES[k])
  const spots = uniq([OBJECTIVES[now?.k] && now.k, focus, ...trouble]).filter(Boolean).slice(0, 3)
  return spots.map(k => ({ k, title: focusName(k), why: (k === now?.k ? `For what you’re working on, ${quote(now)}. ` : k === focus ? `Your focus, ${weekLine(b).toLowerCase()}. ` : '') + (k === fix?.at ? `${fix.t.name}: ${fix.why[0].toLowerCase()}${fix.why.slice(1)}` : recordLine(spotRecord(k))), ...studyFor(k, k === fix?.at ? fix : null) }))
})

// A lesson you haven't gone through goes before one you have. A video has to teach a move from right here, or one
// you tried here: one that teaches the move they caught you with isn't the answer to it.
export function studyFor(k, fix = null) {
  const record = spotRecord(k), { tried } = record, caught = fix ? [fix.id, ...record.caught] : record.caught, cause = fix?.cause || record.cause, pos = k.split('|')[0], cues = cuesFor({ at: [k], why: [cause], tried, caught })
  const teaches = (ids, ...at) => VIDEOS.find(v => v.kind === 'video' && at.includes(v.position) && v.techIds.some(id => ids.includes(id)))
  return { cue: cues.find(c => !c.lesson.done) || cues[0], map: GAME_MAPS.find(isHere(k)), video: teaches(tried.filter(id => legal(id)), pos, '') || teaches(movesFrom(k).filter(id => legal(id)), pos), cause: fixAt(cause, k) ? cause : '' }
}

// The next moves on the list for your belt. Past the last list there's nothing left to suggest.
export function nextBeltMoves(n = 3) {
  const list = { White: CHECKLISTS[0], Blue: CHECKLISTS[1] }[currentRank()?.belt || 'White']
  return list ? { list, moves: beltMoves(list).filter(t => !learned(t)).slice(0, n) } : null
}
