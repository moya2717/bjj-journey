// One focus: a position you stay with for a few weeks. Today's focus, the drills, what you study and
// the question after class all follow it. Only the pick is saved, in settings.focus: { k, from, weeks },
// and past ones in settings.focusLog: [{ k, from, to }]. Everything else is read from OBJECTIVES and your log.
import { S, cached } from './store.js'
import { cap, daysAgo, parseD, plural, rate, sum, today } from './util.js'
import { badSpots } from './analysis.js'
import { OBJECTIVES } from './objectives.js'
import { gamePlan, place } from './gameplan.js'

export const WEEKS = ['2', '3', '4', '6']
export const focusName = k => cap(place(k))

// Whether a roll or a positional round started at this position and side. Standing has no sides.
export const isHere = k => { const [pos, role] = k.split('|'); return x => x.position === pos && (pos === 'Standing' || (x.role || x.side) === role) }

export function focusBlock() {
  const f = S.settings.focus
  if (!OBJECTIVES[f?.k]) return null
  const days = Math.round((parseD(today()) - parseD(f.from)) / 864e5), week = Math.floor(days / 7) + 1
  return { ...f, days, name: focusName(f.k), week: Math.max(1, Math.min(week, f.weeks)), over: week > f.weeks, goals: OBJECTIVES[f.k].goals.map(([id, text]) => ({ id, text, rating: ratingsOf(f.k, id).at(-1)?.[1] || 0 })) }
}
export const weekLine = b => b.over ? `${plural(b.weeks, 'week')} done` : `Week ${b.week} of ${b.weeks}`

// How well you can do an objective, over time: settings.objRate[k#id] = [[date, 1–3], …], one a day.
export const RATINGS = { 1: 'Not yet', 2: 'With light resistance', 3: 'Against a resisting partner' }
export const ratingsOf = (k, id) => S.settings.objRate?.[k + '#' + id] || []
export const rated = (k, id, v, date = today()) => ({ objRate: { ...S.settings.objRate, [k + '#' + id]: [...ratingsOf(k, id).filter(([d]) => d !== date), ...(v ? [[date, +v]] : [])].sort((a, b) => a[0].localeCompare(b[0])) } })

// The objective to work on now: the one you picked in your weekly review, else the first you can't yet
// do against a resisting partner. They're written in order, so the first gap is the one that matters.
export function focusGoal(b = focusBlock()) {
  if (!b) return null
  const f = S.settings.weekFocus
  return b.goals.find(g => g.rating < 3 && f?.set >= daysAgo(13) && g.id === f.goalId) || b.goals.find(g => g.rating < 3) || b.goals[0]
}

// Where to start: the spots that go wrong most in your rolls, then the gaps in your game plan.
export const focusChoices = () => cached('focusChoices', () => {
  const out = {}, add = (k, why) => { if (OBJECTIVES[k] && k !== S.settings.focus?.k) out[k] ||= { k, why } }
  badSpots(daysAgo(59)).groups.slice(0, 3).forEach(g => add(g.position === 'Standing' ? 'Standing|Neutral' : g.position + '|' + g.role, `Went wrong ${plural(g.n, 'time')} in 60 days`))
  gamePlan().gaps.forEach(g => add(g.k, g.title))
  return Object.values(out).slice(0, 3)
})

// How it has gone there since you started, next to the 60 days before.
export function focusProgress(b) {
  const here = isHere(b.k), rolls = S.roll.filter(here), before = daysAgo(60 + b.days)
  const now = rolls.filter(r => r.date >= b.from), was = rolls.filter(r => r.date < b.from && r.date >= before), games = S.round.filter(g => here(g) && g.date >= b.from)
  return { classes: S.session.filter(s => s.date >= b.from).length, rolls: now.length, now: rate(now), was: was.length > 2 ? rate(was) : null, tries: sum(games, 'tries'), wins: sum(games, 'wins'), solid: b.goals.filter(g => g.rating === 3).length }
}
