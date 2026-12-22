// Your races, and the weeks that lead up to one. The plan starts from the longest run you've done lately
// and climbs evenly, never more than a mile a week, to a peak two weeks out. Every fourth week is lighter,
// then you taper.
// It's worked out again each Monday from what you really ran, so a missed week moves it and never doubles up.
// These are common coaching rules, not a prediction. loadplan.js and today.js both follow these weeks.
import { S, cached } from './store.js'
import { isoDate, parseD, today, weekStart } from './util.js'
import { distIn, distUnit, runs } from './load.js'

// How many weeks before race week the build starts, the longest run it reaches, in miles, and how many
// weeks of taper come before race week.
const BUILD = { '5K': { weeks: 6, peak: 6, taper: 0 }, '10K': { weeks: 8, peak: 8, taper: 0 }, 'Half marathon': { weeks: 12, peak: 11, taper: 1 }, Marathon: { weeks: 16, peak: 20, taper: 2 } }
export const RACES = [...Object.keys(BUILD), 'Other race']
const MILE = { mi: 1, km: 1.609344 }

const shift = (date, n) => { const d = parseD(date); d.setDate(d.getDate() + n); return isoDate(d) }
const mondayOf = date => isoDate(weekStart(parseD(date)))
const weeksTo = (from, race) => Math.round((parseD(mondayOf(race.date)) - parseD(from)) / 6048e5)

export const races = () => S.settings.races || []
export const nextRace = (day = today()) => races().filter(r => r.date >= day).sort((a, b) => a.date.localeCompare(b.date))[0]
export const raceWord = r => r.distance === 'Other race' ? 'your race' : `your ${r.distance.toLowerCase()}`

// The race this week is for. A 10K three weeks before a half is practice, so the longest one leads.
export function goalRace(day = today()) {
  const from = mondayOf(day), order = r => RACES.indexOf(r.distance)
  return races().filter(r => BUILD[r.distance] && r.date >= from && weeksTo(from, r) <= BUILD[r.distance].weeks)
    .sort((a, b) => order(b) - order(a) || a.date.localeCompare(b.date))[0]
}

// Lighter weeks count back from the taper, so the last one lands three weeks before the longest run.
const phaseOf = (left, { weeks, taper }) => left === 0 ? 'race' : left <= taper ? 'taper' : left > weeks ? 'base' : left < weeks && (left - taper) % 4 === 0 ? 'light' : 'build'

// Every week from the one `day` is in to race week: { from, left, phase, long }. `long` is 0 until there
// are runs to start from, and in race week, where the race is the long one.
export const raceWeeks = (race, day = today()) => cached(`raceWeeks ${race.id} ${race.date} ${race.distance} ${day}`, () => {
  const plan = BUILD[race.distance], from = mondayOf(day)
  if (!plan || race.date < from) return []
  const unit = distUnit(), mile = MILE[unit], raced = new Set(races().map(r => r.date))
  const recent = runs().filter(r => r.date >= shift(from, -28) && r.date < from && !raced.has(r.date)).map(r => distIn(r, unit))
  const peak = Math.round(plan.peak * mile)
  let reach = Math.min(peak, Math.max(0, ...recent))
  const weeks = Array.from({ length: weeksTo(from, race) + 1 }, (_, i) => {
    const week = shift(from, 7 * i), left = weeksTo(week, race), phase = phaseOf(left, plan)
    return { from: week, left, phase: phase === 'light' && S.settings.lightSkip === week ? 'build' : phase }
  })
  let climbs = weeks.filter(w => w.phase === 'build').length
  return weeks.map(({ from, left, phase }) => {
    // Rounded at each step, so next Monday's plan starts exactly where this one said it would.
    if (phase === 'build' && reach) reach = Math.max(reach, Math.round(reach + Math.min(mile, (peak - reach) / climbs--)))
    const share = { build: 1, base: 1, light: .75, taper: left === 1 ? .65 : .8, race: 0 }[phase]
    return { from, left, phase, long: Math.round(reach * share) }
  })
})

// This week in the build, or nothing when no race is close enough to train for.
export function raceWeek(day = today()) {
  const race = goalRace(day)
  return race && { race, of: BUILD[race.distance].weeks + 1, ...raceWeeks(race, day)[0] }
}

// The week after a half or a marathon is for recovering.
export const justRaced = monday => races().some(r => ['Half marathon', 'Marathon'].includes(r.distance) && r.date >= shift(monday, -7) && r.date < monday)
export const buildStart = race => BUILD[race.distance] && shift(mondayOf(race.date), -7 * BUILD[race.distance].weeks)
