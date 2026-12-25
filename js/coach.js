// What your logged moves say. Four lists: the moves you're using, the ones that work, the ones partners try on you, and
// the ones that beat you. From those, one thing to work on at a time, always with the counts behind it.
// The counts are what you logged, with who you rolled with and what you remembered. So a few rounds only ever show as
// counts, and nothing here is said as a verdict on you.
import { S, cached } from './store.js'
import { daysAgo, lower, plural, times, topKeys, uniq } from './util.js'
import { place } from './gameplan.js'
import { cuesFor, cuesOn } from './classnotes.js'
import { FIXES, fixAt } from './fixes.js'
import { movesFrom, movesInto, posLabel, theirSide } from './flow.js'
import { givesTop, myTechs, rollMoves, sparred, stoppedMoves, techById, techUsage } from './model.js'
import { DEFENSES, attackerOf, defensesFor, key, startsOf } from './sim.js'
import { legal } from './rules.js'
import { VIDEOS } from './videos.js'
import { whySaid } from './why.js'

export const DAYS = 60

// ---------- The four lists ----------

// Every move in your rounds since a day: yours (used, landed) and theirs (faced, beat), in how many rounds each, and
// the reasons you gave.
export const moveTally = (from = '', to = '9') => cached(`moveTally ${from} ${to}`, () => {
  const by = {}, rounds = sparred().filter(r => r.date >= from && r.date <= to && (rollMoves(r).length || stoppedMoves(r).length))
  const of = id => by[id] ||= { id, t: techById(id), used: 0, landed: 0, faced: 0, stopped: 0, beat: 0, usedIn: new Set(), beatIn: new Set(), why: { landed: {}, caughtBy: {} } }
  rounds.forEach(r => {
    rollMoves(r).forEach(m => {
      const x = of(m.techId)
      if (m.outcome === 'caughtBy') { x.faced++; if (!givesTop(x.t)) { x.beat++; x.beatIn.add(r.id) } }
      else { x.used++; x.usedIn.add(r.id); if (m.outcome === 'landed') x.landed++ }
    })
    stoppedMoves(r).forEach(m => { const x = of(m.techId); x.faced++; x.stopped++ })
    ;(r.because || []).forEach(b => (b.tags || []).forEach(tag => { const c = of(b.techId).why[b.outcome]; if (c) c[tag] = (c[tag] || 0) + 1 }))
  })
  return { rounds: rounds.length, moves: Object.values(by).filter(x => x.t) }
})

export const LISTS = [
  { k: 'used', label: 'Using', none: 'Moves you try in your rounds show up here.', line: x => x.landed ? `landed ${x.landed} of ${x.used}` : 'hasn’t landed yet' },
  { k: 'landed', label: 'Working', none: 'Moves you land show up here.', line: x => x.used > x.landed ? `of ${plural(x.used, 'try', 'tries')}` : 'every time you tried' },
  { k: 'faced', label: 'Exposed to', none: 'Moves partners try on you show up here.', line: x => [x.beat ? `beat you ${x.beat}` : givesTop(x.t) ? '' : 'never beat you', x.stopped && `you stopped ${x.stopped}`].filter(Boolean).join(', ') },
  { k: 'beat', label: 'Beating you', none: 'Moves that get you show up here.', line: x => x.faced > x.beat ? `of ${plural(x.faced, 'try', 'tries')}` : '' },
]
export const listOf = (k, from) => moveTally(from).moves.filter(x => x[k]).sort((a, b) => b[k] - a[k] || (b.landed + b.beat) - (a.landed + a.beat) || a.t.name.localeCompare(b.t.name))

// ---------- One thing at a time ----------
// How much it takes before the app says anything: below that you only see the counts.

const since = `in the last ${DAYS} days`
// The side of the move's usual spot, for whoever does it: where the library files it, when it starts there.
const homeOf = t => { const starts = startsOf(t.id); return starts.find(k => k.split('|')[0] === t.position) || starts[0] || (t.position && key(t.position, attackerOf(t.position))) }
const names = ids => ids.map(techById).filter(Boolean).map(t => t.name)
const known = () => new Set(myTechs().map(t => t.id))
const byYours = ids => { const mine = known(), uses = techUsage(); return [...ids].sort((a, b) => mine.has(b) - mine.has(a) || (uses[b] || 0) - (uses[a] || 0)) }
const coachTip = c => c && { by: 'Your instructor', text: c.text, title: c.lesson.title, url: c.lesson.url }
const videoOn = id => { const v = VIDEOS.find(v => v.kind === 'video' && v.techIds.includes(id)); return v && { by: 'Video', text: v.title, url: v.url } }
const DEFENSIVE = ['Escape', 'Retention', 'Movement']
const inClass = text => ({ by: 'Ask in class', text })

// What to do against a move: the answers the app has for a finish, or your escapes and guard keeping from where it
// leaves off. On your feet it only knows an answer to a shot at your legs: a sprawl does nothing against a throw.
const SHOT = /double|single|high crotch|ankle pick|knee tap|fireman/i
function answersTo(t) {
  const [pos, role] = theirSide(homeOf(t)).split('|')
  if (pos === 'Standing' && t.type !== 'Submission') return SHOT.test(t.name) ? ['c:sprawl', 'c:whizzer-standing'] : []
  const keeps = pos === 'Standing' ? [] : byYours(movesFrom(key(pos, role)).filter(id => ['Escape', 'Retention'].includes(techById(id)?.type)))
  if (t.type !== 'Submission') return keeps.slice(0, 2)
  const named = DEFENSES.some(([re]) => re.test(t.name)) ? defensesFor(t, { pos, role, setups: [] })[0] : ''
  return uniq([named, ...keeps]).filter(Boolean).slice(0, 2)
}
const USUAL = { Pass: 'Frames', Sweep: 'Base', Submission: 'Posture' }

// A move that keeps landing on you, and your instructor's word on it, or the app's own.
function toFix({ moves }) {
  const x = moves.filter(x => x.beat >= 3 && x.beatIn.size >= 2 && x.t.type !== 'Movement').sort((a, b) => b.beat - a.beat || a.faced - b.faced)[0]
  if (!x) return null
  const at = theirSide(homeOf(x.t)), [cause, n] = Object.entries(x.why.caughtBy).sort((a, b) => b[1] - a[1])[0] || []
  const cue = cuesFor({ caught: [x.id], at: [at], why: cause ? [cause] : [] }).find(c => c.vs.includes(x.id)), answers = names(answersTo(x.t)), fix = fixAt(n > 1 ? cause : USUAL[x.t.type], at)
  const tips = [coachTip(cue), answers.length && { by: 'Answers to drill', text: answers.join(' or ') }, !cue && fix && { by: n > 1 ? 'A fix for that' : 'Worth checking', text: fix.cues[0] }].filter(Boolean)
  return {
    kind: 'fix', label: 'Beating you', id: x.id, t: x.t, at, cause: n > 1 ? cause : '', answer: answersTo(x.t)[0] || '', title: `Stop the ${lower(x.t.name)}`,
    why: `It beat you ${times(x.beat)}${x.faced > x.beat ? ` out of ${x.faced} tries` : ''}, over ${plural(x.beatIn.size, 'round')} ${since}.${n > 1 ? ` You noted “${whySaid('caughtBy', cause)}” ${times(n)}.` : ''}`,
    tips: tips.length ? tips : [inClass(`“The ${lower(x.t.name)} keeps getting me. What should I do first?”`)],
  }
}

// One reason behind much of what lands on you, whatever the move.
function toPattern({ moves }) {
  const causes = {}
  moves.forEach(x => Object.entries(x.why.caughtBy).forEach(([tag, n]) => causes[tag] = (causes[tag] || 0) + n))
  const all = Object.values(causes).reduce((a, b) => a + b, 0), [cause] = topKeys(causes, 1), n = causes[cause]
  if (all < 5 || n < 3 || n / all < 0.4 || !FIXES[cause]) return null
  const cue = cuesOn(cause)[0]
  return {
    kind: 'pattern', label: 'What lets them through', cause, title: `“${whySaid('caughtBy', cause)}” keeps coming up`,
    why: `It’s ${n === all ? `all ${n}` : `${n} of the ${all}`} reasons you gave for moves that beat you ${since}.`,
    tips: [coachTip(cue), { by: 'The fix', text: FIXES[cause].cues[0] }, { by: 'A drill', text: FIXES[cause].drill }].filter(Boolean).slice(0, 2),
  }
}

// A move you keep going for that rarely lands.
function toSharpen({ moves }) {
  const x = moves.filter(x => legal(x.id) && x.used >= 5 && x.usedIn.size >= 2 && x.landed / x.used <= 0.25).sort((a, b) => b.used - a.used)[0]
  if (!x) return null
  const cue = cuesFor({ tried: [x.id], at: [homeOf(x.t)] }).find(c => c.moves.includes(x.id))
  return {
    kind: 'sharpen', label: 'Using, not landing', id: x.id, title: `Check one detail on your ${lower(x.t.name)}`, why: `You went for it ${times(x.used)} ${since} and ${x.landed ? `landed it ${times(x.landed)}` : 'haven’t landed it yet'}.`,
    tips: [coachTip(cue) || videoOn(x.id), inClass(`“They keep stopping my ${lower(x.t.name)}. What’s the first thing I should fix?”`)].filter(Boolean),
  }
}

// Your most reliable attack: ways into it, and where to go when they stop it. Escapes and drills aren't a game to build.
function toBuild({ moves }) {
  const x = moves.filter(x => legal(x.id) && !DEFENSIVE.includes(x.t.type) && x.landed >= 3 && x.usedIn.size >= 2 && x.landed / x.used >= 0.6).sort((a, b) => b.landed - a.landed || b.landed / b.used - a.landed / a.used)[0]
  if (!x) return null
  const at = homeOf(x.t), into = at === 'Standing|Neutral' ? [] : names(byYours(movesInto(at).filter(id => id !== x.id && legal(id))).slice(0, 2)), instead = names(byYours(movesFrom(at).filter(id => id !== x.id && legal(id) && techById(id)?.type !== 'Control')).slice(0, 2))
  const [tag, n] = Object.entries(x.why.landed).sort((a, b) => b[1] - a[1])[0] || []
  return {
    kind: 'build', label: 'Working', id: x.id, title: `Build your game around the ${lower(x.t.name)}`, why: `It landed ${x.used === x.landed ? `all ${x.used}` : `${x.landed} of the ${x.used}`} times you went for it ${since}.${n > 1 ? ` You said “${whySaid('landed', tag)}” ${times(n)}.` : ''}`,
    tips: [into.length && { by: `Ways into ${place(at)}`, text: into.join(' or ') }, instead.length && { by: 'When they stop it', text: instead.join(' or ') }].filter(Boolean),
  }
}

// A move partners use on you that you've never tried yourself.
function toSteal({ moves }) {
  const mine = new Set(sparred().flatMap(rollMoves).filter(m => m.outcome !== 'caughtBy').map(m => m.techId))
  const x = moves.filter(x => legal(x.id) && x.faced >= 4 && x.beat >= 2 && !mine.has(x.id) && !DEFENSIVE.includes(x.t.type)).sort((a, b) => b.beat - a.beat || b.faced - a.faced)[0]
  if (!x) return null
  const drilled = S.session.filter(s => (s.drilled || []).includes(x.id)).length
  return {
    kind: 'steal', label: 'Exposed to, never tried', id: x.id, title: `Try the ${lower(x.t.name)} yourself`, why: `Partners went for it ${times(x.faced)} ${since} and it beat you ${times(x.beat)}. You haven’t logged trying it${drilled ? `, though you drilled it in ${plural(drilled, 'class', 'classes')}` : ''}.`,
    tips: [{ by: 'It starts from', text: posLabel(homeOf(x.t)) }, videoOn(x.id)].filter(Boolean),
  }
}

// Whether something that used to beat you does so less: this month against the one before, enough rounds in both.
function toCheer() {
  const now = moveTally(daysAgo(29)), then = moveTally(daysAgo(59), daysAgo(30))
  if (now.rounds < 5 || then.rounds < 5) return null
  const late = Object.fromEntries(now.moves.map(x => [x.id, x.beat]))
  const x = then.moves.filter(x => x.beat >= 3 && (late[x.id] || 0) / now.rounds <= x.beat / then.rounds / 2).sort((a, b) => b.beat - a.beat)[0]
  if (!x) return null
  const n = late[x.id] || 0
  return {
    kind: 'cheer', label: 'Getting better', id: x.id, title: `The ${lower(x.t.name)} gets you less`, why: `It beat you ${times(x.beat)} in ${then.rounds} rounds the month before, and ${n ? times(n) : 'not once'} in ${now.rounds} rounds since.`,
    tips: [{ by: 'Keep going', text: 'Whatever you changed there, keep doing it.' }],
  }
}

export const coaching = () => cached('coaching', () => { const t = moveTally(daysAgo(DAYS - 1)); return [toFix(t), toPattern(t), toSharpen(t), toBuild(t), toSteal(t), toCheer()].filter(Boolean) })
export const problemMove = () => coaching().find(c => c.kind === 'fix') || null
