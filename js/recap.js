// Year in the dojo: a year of training as a few big moments. It's worked out from your log each time, so this
// year's keeps counting until December 31 and every later year gets its own. It may be shown to someone, so
// injuries, how you felt, your thoughts and your partners' names stay out of it. It never compares two stretches
// of time: a quiet month may only be a month you didn't log.
import { S, cached } from './store.js'
import { byDateAsc, isoDate, parseD, plural, sum, today, weekStart } from './util.js'
import { distIn, distUnit, fmtDist, isLift, isRun } from './load.js'
import { landedIds, rankName, recordOf, sparred, techById } from './model.js'
import { countedTwice } from './garmin.js'

const HALF = { mi: 13.1094, km: 21.0975 }
const isClass = x => x.kind === 'session' && x.type !== 'Competition' // a competition has its own moment
const isSki = x => x.type === 'Skiing'
const days = list => new Set(list.map(x => x.date)).size

// Everything you trained up to today, once. Example entries stop counting when you have one of your own.
const trained = () => cached('trained ' + today(), () => {
  const all = [...S.session, ...S.activity].filter(x => x.date && x.date <= today() && !countedTwice().has(x.id)).sort(byDateAsc)
  return all.some(x => !x.example) ? all.filter(x => !x.example) : all
})
const mine = x => !x.example || trained().every(t => t.example)

export const years = () => [...new Set(trained().map(x => x.date.slice(0, 4)))].reverse()

// The year to open on: this one, or in January the one that just ended.
export function latest(day = today()) {
  const last = String(day.slice(0, 4) - 1)
  return day.slice(5, 7) === '01' && years().includes(last) ? last : years()[0]
}

// On Home from December 15 to January 15. Put it away in December and it comes back once, when the year is done.
export function onHome(day = today()) {
  const md = day.slice(5), year = md >= '12-15' ? day.slice(0, 4) : md <= '01-15' ? String(day.slice(0, 4) - 1) : ''
  return year && S.settings.recapAway !== day.slice(0, 7) && days(trained().filter(x => x.date.startsWith(year))) >= 10 ? year : ''
}

export const recap = year => cached(`recap ${year} ${today()}`, () => {
  const from = `${year}-01-01`, end = `${year}-12-31`, open = today() <= end, to = open ? today() : end
  const inYear = x => x.date >= from && x.date <= to, all = trained().filter(inYear)
  // The day a kind of training first shows up in your log, when that's partway through this year.
  const began = is => { const first = trained().find(is)?.date || ''; return first > `${year}-01-14` && first <= to ? first : '' }
  return { year, open, to, began: began(() => true), days: days(all), minutes: sum(all, 'minutes'), totals: totals(all),
    mat: mat(all.filter(x => x.kind === 'session'), began(isClass), to), moves: moves(inYear, all), miles: miles(all.filter(isRun), began(isRun)), week: week(all), big: bigDays(inYear) }
})

// "6 classes", "31 miles", "2 lifts": what a stretch of training adds up to, by kind. Only what you did.
const unitName = () => distUnit() === 'km' ? 'kilometer' : 'mile'
export const long = d => d >= 100 ? Math.round(d).toLocaleString() : fmtDist(d)
const distance = list => sum(list, r => distIn(r, distUnit()))
function totals(list) {
  const runs = list.filter(isRun), dist = distance(runs), others = list.filter(x => x.kind === 'activity' && !isRun(x) && !isLift(x) && !isSki(x)).length
  const line = (n, one, many = one + 's') => [n, n === 1 ? one : many]
  return [line(list.filter(isClass).length, 'class', 'classes'), dist ? [long(dist), unitName() + (long(dist) === '1' ? '' : 's')] : line(runs.length, 'run'), line(list.filter(isLift).length, 'lift'), line(days(list.filter(isSki)), 'ski day'), line(others, 'other session')].filter(([n]) => n)
}

function mat(list, began, to) {
  const classes = list.filter(isClass)
  if (!classes.length) return null
  // Months ahead, and months before your log starts, are blank and not zero.
  const months = Array.from({ length: 12 }, (_, i) => { const m = to.slice(0, 5) + String(i + 1).padStart(2, '0'); return m > to.slice(0, 7) || m < began.slice(0, 7) ? null : classes.filter(s => s.date.startsWith(m)).length })
  const top = Math.max(...months), busiest = months.filter(Boolean).length > 2 && months.filter(n => n === top).length === 1 ? months.indexOf(top) : -1
  return { classes: classes.length, minutes: sum(list, 'minutes'), rounds: sum(classes, 'rounds'), months, top, busiest, began }
}

// The moves you landed most, in rolls, positional rounds and competition. With none noted, the ones you drilled most.
function moves(inYear, all) {
  const count = ids => Object.entries(ids.reduce((c, id) => { if (techById(id)) c[id] = (c[id] || 0) + 1; return c }, {})).map(([id, n]) => ({ tech: techById(id), n })).sort((a, b) => b.n - a.n || a.tech.name.localeCompare(b.tech.name))
  const subs = S.profile.tournaments.filter(inYear).flatMap(t => (t.matches || []).filter(m => m.result === 'Win' && m.method === 'Submission').map(m => m.techId))
  const landed = count([...sparred().filter(r => inYear(r) && mine(r)).flatMap(landedIds), ...subs])
  const drilled = landed.length ? [] : count(all.flatMap(s => [...new Set(s.drilled || [])]))
  const list = landed.length ? landed : drilled
  return list.length ? { landed: landed.length > 0, top: list.slice(0, 3), different: list.length } : null
}

function miles(runs, began) {
  const unit = distUnit(), dist = distance(runs), far = runs.reduce((best, r) => distIn(r, unit) > (best ? distIn(best, unit) : 0) ? r : best, null)
  return far ? { dist, unit, n: runs.length, unitName: unitName() + 's', longest: { dist: distIn(far, unit), date: far.date }, halves: Math.floor(dist / HALF[unit]), began } : null
}

// Your biggest week by hours, once there are a few to pick from.
function week(all) {
  const by = {}
  all.forEach(x => (by[isoDate(weekStart(parseD(x.date)))] ||= []).push(x))
  const [best] = Object.entries(by).map(([monday, list]) => ({ monday, list, minutes: sum(list, 'minutes') })).sort((a, b) => b.minutes - a.minutes)
  if (Object.keys(by).length < 4 || !best.minutes) return null
  const sunday = parseD(best.monday); sunday.setDate(sunday.getDate() + 6)
  return { from: best.monday, to: isoDate(sunday), minutes: best.minutes, totals: totals(best.list) }
}

// Belts, competitions and races, in order. A race counts once its day has passed, like its bib on the wall.
function bigDays(inYear) {
  const result = t => { const { wins, losses } = recordOf(t); return t.place && t.place !== 'No medal' ? t.place : wins + losses ? `${wins} won, ${losses} lost` : '' }
  return [
    ...S.profile.promotions.map(p => ({ kind: 'belt', date: p.date, name: rankName(p), note: 'Promoted' })),
    ...S.profile.tournaments.map(t => ({ kind: 'comp', date: t.date, name: t.name, note: result(t), medal: t.place && t.place !== 'No medal' ? t.place : '' })),
    ...(S.settings.races || []).filter(r => r.date < today()).map(r => ({ kind: 'race', date: r.date, name: r.name || r.distance, note: r.name && r.distance !== 'Other race' ? r.distance : '' })),
  ].filter(x => x.date && inYear(x)).sort(byDateAsc)
}

// The competition and race lines of the last page and the picture, with no event names.
export const bigTotals = r => [['comp', 'competition'], ['race', 'race']].map(([kind, one]) => [r.big.filter(b => b.kind === kind).length, one]).filter(([n]) => n)
  .map(([n, one]) => plural(n, one).split(' '))
