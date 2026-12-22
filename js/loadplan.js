// How much to train this week: a range for your total load, worked out from your own last weeks.
// Load is minutes × effort (load.js), added up over everything you log. Your usual week is the average of
// your best three of the last four, so one light or sick week doesn't drag it down.
//   Most weeks    90–110% of usual: enough to improve, and no more than about 10% growth.
//   Every fourth  60–85%: after three steady weeks, a lighter one to absorb the work.
//   Coming back   70–100%, after a week well under usual.
//   Injured       60–90%, while a moderate or severe injury is active.
//   Race build    races.js picks the lighter weeks, then 60–85% to taper, 40–80% in race week with the race
//                 itself counted, and 50–80% the week after a half or a marathon.
// Past 130% is a jump worth resting for. These are coaching rules of thumb, not a prediction.
import { S, cached } from './store.js'
import { isoDate, parseD, sum, today, weekStart } from './util.js'
import { activeInjuries } from './body.js'
import { LOAD_TYPES, loadBetween, loadOf } from './load.js'
import { justRaced, raceWeek } from './races.js'

const RANGE = { build: [.9, 1.1], light: [.6, .85], back: [.7, 1], hurt: [.6, .9], taper: [.6, .85], race: [.4, .8], after: [.5, .8] }
const LIMIT = 1.3
const shift = (date, n) => { const d = parseD(date); d.setDate(d.getDate() + n); return isoDate(d) }
const median = list => [...list].sort((a, b) => a - b)[list.length >> 1] || 0

// The plan for the week `day` is in, counting what's logged up to and including `through`.
export const loadPlan = (day = today(), through = day) => cached(`loadPlan ${day} ${through}`, () => {
  const from = isoDate(weekStart(parseD(day))), week = i => loadBetween(shift(from, -7 * i), shift(from, 6 - 7 * i))
  const now = loadBetween(from, through), last = [1, 2, 3, 4].map(week), weeks = last.filter(w => w.all).length
  if (weeks < 3) return { known: false, from, weeks, now: now.all }

  // The usual week as it stood i weeks ago, and how many steady weeks have gone by since the last lighter one.
  const usualAt = i => { const best = [1, 2, 3, 4].map(n => week(i + n).all).filter(Boolean).sort((a, b) => b - a).slice(0, 3); return sum(best, x => x) / (best.length || 1) }
  const usual = usualAt(0)
  let steady = 0; while (steady < 52 && week(steady + 1).all && week(steady + 1).all > usualAt(steady + 1) * .85) steady++
  // Close to a race, its own weeks decide which one is lighter.
  const phase = raceWeek(day)?.phase, lighter = phase ? phase === 'light' : steady >= 3 && steady % 4 === 3 && S.settings.lightSkip !== from
  const mode = day === today() && activeInjuries().some(i => i.severity >= 2) ? 'hurt' : justRaced(from) ? 'after' : ['taper', 'race'].includes(phase) ? phase
    : last[0].all < usual * .6 ? 'back' : lighter ? 'light' : 'build'
  const [low, high] = RANGE[mode].map(x => x * usual), limit = usual * LIMIT
  // One kind of training can jump while the total looks fine. That's the one that hurts first.
  const types = LOAD_TYPES.map((name, t) => {
    const mine = sum(last, w => w.load[t]) / 4, done = now.load[t]
    return { name, t, usual: mine, now: done, jump: mine ? done > mine * LIMIT && done - mine > usual * .1 : done > usual * .25 }
  })
  const typical = median([...S.session, ...S.activity].filter(x => x.date >= shift(from, -28) && x.date <= through).map(loadOf).filter(Boolean))
  return { known: true, from, mode, usual, low, high, limit, now: now.all, types, left: typical ? Math.max(0, Math.floor((high - now.all) / typical)) : 0,
    state: now.all > limit ? 'over' : now.all > high ? 'high' : now.all >= low ? 'in' : 'under' }
})
