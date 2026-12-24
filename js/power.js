// Your power level, the forms it takes you through, and your achievements. It's all worked out from your log each
// time, so a restored backup gives the same numbers, entries from before this was here count, and there's nothing to
// fill in. Your BJJ level (skills.js) says how much jiu-jitsu you know; power is everything you've put in, runs and
// lifts too.
//
// It follows how training works, so the shortest way up is a sensible one. A week pays for five training days and
// no more, however long or hard they were. A real day off pays as much as a day of training. The week before a race
// or a competition counts in full, trained or rested. Learning, trying and getting back up pay whether you won or
// not. Nothing runs down while you're away.
import { S, cached } from './store.js'
import { byDateAsc, isoDate, parseD, today, weekStart } from './util.js'
import { distIn, isLift, isRun, loadOf } from './load.js'
import { BELTS } from './vocab.js'
import { currentRank, landedIds, rollMoves, roundResults, sparred, techById } from './model.js'
import { GAME_AXES } from './analysis.js'
import { countedTwice } from './garmin.js'
import { comps, firstTimes, practice } from './gear.js'
import { opponents } from './rivals.js'
import { GENTLE } from './today.js'
import { LADDER } from './ladder.js'
import { scenarioLog } from './scenarios.js'

export const PAY = { day: 100, days: 5, rest: 100, move: 50, live: 100, tiers: { 3: 150, 10: 300, 25: 600, 50: 1000 }, first: 25, up: 50, escape: 30, note: 20, back: 150, comp: 500, match: 50, race: 300, long: 500, stripe: 250, belt: 1000 }
export const TAPER = 7 // the days before a race or a competition that count in full
const AWAY = 14 // days without an entry before coming back is an event of its own

export const FORMS = [[0, 'First Spark'], [1000, 'Steady Flame'], [4000, 'Iron Will'], [10000, 'Second Wind'], [20000, 'Storm Heart'], [35000, 'Past the Limit'], [55000, 'Rolling Thunder'], [80000, 'Silent Storm'], [120000, 'Unshaken'], [180000, 'Boundless']]
  .map(([at, name], i) => ({ i, at, name }))

// Where power comes from, in the order the screen shows it.
export const SOURCES = {
  train: ['Training days', `${PAY.day} a day, up to ${PAY.days} days a week. How long or how hard doesn’t change it.`],
  rest: ['Real rest', `${PAY.rest} for a week you trained in and still took a day off. Yoga and mobility count as rest.`],
  learn: ['Learning moves', 'A new move, the first time you try it live, the first time it lands, and each color it reaches on your skill tree.'],
  spirit: ['Getting back up', 'A better round after a rough one, an escape, writing down what went wrong, and coming back after time away.'],
  big: ['Big days', 'Competitions and races, the same whatever the result, and every stripe and belt.'],
}

const shift = (date, n) => { const d = parseD(date); d.setDate(d.getDate() + n); return isoDate(d) }
const weekOf = date => isoDate(weekStart(parseD(date)))
const past = x => x.date && x.date <= today()
const uniq = list => [...new Set(list)]
const group = (list, key) => list.reduce((by, x) => ((by[key(x)] ||= []).push(x), by), {})
const everything = () => cached('power log ' + today(), () => [...S.session, ...S.activity].filter(x => past(x) && !countedTwice().has(x.id)).sort(byDateAsc))
const doneRaces = () => (S.settings.races || []).filter(r => r.date && r.date < today())
const isLong = r => /half|marathon/i.test(r.distance || '')

// The days you trained, and each week they make: how many counted, and whether it had a real day off.
const trainedDays = () => cached('trainedDays ' + today(), () => uniq(everything().filter(x => !GENTLE.includes(x.type)).map(x => x.date)))
export const powerWeeks = () => cached('powerWeeks ' + today(), () => {
  const days = trainedDays(), on = new Set(days), first = days[0]
  // Days off just before a race or a competition stand in for training days.
  const eased = [...(S.settings.races || []), ...S.profile.tournaments].filter(e => e.date).flatMap(e => Array.from({ length: TAPER }, (_, i) => shift(e.date, -i - 1))).filter(d => first && d >= first && d < today() && !on.has(d))
  return Object.entries(group(uniq([...days, ...eased]), weekOf)).sort().map(([from, list]) => {
    const to = shift(from, 6), trained = list.filter(d => on.has(d)).length
    return { from, to, counted: list.sort().slice(0, PAY.days), rested: to < today() && trained < 7 && list.length >= 3 }
  })
})

// Every time a move landed live: { id: [dates] }.
const landings = () => cached('landings ' + today(), () => {
  const by = {}, add = (id, date) => id && (by[id] ||= []).push(date)
  sparred().filter(past).forEach(r => landedIds(r).forEach(id => add(id, r.date)))
  S.profile.tournaments.filter(past).forEach(t => (t.matches || []).filter(m => m.result === 'Win' && m.method === 'Submission').forEach(m => add(m.techId, t.date)))
  Object.values(by).forEach(list => list.sort())
  return by
})
const misses = () => cached('misses ' + today(), () => sparred().filter(past).sort(byDateAsc).flatMap(r => rollMoves(r).filter(m => m.outcome === 'tried').map(m => ({ id: m.techId, date: r.date }))))
const firstMisses = () => { const seen = new Set(); return misses().filter(m => !seen.has(m.id) && seen.add(m.id)) }

// How the rounds of each day went, in order, class by class.
const dayRounds = () => cached('dayRounds ' + today(), () => {
  const inClass = new Set(S.session.map(s => s.id)), loose = r => !r.round || !inClass.has(r.sessionId)
  const by = group(S.session.filter(past), s => s.date), rolls = group(S.roll.filter(r => past(r) && loose(r)).sort(byDateAsc), r => r.date)
  return uniq([...Object.keys(by), ...Object.keys(rolls)]).sort().map(date => ({ date, results: [...(by[date] || []).flatMap(roundResults), ...(rolls[date] || []).map(r => r.result)].filter(Boolean) }))
})
const gotUp = () => dayRounds().filter(d => d.results.some((r, i) => r === 'worked' && d.results[i - 1] === 'broke')).map(d => d.date)
const escapes = () => sparred().filter(past).flatMap(r => landedIds(r).filter(id => techById(id)?.type === 'Escape').map(() => r.date)).sort()
const written = () => S.roll.filter(r => past(r) && r.result === 'broke' && ((r.reasons || []).length || r.tryNext)).map(r => r.date).sort()
const returns = () => { const all = uniq(everything().map(x => x.date)); return all.filter((d, i) => i && shift(all[i - 1], AWAY) < d) }
const rankValue = p => Math.max(0, BELTS.indexOf(p.belt)) * (PAY.belt + 4 * PAY.stripe) + Math.min(4, +p.stripes || 0) * PAY.stripe
const ranks = () => { let best = 0; return S.profile.promotions.filter(past).sort(byDateAsc).map(p => { const gain = Math.max(0, rankValue(p) - best); best += gain; return { date: p.date, gain } }).filter(p => p.gain) }

// Everything that ever added to it: [{ date, from, n }], oldest first.
const gains = () => cached('gains ' + today(), () => {
  const out = [], add = (from, n) => date => out.push({ date, from, n })
  powerWeeks().forEach(w => { w.counted.forEach(add('train', PAY.day)); if (w.rested) add('rest', PAY.rest)(w.to) })
  firstTimes().filter(past).forEach(p => add('learn', PAY.move)(p.date))
  firstMisses().forEach(m => add('learn', PAY.first)(m.date))
  Object.values(landings()).forEach(dates => { add('learn', PAY.live)(dates[0]); Object.entries(PAY.tiers).forEach(([n, pay]) => { if (dates[n - 1]) add('learn', pay)(dates[n - 1]) }) })
  gotUp().forEach(add('spirit', PAY.up))
  uniq(escapes()).forEach(add('spirit', PAY.escape))
  uniq(written()).forEach(add('spirit', PAY.note))
  returns().forEach(add('spirit', PAY.back))
  comps().forEach(t => add('big', PAY.comp + PAY.match * ((t.matches || []).length || (+t.wins || 0) + (+t.losses || 0)))(t.date))
  doneRaces().forEach(r => add('big', isLong(r) ? PAY.long : PAY.race)(r.date))
  ranks().forEach(p => add('big', p.gain)(p.date))
  return out.sort((a, b) => a.date.localeCompare(b.date))
})

export const powerOn = day => gains().filter(g => g.date === day).reduce((t, g) => t + g.n, 0)

export const power = () => cached('power ' + today(), () => {
  const by = Object.fromEntries(Object.keys(SOURCES).map(k => [k, 0])), reached = [gains()[0]?.date || '']
  let total = 0
  gains().forEach(g => { by[g.from] += g.n; total += g.n; while (FORMS[reached.length]?.at <= total) reached.push(g.date) })
  const form = FORMS[reached.length - 1], next = FORMS[reached.length]
  return { total, by, form, next, reached, left: next ? next.at - total : 0, into: next ? (total - form.at) / (next.at - form.at) : 1 }
})

// ---------- Achievements ----------

// Each belongs to an arc and counts up to `goal`. `log` is what counts, as dates, or [date, amount] where one entry
// can be worth more than one. `one` and `many` say what's counted.
export const ARCS = { training: 'Training arc', rest: 'Healing arc', technique: 'Technique arc', spirit: 'Comeback arc', arena: 'Tournament arc', study: 'Spellbook arc', iron: 'Iron arc' }
export const ARC_THEME = { rest: 'regen', study: 'hex', iron: 'titan' } // these wear a theme's colors and come first in it
const days = is => () => uniq(everything().filter(is).map(x => x.date))
const isClass = x => x.kind === 'session'
const every = (list, f) => list.filter(f).map(x => x.date)
const longest = lists => Object.values(lists).sort((a, b) => b.length - a.length)[0] || []
const type = (id, ...types) => types.includes(techById(id)?.type)

// Weeks at 50 to 85% of the three before them: a lighter week after steady ones.
function lighterWeeks() {
  const by = {}
  everything().forEach(x => { const w = weekOf(x.date); by[w] = (by[w] || 0) + loadOf(x) })
  return Object.keys(by).sort().filter(w => {
    const before = [1, 2, 3].map(i => by[shift(w, -7 * i)] || 0), usual = before.reduce((a, b) => a + b, 0) / 3, k = by[w] / usual
    return shift(w, 6) < today() && before.every(Boolean) && k >= .5 && k <= .85
  }).map(w => shift(w, 6))
}
function allThree() {
  return Object.values(group(everything(), x => weekOf(x.date))).flatMap(list => { const last = [isClass, isRun, isLift].map(is => list.find(is)?.date); return last.every(Boolean) ? [last.sort().at(-1)] : [] })
}
// A move that landed after at least three misses.
const atLast = () => Object.entries(landings()).flatMap(([id, dates]) => { const missed = misses().filter(m => m.id === id).map(m => m.date), hit = dates.find(d => missed.filter(m => m < d).length >= 3); return hit ? [hit] : [] })
// Landing on someone the move they caught you with.
const paidBack = () => opponents().flatMap(o => { const by = new Set(), out = []; o.entries.filter(past).forEach(x => { const moves = rollMoves(x); if (moves.some(m => m.outcome === 'landed' && by.has(m.techId))) out.push(x.date); moves.filter(m => m.outcome === 'caughtBy').forEach(m => by.add(m.techId)) }); return out })
const restedBefore = () => [...doneRaces(), ...S.profile.tournaments.filter(t => t.date && t.date < today())].filter(e => trainedDays()[0] < e.date && !trainedDays().includes(shift(e.date, -1))).map(e => e.date)
const bothInAYear = () => comps().flatMap(t => { const r = doneRaces().filter(r => r.date.slice(0, 4) === t.date.slice(0, 4)).map(r => r.date).sort()[0]; return r ? [r > t.date ? r : t.date] : [] })
const beaten = () => LADDER.flatMap(p => { const won = (S.settings.simLog || []).find(r => r.who === p.id && r.result === 'win'); return won ? [won.date] : (S.settings.simBeaten || []).includes(p.id) ? [''] : [] })
// Resting and coming back. Being hurt earns nothing: a healed injury only opens the same easy week that a holiday
// does, once, and it doesn't matter how long it took.
const gentleDays = () => uniq(everything().filter(x => GENTLE.includes(x.type)).map(x => x.date)).filter(d => !trainedDays().includes(d))
const twoOff = () => trainedDays().filter((d, i, all) => i && shift(all[i - 1], 2) < d).map(d => shift(d, -1))
const easedBack = () => [...returns(), ...S.injury.map(i => i.endDate).filter(Boolean)].map(d => [d, shift(d, 6)]).filter(([from, to]) => to < today() && trainedDays().filter(d => d >= from && d <= to).length <= 3).map(([, to]) => to)
// Studying off the mat: notes from a video, a quiz, a situation thought through or a lesson from your instructor.
const quizzes = () => S.settings.quizLog || []
const doneLessons = () => S.lesson.filter(l => l.done && l.done <= today())
const studied = () => uniq([...S.study, ...quizzes(), ...scenarioLog()].filter(past).map(x => x.date).concat(doneLessons().map(l => l.done)))
// A move that landed after you'd studied it.
const castLive = () => {
  const from = {}, add = (id, date) => { if (id && !(from[id] <= date)) from[id] = date }
  S.study.filter(past).forEach(v => (v.notes || []).forEach(n => add(n.techId, v.date)))
  doneLessons().forEach(l => l.parts.forEach(p => [p, ...p.cues].forEach(x => (x.moves || []).forEach(id => add(id, l.done)))))
  return Object.entries(from).flatMap(([id, date]) => landings()[id]?.find(d => d > date) || [])
}
// Lifting pays for turning up, variety, easy days and rest. How much was on the bar never counts.
const lifted = () => everything().filter(isLift)
const firstLifts = () => { const seen = new Set(); return lifted().flatMap(a => (a.exercises || []).filter(x => !seen.has(x.name.toLowerCase()) && seen.add(x.name.toLowerCase())).map(() => a.date)) }
const byLift = () => group(lifted().flatMap(a => uniq((a.exercises || []).map(x => x.name.toLowerCase())).map(name => ({ name, date: a.date }))), x => x.name)
const restAfter = () => uniq(lifted().map(a => a.date)).map(d => shift(d, 1)).filter(d => d < today() && !trainedDays().includes(d))
const pastGauge = () => { let t = 0; const g = gains().find(g => (t += g.n) > 9000); return g ? [g.date] : [] }

export const FEATS = {
  first: ['training', 'Day One', 1, 'class', 'Log your first class.', days(isClass)],
  hundred: ['training', 'Hundred Days', 100, 'class day', 'A hundred days on the mat.', days(isClass)],
  road: ['training', 'Road Work', 50, 'run day', 'Fifty days you ran, whatever the distance.', days(isRun)],
  far: ['training', 'Across the Map', 500, 'mile', 'Five hundred miles on foot, all runs added up.', () => everything().filter(isRun).map(r => [r.date, distIn(r, 'mi')])],
  rounds: ['training', 'Three Hundred Rounds', 300, 'round', 'Every round of every class counts.', () => S.session.filter(past).sort(byDateAsc).map(s => [s.date, Math.max(+s.rounds || 0, roundResults(s).length)])],
  three: ['training', 'Triple Threat', 10, 'week', 'Ten weeks with a class, a run and a lift in each.', allThree],
  gauge: ['training', 'Broke the Gauge', 1, 'time', 'Take your power level past 9,000.', pastGauge],

  recharge: ['rest', 'Recharged', 10, 'week', 'Ten weeks you trained in and still took a real day off.', () => powerWeeks().filter(w => w.rested).map(w => w.to)],
  calm: ['rest', 'Calm Before the Bell', 1, 'time', 'Take the day before a race or a competition off.', restedBefore],
  tide: ['rest', 'Low Tide', 3, 'lighter week', 'Three lighter weeks after steady ones. That’s when the work sinks in.', lighterWeeks],
  back: ['rest', 'The Return', 1, 'time', 'Come back after two weeks or more away.', returns],
  ease: ['rest', 'Ease Back In', 1, 'week', 'Three training days or fewer in your first week back, after time away or once something has healed.', easedBack],
  gentle: ['rest', 'Soft Day', 10, 'gentle day', 'Ten days with only yoga, mobility or recovery on them.', gentleDays],
  down: ['rest', 'Two Days Down', 5, 'time', 'Take two days off in a row, five times.', twoOff],
  regrown: ['rest', 'Fully Regrown', 40, 'week', 'Forty weeks you trained in and still took a real day off.', () => powerWeeks().filter(w => w.rested).map(w => w.to)],

  pages: ['technique', 'Ten Pages', 10, 'move', 'Drill or land ten different moves.', () => every(firstTimes(), past)],
  library: ['technique', 'Fifty Pages', 50, 'move', 'Drill or land fifty different moves.', () => every(firstTimes(), past)],
  sides: ['technique', 'All Six Sides', 6, 'side', 'Drill or land a move from every side of your game map.', () => GAME_AXES.flatMap(([, types]) => practice().find(p => past(p) && type(p.id, ...types))?.date || [])],
  combo: ['technique', 'Three-Hit Combo', 1, 'time', 'Land three moves in one round.', () => every(sparred(), r => past(r) && landedIds(r).length > 2)],
  signature: ['technique', 'Signature Move', 10, 'landing', 'Land the same move ten times live.', () => longest(landings())],
  secret: ['technique', 'Second Nature', 25, 'landing', 'Land the same move twenty-five times live.', () => longest(landings())],
  finish: ['technique', 'Finisher', 10, 'submission', 'Ten submissions in live rounds or matches.', () => Object.entries(landings()).filter(([id]) => type(id, 'Submission')).flatMap(([, dates]) => dates)],

  miss: ['spirit', 'Swing Anyway', 20, 'try', 'Try a move live and miss, twenty times. That’s how they get good.', () => misses().map(m => m.date)],
  last: ['spirit', 'Then It Landed', 1, 'time', 'Land a move that had missed three times or more.', atLast],
  eight: ['spirit', 'Up at the Count of Eight', 8, 'time', 'Win a round right after one that went wrong, on eight days.', gotUp],
  slip: ['spirit', 'Slipped Free', 10, 'escape', 'Ten escapes landed live.', escapes],
  tape: ['spirit', 'Watched the Tape', 20, 'round', 'Say why it went wrong, for twenty rough rounds.', written],
  payback: ['spirit', 'Paid in Full', 1, 'time', 'Land on a partner the move they once caught you with.', paidBack],

  walkout: ['arena', 'Walkout', 1, 'competition', 'Step on the mat at a competition. The result doesn’t matter here.', () => every(comps(), Boolean)],
  gun: ['arena', 'Starting Line', 1, 'race', 'Finish a race.', () => every(doneRaces(), Boolean)],
  both: ['arena', 'Two Arenas', 1, 'time', 'A competition and a race in the same year.', bothInAYear],
  exam: ['arena', 'Passed the Exam', 1, 'promotion', 'A new stripe or belt.', () => ranks().map(p => p.date)],
  underdog: ['arena', 'Underdog', 1, 'time', 'A round against a higher belt that goes your way.', () => every(sparred(), r => past(r) && r.result === 'worked' && r.level !== 'Unknown' && BELTS.indexOf(r.level) > BELTS.indexOf(currentRank(r.date).belt))],
  rival: ['arena', 'Rivals', 10, 'round', 'Ten rounds with the same partner.', () => longest(Object.fromEntries(opponents().map(o => [o.key, every(o.entries, past)])))],
  bracket: ['arena', 'Cleared the Bracket', 6, 'win', 'Beat all six partners on the Live roll ladder.', beaten],

  candle: ['study', 'By Candlelight', 1, 'study day', 'Study off the mat: a video note, a quiz, a situation or one of your instructor’s lessons.', studied],
  nights: ['study', 'Night Library', 25, 'study day', 'Twenty-five days with some study in them. Five minutes counts.', studied],
  marginalia: ['study', 'Notes in the Margin', 20, 'note', 'Twenty notes from videos you watched.', () => S.study.filter(past).map(v => [v.date, (v.notes || []).length])],
  apprentice: ['study', 'Apprentice', 10, 'lesson', 'Go through ten of your instructor’s lessons.', () => doneLessons().map(l => l.done)],
  sight: ['study', 'Clear Sight', 1, 'quiz', 'Get every question right in a quiz.', () => every(quizzes(), q => past(q) && q.total && q.score === q.total)],
  foresight: ['study', 'Foresight', 30, 'situation', 'Think through thirty situations before they happen again.', () => every(scenarioLog(), past)],
  cast: ['study', 'Off the Page', 3, 'move', 'Land three moves live after you studied them.', castLive],

  chalk: ['iron', 'Chalk Up', 1, 'lifting day', 'Log your first lift.', days(isLift)],
  heavy: ['iron', 'Weights On', 25, 'lifting day', 'Twenty-five days in the weight room.', days(isLift)],
  set: ['iron', 'Let It Set', 10, 'rest day', 'Take the day after lifting off, ten times. Rest is when the work turns into strength.', restAfter],
  reps: ['iron', 'A Thousand Turns', 1000, 'rep', 'A thousand reps, at any weight.', () => lifted().map(a => [a.date, (a.exercises || []).reduce((n, x) => n + (+x.sets || 0) * (+x.reps || 0), 0)])],
  rack: ['iron', 'The Whole Rack', 10, 'exercise', 'Ten different exercises.', firstLifts],
  friend: ['iron', 'Old Friend', 10, 'day', 'The same exercise on ten days, heavier or not.', () => longest(Object.fromEntries(Object.entries(byLift()).map(([k, list]) => [k, list.map(x => x.date)])))],
  light: ['iron', 'Light Hands', 5, 'easy day', 'Five lifting days you called easy. Not every one has to be heavy.', days(x => isLift(x) && x.intensity === 'Easy')],
}

export const feats = () => cached('feats ' + today(), () => Object.entries(FEATS).map(([id, [arc, name, goal, one, how, log]]) => {
  let n = 0, date = null
  log().map(x => Array.isArray(x) ? x : [x, 1]).sort((a, b) => a[0].localeCompare(b[0])).forEach(([d, by]) => { n += by; if (date == null && n >= goal) date = d })
  return { id, arc, name, goal, one, how, n: Math.floor(n), got: date != null, date }
}))
export const won = () => feats().filter(f => f.got)
