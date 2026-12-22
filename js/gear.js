// What your fighter has earned: the patches on the gi and everything in the room. It's worked out from your
// log each time, so nothing is bought, random or saved, and nothing is ever taken back. A week off, an injury
// or a lighter week leaves it all where it is. Days count once, so training more in a day earns nothing extra.
//
// Each piece is a list of dates that count, and the steps where it grows: classes [1, 10, 25…] adds something
// to the room on your 1st, 10th and 25th class day.
import { S, cached } from './store.js'
import { daysAgo, isoDate, today, weekStart, parseD } from './util.js'
import { isLift, isRun } from './load.js'
import { landedIds, sparred, techById } from './model.js'
import { GAME_AXES } from './analysis.js'

const days = list => [...new Set(list.map(x => x.date))]

// The day each week reached your target. A total, not a streak: a week off never resets it.
function fullWeeks() {
  const seen = {}, target = S.settings.weeklyTarget || 3, out = []
  ;[...S.session].sort((a, b) => a.date.localeCompare(b.date)).forEach(s => {
    const w = isoDate(weekStart(parseD(s.date)))
    seen[w] = (seen[w] || 0) + 1
    if (seen[w] === target) out.push(s.date)
  })
  return out
}

// Every move you drilled or landed, once a day each: [{ id, date }].
export const practice = () => cached('practice', () => {
  const seen = new Set(), out = []
  const add = (id, date) => { const key = id + date; if (id && date && !seen.has(key)) { seen.add(key); out.push({ id, date }) } }
  S.session.forEach(s => (s.drilled || []).forEach(id => add(id, s.date)))
  sparred().forEach(r => landedIds(r).forEach(id => add(id, r.date)))
  return out.sort((a, b) => a.date.localeCompare(b.date))
})
export const firstTimes = () => cached('firstTimes', () => { const seen = new Set(); return practice().filter(p => !seen.has(p.id) && seen.add(p.id)) })

const ROOM = ['the mat', 'a lamp', 'a plant', 'a round timer', 'a neon sign', 'a heavy bag', 'a window with a view']
const BOOKS = [1, 3, 6, 10, 15, 20, 30, 40, 55, 70, 90, 110]
const lower = s => s.charAt(0).toLowerCase() + s.slice(1)
const nth = (word, plus) => i => i ? `${word} ${plus[i]}` : word
const thing = (name, upgrades) => i => [name, ...upgrades][i]

// thing(i) names step i. `one` and `many` say what counts toward it, and `how` explains it in a sentence.
export const GEAR = {
  room: { name: 'The room', steps: [1, 10, 25, 50, 100, 200, 350], thing: i => ROOM[i], one: 'class day', many: 'class days', how: 'Every class day furnishes your room.', dates: () => days(S.session) },
  weeks: { name: 'Pennants', steps: [1, 2, 4, 6, 8, 12, 16, 20, 26, 32, 40, 52], thing: i => i ? `pennant ${i + 1}` : 'your first pennant', one: 'full week', many: 'full weeks', how: 'A week counts when you reach your target. More than that adds nothing, and a week off never resets it.', dates: fullWeeks },
  books: { name: 'Bookshelf', steps: BOOKS, thing: i => { const move = firstTimes()[BOOKS[i] - 1]; return move ? `a book on the ${lower(techById(move.id)?.name || 'move')}` : i ? 'another book' : 'your first book' }, one: 'new move', many: 'new moves', how: 'The first time you drill or land a move, it counts as new.', dates: () => firstTimes().map(p => p.date) },
  ...Object.fromEntries(GAME_AXES.map(([axis, types], i) => ['patch' + i, {
    name: axis + ' patch', axis, steps: [1, 5, 15, 40], thing: nth(`the ${axis.toLowerCase()} patch`, ['', 'with a white center', 'one size up', 'with a gold edge']),
    one: 'time', many: 'times', how: `Each ${axis === 'Guard' ? 'sweep or guard retention' : axis === 'Passing' ? 'pass' : axis.toLowerCase().replace(/s$/, '')} move you drill or land counts once a day.`,
    dates: () => practice().filter(p => types.includes(techById(p.id)?.type)).map(p => p.date),
  }])),
  shoes: { name: 'Running shoes', steps: [1, 10, 40, 100], thing: thing('running shoes', ['striped running shoes', 'two-color running shoes', 'golden running shoes']), one: 'run day', many: 'run days', how: 'Days you ran, whatever the distance or pace.', dates: () => days(S.activity.filter(isRun)) },
  bell: { name: 'Kettlebell', steps: [1, 10, 40, 100], thing: thing('a kettlebell', ['a bigger kettlebell', 'the heavy kettlebell', 'a golden kettlebell']), one: 'lifting day', many: 'lifting days', how: 'Days you lifted, whatever the weight.', dates: () => days(S.activity.filter(isLift)) },
  skis: { name: 'Skis', steps: [1, 5, 15, 40], thing: thing('skis', ['striped skis', 'two-color skis', 'golden skis']), one: 'ski day', many: 'ski days', how: 'Days you skied.', dates: () => days(S.activity.filter(a => a.type === 'Skiing')) },
  medals: { name: 'Competitions', thing: i => comps()[i].name || 'a competition', one: 'competition', many: 'competitions', how: 'Every tournament you enter gets a place on the wall, medal or not.', dates: () => comps().map(t => t.date) },
  bibs: { name: 'Race bibs', thing: i => done(S.settings.races)[i].name || `your ${done(S.settings.races)[i].distance.toLowerCase()} bib`, one: 'race', many: 'races', how: 'Every race you finish pins its bib to the wall. Races you’ve added show up here once their day has passed.', dates: () => done(S.settings.races).map(r => r.date) },
}
const done = (list, before = today()) => (list || []).filter(x => x.date && x.date < before).sort((a, b) => a.date.localeCompare(b.date))
export const comps = () => done(S.profile.tournaments, '9999').filter(t => t.date <= today())
export const bibs = () => done(S.settings.races)

// Every piece as it stands: how many days count, how many steps it has grown, and what the next one takes.
export const gear = () => cached('gear ' + today(), () => Object.fromEntries(Object.entries(GEAR).map(([k, g]) => {
  const dates = g.dates().filter(d => d && d <= today()).sort(), steps = g.steps || dates.map((_, i) => i + 1)
  const got = steps.filter(n => n <= dates.length).length, next = steps[got] || 0
  return [k, { ...g, k, steps, dates, n: dates.length, got, next, left: next && next - dates.length, from: steps[got - 1] || 0 }]
})))

// Every step you've earned, newest first: [{ k, i, date, thing }].
export const earned = () => cached('earned ' + today(), () => Object.values(gear())
  .flatMap(g => g.steps.slice(0, g.got).map((n, i) => ({ k: g.k, i, date: g.dates[n - 1], thing: g.thing(i) })))
  .sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i))

// What grows next, soonest first at the pace of your last 8 weeks. A new log starts with the first three.
export const closest = () => cached('closest ' + today(), () => {
  const all = Object.values(gear()).filter(g => g.next), since = daysAgo(55)
  const soon = all.map(g => ({ g, wait: g.left / g.dates.filter(d => d >= since).length })).filter(x => x.wait < Infinity).sort((a, b) => a.wait - b.wait).map(x => x.g)
  return [...new Set([...soon, ...all.filter(g => ['room', 'weeks', 'books'].includes(g.k))])].slice(0, 3)
})
