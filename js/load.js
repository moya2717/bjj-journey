// What your training adds up to. Load is minutes × effort on a 1–10 scale, once per session (the session-RPE
// idea). Effort is the one you tapped; without a tap it's Garmin's heart rate, and without that, what's
// typical for the kind of session. Calories and heart rate measure the same work, so they're shown beside
// the load and never added to it.
// The load charts count all training unless you pick "BJJ only". The weekly range (loadplan.js) and
// readiness always count everything, since tired legs are tired legs.
import { S, cached } from './store.js'
import { byDateAsc, isoDate, monthRange, parseD, shiftMonth, sum, weekStart, ym } from './util.js'

export const LOAD_TYPES = ['BJJ', 'Runs', 'Lifts', 'Other']
const INTENSITY_RPE = { Easy: 3, Moderate: 5, Hard: 7 }
const CLASS_RPE = { Gi: 6, 'No-gi': 6, 'Open mat': 7, Private: 5, Competition: 9, 'Drilling only': 4 }
export const rpeIntensity = rpe => rpe <= 4 ? 'Easy' : rpe <= 7 ? 'Moderate' : 'Hard'

export const isRun = a => a.kind === 'activity' && a.type === 'Running'
export const isLift = a => a.kind === 'activity' && a.type === 'Strength training'
export const loadAll = () => (S.settings.loadView ?? 'all') === 'all'
const effort = x => +x.rpe || heartEffort(x) || (x.kind === 'session' ? CLASS_RPE[x.type] || 6 : INTENSITY_RPE[x.intensity] || 5)
const typeOf = x => x.kind === 'session' ? 0 : isRun(x) ? 1 : isLift(x) ? 2 : 3

// Heart rate says how hard a session was: 70% of your highest is about a 4, 80% a 6, 90% an 8.
// Not for lifting, where a hard set barely shows in the average. The third highest
// reading is your highest, so one bad reading from the strap or watch doesn't count.
const topHeart = () => cached('topHeart', () => [...S.session, ...S.activity].map(x => +x.garmin?.maxHr || 0).filter(Boolean).sort((a, b) => b - a)[2] || 0)
const heartEffort = x => !isLift(x) && +x.garmin?.avgHr && topHeart() ? Math.min(9, Math.max(2, Math.round((x.garmin.avgHr / topHeart() - .5) * 20))) : 0

export const loadOf = x => (+x.minutes || 0) * effort(x)
const entries = () => cached('loadEntries', () => [...S.session, ...S.activity].map(x => ({ date: x.date, t: typeOf(x), min: +x.minutes || 0, load: loadOf(x) })))

export function loadBetween(from, to) {
  const list = entries().filter(e => e.date >= from && e.date <= to)
  const by = f => LOAD_TYPES.map((_, t) => Math.round(sum(list.filter(e => e.t === t), f)))
  const load = by('load')
  const all = sum(load, x => x)
  return { minutes: by('min'), load, all, total: loadAll() ? all : load[0] }
}

// The output of a stretch of days, by kind of training: how often, how long, and what Garmin measured.
// The average heart rate counts each session by its length. `counted` is how many had calories.
export const output = (from, to) => cached(`output ${from} ${to}`, () => {
  const unit = distUnit(), list = [...S.session, ...S.activity].filter(x => x.date >= from && x.date <= to)
  const add = xs => {
    const beat = xs.filter(x => +x.garmin?.avgHr && +x.minutes), burnt = xs.filter(x => +x.garmin?.calories)
    return { n: xs.length, minutes: sum(xs, 'minutes'), load: Math.round(sum(xs, loadOf)), calories: Math.round(sum(burnt, x => x.garmin.calories)), counted: burnt.length,
      heart: beat.length ? Math.round(sum(beat, x => x.garmin.avgHr * x.minutes) / sum(beat, 'minutes')) : 0 }
  }
  const kinds = [...new Set(list.map(kindOf))].map(name => { const xs = list.filter(x => kindOf(x) === name); return { name, ...add(xs), dist: name === 'Running' ? sum(xs, r => distIn(r, unit)) : 0 } })
  return { ...add(list), unit, kinds: kinds.sort((a, b) => b.load - a.load) }
})
const kindOf = x => x.kind === 'session' ? 'BJJ' : isLift(x) ? 'Lifting' : x.type

const weekFrom = i => { const w = weekStart(new Date()); w.setDate(w.getDate() - 7 * i); return w }
const weekEnd = w => { const e = new Date(w); e.setDate(e.getDate() + 6); return isoDate(e) }

// Oldest first, ending with this week (or month) so far.
export const loadWeeks = n => Array.from({ length: n }, (_, k) => {
  const w = weekFrom(n - 1 - k)
  return { label: w.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }), from: isoDate(w), to: weekEnd(w), ...loadBetween(isoDate(w), weekEnd(w)) }
})
export const loadMonths = n => Array.from({ length: n }, (_, k) => {
  const m = shiftMonth(ym(new Date()), k - n + 1)
  return { label: parseD(m).toLocaleDateString(undefined, { month: 'short' }), ...loadBetween(...monthRange(m)) }
})

// This week so far against the 4 full weeks before it, and last week against the one before.
// A week more than 40% over the 4-week average is a spike worth easing into.
export const loadTrend = () => cached('loadTrend', () => {
  const w = loadWeeks(6), now = w[5].total, last = w[4].total, before = w[3].total
  const avg = sum(w.slice(1, 5), 'total') / 4
  return { now, last, before, avg, ratio: avg ? now / avg : null, wow: before ? (last - before) / before : null, spike: avg > 0 && now > avg * 1.4 }
})

// ---------- Runs ----------

const KM = { km: 1, mi: 1.609344 }
export const runs = () => cached('runs', () => S.activity.filter(isRun).sort(byDateAsc))
export const distUnit = () => S.settings.distUnit || runs().at(-1)?.unit || 'mi'
export const distIn = (r, unit) => (+r.distance || 0) * KM[r.unit || 'mi'] / KM[unit]
export const paceOf = (minutes, dist) => dist > 0 && minutes > 0 ? minutes / dist : null
export const fmtDist = d => (Math.round(d * 10) / 10).toString()

// Minutes as "1:05:30" or "32:15"; pace in minutes per unit as "8:42".
export function fmtClock(minutes) {
  if (minutes == null) return '—'
  const s = Math.round(minutes * 60), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, pad = n => String(n).padStart(2, '0')
  return (h ? h + ':' + pad(m) : m) + ':' + pad(s % 60)
}

export const runStats = () => cached('runStats', () => {
  const unit = distUnit(), list = runs()
  const total = rs => ({ n: rs.length, dist: sum(rs, r => distIn(r, unit)), minutes: sum(rs, 'minutes') })
  const inRange = (from, to) => list.filter(r => r.date >= from && r.date <= to)
  const weeks = Array.from({ length: 12 }, (_, k) => {
    const w = weekFrom(11 - k), rs = inRange(isoDate(w), weekEnd(w))
    return { label: w.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }), counts: [Math.round(total(rs).dist * 10) / 10] }
  })
  return {
    unit, n: list.length, weeks,
    week: total(inRange(isoDate(weekFrom(0)), '9999')),
    month: total(list.filter(r => r.date.startsWith(ym(new Date())))),
    longest: list.reduce((best, r) => distIn(r, unit) > (best ? distIn(best, unit) : 0) ? r : best, null),
  }
})
