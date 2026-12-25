// The learning loop: plan before class, review after the week, and know when to push or go light.
// Everything here is read from the journal you already keep; only your picks are saved, in settings.
import { S, cached } from './store.js'
import { byDateDesc, daysAgo, fmtDate, isoDate, sum, today, topKeys, trunc, weekStart } from './util.js'
import { masteryOf, myTechs, rollMoves, roundResults, seqById, techById } from './model.js'
import { badSpots, spotLine, weakestStep } from './analysis.js'
import { activeInjuries, soreSpot } from './body.js'
import { distIn, loadOf, loadWeeks, runs, runStats } from './load.js'
import { loadPlan } from './loadplan.js'
import { suggestedGame } from './rounds.js'
import { focusBlock, isHere, weekLine } from './focus.js'
import { startsOf } from './sim.js'
import { nextBlade } from './samurai.js'
import { problemMove } from './coach.js'
import { legal, legalSeq } from './rules.js'
import { resting } from './bring.js'

// ---------- Today's focus ----------

const LIVE_NOTE = /^From live roll on (\d{4}-\d\d-\d\d)/
const NEXT_STEP = ['Drill', 'Drill', 'Land', 'Land'], NEXT_WHERE = ['', '', ' in a live roll', ' in a live roll', ' on a higher belt']
const firstMove = seq => seq.nodes.find(n => n.who === 'me' && n.techId)?.techId || ''

// Sequences saved from Live roll carry a note with the date, on the sequence or on the steps added.
export const liveRollSeqs = () => S.seq.map(s => {
  const date = [s.notes, ...s.nodes.map(n => n.note)].map(x => LIVE_NOTE.exec(x || '')?.[1]).filter(Boolean).sort().pop()
  return date && { seq: s, date }
}).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date))

// What to work on. With a focus position, its next objectives come first and only ideas from that
// position (or your own words) follow. Without one, what your log suggests, most specific first.
export const focusIdeas = () => cached('focusIdeas', () => {
  const b = focusBlock(), here = b && isHere(b.k)
  const goals = b ? b.goals.filter(g => g.rating < 3).slice(0, 3).map(g => ({ text: g.text, goalId: g.id, k: b.k, techId: '', seqId: '', why: `${b.name}, ${weekLine(b).toLowerCase()}` })) : []
  // A gap you picked on My game, for two weeks.
  const gap = S.settings.gameFocus, picked = gap?.text && gap.set >= daysAgo(13) && legal(gap.techId) ? [{ text: gap.text, techId: gap.techId || '', seqId: '', why: 'A gap in your game' }] : []
  return [...picked, ...goals, ...logIdeas(b?.k).filter(f => !b || !f.at || here(f.at))]
})

function logIdeas(k) {
  const list = []
  // The move that's been beating you, with an answer to it: what your logged moves say comes first.
  const fix = problemMove()
  if (fix) { const [pos, role] = fix.at.split('|'); list.push({ at: { position: pos, role }, text: fix.title, caught: fix.id, techId: fix.answer, seqId: '', cause: fix.cause, why: fix.why }) }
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

// Sessions with a short "Something that worked" or "Something to fix" note, newest first.
export const recentNotes = (key, days) => S.session.filter(s => s.date >= daysAgo(days) && s[key] && s[key].length <= 140).sort(byDateDesc)

// Up to 3 things worth taking into your next class: your A-game close to a competition, then this week's
// focus, then the ideas above. What you've got for now, or keep missing, lets the others go first (js/bring.js).
export const todaysFocus = () => cached('todaysFocus', () => {
  const wf = weekFocus(), blade = nextBlade(), seen = new Set()
  const list = [...(wf ? [{ ...wf, k: wf.goalId ? focusBlock()?.k : '', why: 'Your focus this week' }] : []), ...focusIdeas()]
  return [...(blade ? [blade] : []), ...list.filter(f => !resting(f.text)), ...list.filter(f => resting(f.text))].filter(f => !seen.has(f.text.toLowerCase()) && seen.add(f.text.toLowerCase())).slice(0, 3)
})

// The plan waiting for your next session log, if you picked one.
export const nextPlan = () => { const p = S.settings.nextPlan; return p?.text && legal(p.techId) ? p : null }

// ---------- Weekly review ----------

// Monday reviews the week that just ended; any other day, the week so far.
export function reviewWeek() {
  const back = new Date().getDay() === 1 ? 1 : 0, start = weekStart(new Date())
  start.setDate(start.getDate() - 7 * back)
  const end = new Date(start); end.setDate(end.getDate() + 6)
  return { from: isoDate(start), to: isoDate(end), back }
}

// Sunday and Monday, until that week's review is done.
export const reviewDue = () => [0, 1].includes(new Date().getDay()) && S.settings.reviewedWeek !== reviewWeek().from && (S.session.length + S.roll.length + S.round.length + S.activity.length > 0)

// The focus you picked in your last review, for two weeks after you picked it.
export const weekFocus = () => { const f = S.settings.weekFocus; return f?.text && f.set >= daysAgo(13) && !(f.goalId && focusBlock()?.goals.some(g => g.id === f.goalId && g.rating === 3)) ? f : null }

export const weekReview = () => cached('weekReview', () => {
  const { from, to, back } = reviewWeek(), inWeek = x => x.date >= from && x.date <= to
  const weeks = loadWeeks(6), wk = weeks[5 - back], prior = weeks.slice(1 - back, 5 - back)
  const avg = sum(prior, 'total') / 4, unit = runStats().unit
  const sessions = S.session.filter(inWeek), rolls = S.roll.filter(inWeek), weekRuns = runs().filter(inWeek), games = S.round.filter(inWeek)
  // Every round you tapped counts here, plus the rolls that aren't one of them.
  const went = [...sessions.flatMap(roundResults), ...rolls.filter(r => !(r.round && r.sessionId)).map(r => r.result)].filter(Boolean), count = k => went.filter(r => r === k).length
  const causes = {}
  rolls.filter(r => r.result !== 'worked').forEach(r => (r.reasons || []).forEach(x => causes[x] = (causes[x] || 0) + 1))
  const moves = rolls.flatMap(rollMoves).filter(m => techById(m.techId))
  const top = outcome => { const c = {}; moves.filter(m => m.outcome === outcome).forEach(m => c[m.techId] = (c[m.techId] || 0) + 1); return topKeys(c, 4).map(id => ({ tech: techById(id), n: c[id] })) }
  return {
    from, to, back,
    load: wk.total, avg, ratio: avg ? wk.total / avg : null, minutes: wk.minutes,
    sessions: sessions.length, target: S.settings.weeklyTarget || 3,
    runs: { n: weekRuns.length, dist: sum(weekRuns, r => distIn(r, unit)), unit },
    rounds: { n: games.length, tries: sum(games, 'tries'), wins: sum(games, 'wins'), losses: sum(games, 'losses') },
    rolls: { n: went.length, worked: count('worked'), partial: count('partial'), broke: count('broke') },
    causes: Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 3),
    landed: top('landed'), caught: top('caughtBy'),
    notes: sessions.filter(s => s.worked || s.struggled).sort(byDateDesc),
    brought: sessions.filter(s => s.brought?.went).sort(byDateDesc).map(s => ({ ...s.brought, date: s.date })),
  }
})

// Every coach question not yet answered, newest first. Asked ones stay until you note the answer.
export const openCoachQs = () => S.session.filter(s => s.coachQ && !s.coachAnswered).sort(byDateDesc)

// ---------- Readiness ----------

// Today's check-in if you did one, else the tags on your latest session from the last 3 days.
export function latestTags() {
  const c = S.settings.checkin
  if (c?.date === today()) return { sleep: c.sleep || '', energy: c.energy || '', from: 'check-in' }
  const s = [...S.session].filter(x => x.date >= daysAgo(2) && (x.sleep || x.energy)).sort(byDateDesc)[0]
  return s ? { sleep: s.sleep || '', energy: s.energy || '', from: 'last session' } : { sleep: '', energy: '', from: '' }
}

// A typical run for you, so your everyday distance never counts as a big one.
const usualRun = () => { const l = runs().filter(r => r.date >= daysAgo(28)).map(loadOf).sort((a, b) => a - b); return l[l.length >> 1] || 0 }

// A simple tally: good sleep and high energy push it up; poor sleep, low energy, injuries, a week past
// its load range and a big run yesterday pull it down. Past a mild one, an injury always means go light, however
// well you slept. `why` is only what speaks for going light.
// Fatigue doesn't care what kind of training it was, so load here always includes runs and other training.
export function readiness() {
  const tags = latestTags(), hurt = activeInjuries(), worst = Math.max(0, ...hurt.map(i => i.severity || 1))
  const p = loadPlan(), bigRun = runs().filter(r => r.date >= daysAgo(1) && loadOf(r) >= Math.max(300, usualRun() * 1.4)).at(-1)
  const why = []
  let score = 0
  const add = (n, text) => { score += n; if (n < 0) why.push(text) }
  const when = tags.from === 'check-in' ? '' : ' at your last class'
  if (tags.sleep === 'poor') add(-1, `poor sleep${when}`); else if (tags.sleep === 'good') add(1)
  if (tags.energy === 'low') add(-1, `low energy${when}`); else if (tags.energy === 'high') add(1)
  if (worst) add(-worst, hurt.length > 1 ? 'your injuries aren’t marked healed' : `your ${soreSpot(hurt[0])} isn’t marked healed`)
  if (bigRun) add(-1, `big run ${bigRun.date === today() ? 'today' : 'yesterday'}`)
  if (p.state === 'over') add(-2, `load ${Math.round(p.now / p.usual * 100)}% of your usual week`)
  else if (p.state === 'high') add(-1, 'load past the top of this week’s range')
  return { light: worst >= 2 || score <= -2, why, tags }
}

