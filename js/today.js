// The BJJ card on Home: how to take today's class, from everything your body has already done. Runs, lifts
// and ski days all count toward the load, but the advice is only ever about BJJ. Everything is measured
// against your own last four weeks, never a textbook number.
import { S, cached } from './store.js'
import { cap, isoDate, parseD, pct, plural, sum, today } from './util.js'
import { activeInjuries, soreSpot } from './body.js'
import { loadOf } from './load.js'
import { loadPlan } from './loadplan.js'
import { readiness } from './loop.js'
import { samurai } from './samurai.js'

// Your races. A date is all they need: in the last days before one, BJJ goes light to save your legs.
const SAVE_LEGS = { '5K': 3, '10K': 4, 'Half marathon': 7, Marathon: 10, 'Other race': 4 }
export const RACES = Object.keys(SAVE_LEGS)
export const races = () => S.settings.races || []
export const nextRace = (day = today()) => soonest(races(), day)

export const GENTLE = ['Recovery', 'Mobility / stretching', 'Yoga'] // these don't break a rest day
const shift = (date, n) => { const d = parseD(date); d.setDate(d.getDate() + n); return isoDate(d) }
const daysTo = (from, to) => Math.round((parseD(to) - parseD(from)) / 864e5)
const dayName = date => parseD(date).toLocaleDateString(undefined, { weekday: 'long' })
const median = list => [...list].sort((a, b) => a - b)[list.length >> 1] || 0
const soonest = (list, day) => [...list].filter(e => e.date >= day).sort((a, b) => a.date.localeCompare(b.date))[0]
const raceName = r => r.name || (r.distance === 'Other race' ? 'your race' : `your ${r.distance.toLowerCase()}`)

// What the 28 days before `day` look like: which weekdays have class, what a usual day costs, days in a row.
function habits(day) {
  const from = shift(day, -28), days = {}
  ;[...S.session, ...S.activity].filter(x => x.date >= from && x.date < day && !GENTLE.includes(x.type)).forEach(x => (days[x.date] ||= []).push(x))
  const dates = Object.keys(days).sort(), span = dates.length ? daysTo(dates[0], day) : 0, usual = median(dates.map(d => sum(days[d], loadOf)))
  const weeks = Math.min(4, Math.floor(span / 7)), hasClass = d => (days[d] || []).some(x => x.kind === 'session')
  let streak = 0; while (days[shift(day, -1 - streak)]) streak++
  let best = 0, row = 0; for (let i = 28; i > streak; i--) { row = days[shift(day, -i)] ? row + 1 : 0; best = Math.max(best, row) }
  return {
    span, streak, best, classes: dates.filter(hasClass).length,
    classDay: weeks > 0 && Array.from({ length: weeks }, (_, i) => shift(day, -7 * (i + 1))).filter(hasClass).length / weeks >= .35,
    idle: !Array.from({ length: 6 }, (_, i) => shift(day, -1 - i)).some(d => days[d]),
    big: d => sum(days[d] || [], loadOf) > usual * 1.6 || (days[d] || []).some(x => +x.rpe >= 9),
  }
}

// How to take BJJ on a day, from what came before it. `body` is today's check-in and injuries; `already` is
// what you've trained today besides BJJ. It never says go hard while an injury isn't marked healed, or past
// STREAK training days without a rest day.
const STREAK = 6
export function pick(day, { body = {}, already = [] } = {}) {
  const h = habits(day), race = nextRace(day), event = soonest(S.profile.tournaments, day), yesterday = shift(day, -1)
  const inDays = e => e ? daysTo(day, e.date) : Infinity
  const rest = why => ({ kind: 'rest', title: 'Rest from BJJ today', why }), light = why => ({ kind: 'light', title: 'Keep class light today', why: `${why} Drill, and skip the hard rounds.` })

  if (!inDays(race)) return { kind: 'race', title: `Race day: ${race.name || race.distance}`, why: 'The training is done. Enjoy it.' }
  if (!inDays(event)) return { kind: 'race', title: `Competition day: ${event.name}`, why: 'The training is done. Trust your A-game.' }
  if (inDays(race) === 1 || inDays(event) === 1) return rest(`${inDays(race) === 1 ? cap(raceName(race)) : event.name} is tomorrow.`)
  if (body.severe) return rest(`Your ${body.severe} is marked severe. Give it time, and ask a doctor before you train on it.`)
  if (body.drained) return rest('You checked in with poor sleep and low energy. One day off costs you nothing.')

  // Training every single day for a month is somebody's usual, so that one isn't told to rest each morning.
  if (h.streak < 28 && h.streak > Math.max(STREAK, h.best)) return rest(`You’ve trained ${h.streak} days in a row, more than you usually do.`)

  // Reasons to keep class light that hold however little you've logged, most important first.
  const raced = races().find(r => { const n = daysTo(r.date, day); return n > 0 && n <= 3 })
  const careful = inDays(race) <= (SAVE_LEGS[race?.distance] || 4) ? `${cap(raceName(race))} is ${plural(inDays(race), 'day')} away, so save your legs.`
    : inDays(event) <= (samurai(day) ? 7 : 3) ? `${event.name} is ${plural(inDays(event), 'day')} away, so stay fresh for it.`
    : raced ? 'You raced this week, so let your legs come back.'
    : body.light ? `Going easy today: ${body.light}.` : ''

  // Too little logged to know your week yet.
  const unknown = h.span < 14 || h.classes < 4
  if (unknown && careful) return light(careful)
  if (unknown && !body.mild) return { kind: 'start', title: 'Go to class if there’s one today', why: 'After two weeks of entries, this goes by your own pattern.' }
  if (!unknown && !h.classDay) return { kind: 'off', title: 'No class today', why: `You don’t usually have BJJ on ${dayName(day)}s.` }

  const plan = loadPlan(day, already.length ? day : yesterday)
  if (plan.state === 'over') return rest('Everything you’ve trained this week already adds up to well past your usual.')
  if (['light', 'taper'].includes(plan.mode) && plan.now >= plan.high) return rest(`This is your lighter week${plan.mode === 'taper' ? ` before ${event.name}` : ''}, and you’ve done enough of it.`)

  const ease = careful || (h.idle ? 'Nothing is logged for the last week. If you had time off, ease back in.'
    : plan.mode === 'light' ? 'This is your lighter week, after a few steady ones.'
    : plan.state === 'high' ? 'All your training this week is already past your usual range.'
    : already.length ? 'You’ve already trained today.'
    : h.big(yesterday) ? 'Yesterday was a big day for you.' : '')
  if (ease) return light(ease)
  if (body.mild) return { kind: 'class', title: `Train around your ${body.mild}`, why: 'It isn’t marked healed, so pick rounds that leave it alone, and tap early.' }
  if (h.streak > STREAK) return { kind: 'class', title: 'Go to class, but not flat out', why: `You’ve trained ${h.streak < 28 ? `${h.streak} days in a row` : 'every day for four weeks'}. A rest day soon would do you good.` }
  const why = plan.known ? `All your training this week is at ${pct(plan.now / plan.usual)} of your usual, so there’s room.` : `You usually have BJJ on ${dayName(day)}s.`
  return { kind: 'class', title: 'Go hard if you feel good', why }
}

// Today's advice, with how you feel and what you've already done.
export const suggestion = () => cached('suggestion ' + today(), () => {
  const day = today(), r = readiness(), hurt = activeInjuries()[0], sore = hurt && soreSpot(hurt), t = r.tags
  if (S.session.some(x => x.date === day)) return { kind: 'done', title: 'Today’s class is in', why: '' }
  const body = { severe: hurt?.severity >= 3 && sore, mild: sore, drained: t.from === 'check-in' && t.sleep === 'poor' && t.energy === 'low', light: r.level === 'light' && r.why.join(', ') }
  return pick(day, { body, already: S.activity.filter(x => x.date === day && !GENTLE.includes(x.type)) })
})

// Whether this is a time to leave targets alone: something isn't healed, it's a lighter week, or today's advice is to
// ease off.
export const takeItEasy = () => activeInjuries().length > 0 || ['light', 'taper'].includes(loadPlan().mode) || ['rest', 'light'].includes(suggestion().kind)
