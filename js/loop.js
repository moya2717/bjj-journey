// The learning loop: review after the week, and know when to push or go light.
// Everything here is read from the journal you already keep.
import { S, cached } from './store.js'
import { byDateDesc, daysAgo, isoDate, sum, today, topKeys, weekStart } from './util.js'
import { rollMoves, roundResults, techById } from './model.js'
import { activeInjuries, soreSpot } from './body.js'
import { distIn, loadOf, loadWeeks, runs, runStats } from './load.js'
import { loadPlan } from './loadplan.js'

// Sessions with a short "Something that worked" or "Something to fix" note, newest first.
export const recentNotes = (key, days) => S.session.filter(s => s.date >= daysAgo(days) && s[key] && s[key].length <= 140).sort(byDateDesc)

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

