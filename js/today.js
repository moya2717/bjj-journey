// One suggestion a day: class, run or rest, with the reason. Everything is measured against your own
// last four weeks, never a textbook number, so a heavy week reads as normal when it's your normal.
// Classes and runs compete evenly: your habit for that weekday, plus how far behind your usual you are.
import { S, cached } from './store.js'
import { cap, isoDate, parseD, plural, sum, today } from './util.js'
import { activeInjuries, injuryName } from './body.js'
import { distIn, distUnit, fmtDist, isRun, loadOf, paceOf } from './load.js'
import { loadPlan } from './loadplan.js'
import { readiness, todaysFocus } from './loop.js'
import { focusBlock, focusGoal } from './focus.js'
import { nextRace, raceWeek, raceWord, races } from './races.js'

const EASY_DAYS = { '5K': 4, '10K': 6, 'Half marathon': 9, Marathon: 14 } // how early the taper starts
const GENTLE = ['Recovery', 'Mobility / stretching', 'Yoga'] // these don't break a rest day

const shift = (date, n) => { const d = parseD(date); d.setDate(d.getDate() + n); return isoDate(d) }
const daysTo = (from, to) => Math.round((parseD(to) - parseD(from)) / 864e5)
const weekday = date => parseD(date).getDay()
const dayName = date => parseD(date).toLocaleDateString(undefined, { weekday: 'long' })
const median = list => [...list].sort((a, b) => a - b)[list.length >> 1] || 0
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const soonest = (list, day) => [...list].filter(e => e.date >= day).sort((a, b) => a.date.localeCompare(b.date))[0]

// What the 28 days before `day` look like: your usual week, your weekday habits, and the last six days.
export function habits(day) {
  const unit = distUnit(), from = shift(day, -28), days = {}
  ;[...S.session, ...S.activity].filter(x => x.date >= from && x.date < day && !GENTLE.includes(x.type)).forEach(x =>
    (days[x.date] ||= { class: [], run: [], other: [] })[x.kind === 'session' ? 'class' : isRun(x) ? 'run' : 'other'].push(x))
  const dates = Object.keys(days).sort(), span = dates.length ? daysTo(dates[0], day) : 0, weeks = span / 7
  const dist = date => sum(days[date]?.run || [], r => distIn(r, unit)), load = date => sum(Object.values(days[date] || {}).flat(), loadOf)
  const last = Array.from({ length: 6 }, (_, i) => shift(day, -1 - i)), has = kind => date => !!days[date]?.[kind].length
  const total = (kind, list) => sum(list, d => days[d]?.[kind].length || 0)
  // How often this weekday had one: 1 when it always does.
  const habit = (kind, date) => { const n = Math.min(4, Math.floor(span / 7)); return n ? Array.from({ length: n }, (_, i) => shift(date, -7 * (i + 1))).filter(has(kind)).length / n : 0 }
  // The longest run of each week, and the weekday it usually falls on.
  const longest = Array.from({ length: 4 }, (_, w) => Array.from({ length: 7 }, (_, i) => shift(day, -1 - i - 7 * w)).sort((a, b) => dist(b) - dist(a))[0]).filter(d => dist(d))
  const long = sum(longest, dist) / (longest.length || 1), longDays = longest.map(weekday), longDay = longDays.find(d => longDays.filter(x => x === d).length >= 2)
  const runs = dates.flatMap(d => days[d].run), pace = median(runs.map(r => paceOf(+r.minutes, distIn(r, unit))).filter(Boolean))
  const short = dates.map(dist).filter(d => d && d < long * .85)
  // Fast by the effort you tapped or, without one, by pace clearly quicker than your own.
  const fast = r => +r.rpe ? +r.rpe >= 7 : r.intensity === 'Hard' || paceOf(+r.minutes, distIn(r, unit)) < pace * .94
  const loads = median(dates.map(load))
  let streak = 0; while (days[shift(day, -1 - streak)]) streak++
  let best = 0, row = 0; for (let i = 28; i > streak; i--) { row = days[shift(day, -i)] ? row + 1 : 0; best = Math.max(best, row) }
  return {
    unit, days, span, pace, trained: dates.length, streak, best, long, longDay, habit, has, last,
    classes: total('class', dates) / weeks, runs: total('run', dates) / weeks, miles: sum(dates, dist) / weeks, load: sum(dates, load) / weeks,
    did: { classes: total('class', last), miles: sum(last, dist), load: sum(last, load), off: last.filter(d => !days[d]).length },
    easy: median(short) || long * .6,
    ranLong: n => last.slice(0, n).some(d => long && dist(d) >= long * .85), ranFast: n => last.slice(0, n).some(d => (days[d]?.run || []).some(fast)),
    hard: date => load(date) > loads * 1.6 || Object.values(days[date] || {}).flat().some(x => +x.rpe >= 9),
  }
}

const usually = day => `You usually train on ${dayName(day)}s.`
const EASE_TRY = 'Drill it, and keep the rounds light.'

// The pick for a day, from what came before it. `body` is today's check-in and injuries; `done` is what
// you've already trained that day.
export function pick(day, { body = {}, done = [] } = {}) {
  const h = habits(day), race = nextRace(day), event = soonest(S.profile.tournaments, day), yesterday = shift(day, -1)
  const inDays = e => e ? daysTo(day, e.date) : Infinity
  const rest = (why, tryThis = 'Sleep, eat well and take a walk if you’re restless.', title = 'Rest today') => ({ kind: 'rest', title, why, tryThis })

  if (!inDays(race)) return { kind: 'race', title: `Race day: ${race.name || race.distance}`, why: 'The training is done. Enjoy it.', tryThis: 'Start a little slower than feels right, and pass people later.' }
  if (!inDays(event)) return { kind: 'race', title: `Competition day: ${event.name}`, why: 'The training is done. Trust your A-game.', tryThis: 'Get the first grip, and breathe out when it gets hard.' }
  if (inDays(race) === 1 || inDays(event) === 1) return rest(`${inDays(race) === 1 ? cap(raceWord(race)) : event.name} is tomorrow.`, 'Lay out your kit, then get to bed early.')
  if (body.severe) return rest(`Your ${body.severe} is marked severe. Give it time, and ask a doctor before you train on it.`)
  if (body.drained) return rest('You checked in with poor sleep and low energy. One day off costs you nothing.')

  // Too little logged to know your week yet.
  if (h.span < 14 || h.trained < 4) return { kind: 'start', title: 'Go to class if there’s one today', why: 'After two weeks of entries, this goes by your own pattern.', tryThis: classFocus() }

  const over = h.did.load > h.load * 1.4, limit = Math.max(6, h.best)
  if (h.streak > limit && h.streak <= limit + 2) return rest(`You’ve trained ${h.streak} days in a row, more than you usually do.`)
  if (over && !h.did.off) return rest(`The last week was well above your usual, with no day off.`)

  // The week's load range: past it means rest, and a lighter week means easy days until it's full.
  const plan = loadPlan(day, done.length ? day : yesterday), light = ['light', 'after'].includes(plan.mode), week = raceWeek(day)
  if (!done.length && plan.state === 'over') return rest('This week is already well past your usual load.')
  if (!done.length && light && plan.now >= plan.high) return rest('This is your lighter week, and you’ve done enough of it.')
  if (!done.length && ['taper', 'race'].includes(plan.mode) && plan.now >= plan.high) return rest(`You’ve done enough this week. Save your legs for ${raceWord(week.race)}.`)

  // Class only on weekdays that have had one lately; you can run any day.
  const share = (did, usual) => usual ? clamp(1 - did / usual, -1, 1) : 0
  const habit = { class: h.habit('class', day), run: h.habit('run', day) }
  const behind = { class: share(h.did.classes, h.classes), run: share(h.did.miles, h.miles) }
  const near = (e, days) => inDays(e) <= days
  const score = {
    class: habit.class && !done.includes('class') ? habit.class + behind.class / 2 + (near(event, 28) ? .2 : 0) : -1,
    run: h.miles && !done.includes('run') ? habit.run + behind.run / 2 + (near(race, 56) ? .2 : 0) + (runKind(day, h) === 'easy' ? 0 : .15) : -1,
  }
  if (done.length) { const k = done.includes('class') ? 'run' : 'class'; if (habit[k] < .5) return null }
  else if (Math.max(habit.class, habit.run) < .35 && Math.max(behind.class, behind.run) < .35) return rest(`You usually take ${dayName(day)}s off, and your week is on track.`)

  // Reasons to go easy, most important first.
  const raced = races().find(r => { const n = daysTo(r.date, day); return n > 0 && n <= 3 })
  const taper = near(race, EASY_DAYS[race?.distance] || 4) ? race : near(event, 3) ? event : null
  const ease = taper ? `${taper === race ? cap(raceWord(race)) : event.name} is ${plural(inDays(taper), 'day')} away, so keep it short and easy.`
    : raced ? 'You raced this week, so let your legs come back.'
    : body.light ? `Going easy today: ${body.light}.`
    : h.did.off === 6 ? 'Nothing is logged for the last week. If you had time off, ease back in.'
    : plan.mode === 'after' ? 'This is your lighter week, to recover from the race, so keep it easy.'
    : light ? 'This is your lighter week, after a few steady ones, so keep it easy.'
    : plan.state === 'high' ? 'This week is past the top of your load range, so keep today easy.'
    : over ? 'The last week was above your usual, so keep today easy.'
    : done.length ? 'You’ve already trained today, so keep this one easy.'
    : h.hard(yesterday) ? 'Yesterday was a hard one, so keep today easy.' : ''

  // In a race's lighter and taper weeks the long run stays, only shorter, unless something else says go easy.
  const planned = ['light', 'taper'].includes(week?.phase) && week.long > 0 && (!taper || taper.id === week.race.id)
    && !(raced || body.light || over || done.length || plan.state === 'high' || h.hard(yesterday))
  if (score.class < 0 && score.run < 0) return rest(`There’s usually no class on ${dayName(day)}s.`)
  return score.run > score.class ? runDay(day, h, { race, week, planned, ease, taper, both: habit.class >= .5 && !done.length }) : classDay(day, h, { ease, habit, both: habit.run >= .5 && !done.length })
}

function classFocus() {
  const b = focusBlock()
  return b ? `${b.name}: ${lower(focusGoal(b).text)}` : todaysFocus()[0]?.text || 'Pick one thing to fix before you walk in, and try it in every round.'
}
const lower = s => s.charAt(0).toLowerCase() + s.slice(1)

function classDay(day, h, { ease, habit, both }) {
  const count = `Today would make ${h.did.classes + 1} in 7 days, and ${Math.round(h.classes)} is your usual.`
  return { kind: 'class', title: ease ? 'Go to class, and keep it light' : 'Go to class', why: ease || (habit.class >= .5 ? `${usually(day)} ` : '') + count,
    tryThis: ease ? `${classFocus().replace(/\.$/, '')}. ${EASE_TRY}` : classFocus(), also: both ? `You often run on ${dayName(day)}s too. Keep that one easy.` : '' }
}

// One long run and one faster run a week, on days that suit them; the rest easy.
function runKind(day, h) {
  const onLongDay = d => weekday(d) === h.longDay
  if (h.long && !h.ranLong(5) && (onLongDay(day) || (h.longDay == null && [0, 6].includes(weekday(day))))) return 'long'
  return h.runs >= 2.5 && !h.ranFast(6) && !h.ranLong(1) && !onLongDay(shift(day, 1)) ? 'fast' : 'easy'
}

function runDay(day, h, { race, week, planned, ease, taper, both }) {
  const u = h.unit, left = h.miles * 1.1 - h.did.miles, own = runKind(day, h), kind = !ease || (planned && own === 'long') ? own : 'easy', long = kind === 'long', fast = kind === 'fast'
  const length = d => Math.max(u === 'km' ? 3 : 2, Math.round(d)), about = d => `about ${length(d)} ${u}`
  const easy = taper ? h.easy * .7 : clamp(left, h.easy * .6, h.easy)
  const count = d => `That would make ${Math.round(h.did.miles + length(d))} ${u} in 7 days, and ${Math.round(h.miles)} is your usual.`, aim = !week?.long ? h.long : planned ? week.long : Math.max(week.long, h.long), far = clamp(left, aim * .8, aim)
  const also = both ? fast || long ? 'There’s usually class today too. Go light there, so the run is the hard part.' : 'There’s usually class today too, so save your legs for it.' : ''
  if (long) return { kind: 'run', title: `Long run, ${about(far)}`, why: `${week ? raceNote(week) : 'It’s time for this week’s long one.'} ${count(far)}`, also,
    tryThis: week?.phase === 'build' && daysTo(day, week.race.date) <= 56 ? 'Run the last mile or two at race effort.' : 'Start slower than you want to, and finish feeling you could go on.' }
  const reps = ['5K', '10K'].includes(race?.distance), minutes = reps ? 45 : 40
  if (fast) return { kind: 'run', title: `Faster run, about ${minutes} minutes`, why: `You haven’t run fast in the last week. ${h.pace ? count(minutes / h.pace) : ''}`.trim(), also,
    tryThis: reps ? '10 minutes easy, 5 times 3 minutes hard with 2 easy between, then 10 easy.' : '10 minutes easy, 20 at a pace you could hold for an hour, then 10 easy.' }
  return { kind: 'run', title: `Easy run, ${about(easy)}`, why: ease || count(easy), tryThis: 'Keep it slow enough to talk in full sentences.', also }
}

const raceNote = w => `It’s week ${w.of - w.left} of ${w.of} to ${raceWord(w.race)}${{ light: ', a lighter one', taper: ', so shorter than last week' }[w.phase] || ''}.`

const listed = x => x.kind === 'session' ? `${x.type}${x.minutes ? `, ${x.minutes} min` : ''}` : isRun(x) && x.distance ? `${fmtDist(+x.distance)} ${x.unit || 'mi'} run` : x.type

// Today's suggestion. Once you've trained, it's the other half of a double day, or a look at tomorrow.
export const suggestion = () => cached('suggestion ' + today(), () => {
  const day = today(), r = readiness(), hurt = activeInjuries().find(i => i.severity >= 3), t = r.tags
  const body = { severe: hurt && injuryName(hurt).toLowerCase(), drained: t.from === 'check-in' && t.sleep === 'poor' && t.energy === 'low', light: r.level === 'light' && r.why.join(', ') }
  const trained = [...S.session, ...S.activity].filter(x => x.date === day), done = [trained.some(x => x.kind === 'session') && 'class', trained.some(isRun) && 'run'].filter(Boolean)
  if (!done.length) return pick(day, { body })
  const more = done.length < 2 && pick(day, { body, done })
  if (more && ['class', 'run'].includes(more.kind)) return more
  const next = pick(shift(day, 1))
  return { kind: 'done', title: 'Today’s training is in', why: `${trained.map(listed).join(' and ')}.`, tryThis: '', also: `Tomorrow: ${lower(next.title)}.` }
})
