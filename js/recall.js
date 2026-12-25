// Bringing back your last class before the next one: you tap through what you remember first, and only then see what
// you logged. A walk is the taps in order: where it started, then for each move its kind, the move and where it
// landed. So going back is taking the last tap off. Nothing here counts as tried or landed. The walks are only kept
// on the class, as what you drilled, when you say so.
import { S } from './store.js'
import { daysAgo, isoDate, today, uniq } from './util.js'
import { FLOW } from './flow.js'
import { landing } from './sim.js'
import { techById } from './model.js'
import { legal } from './rules.js'
import { MAIN, PHASES, at, isPlace } from './gameplan.js'
import { choicesAt, knownAt } from './baseline.js'
import { partsAt } from './classnotes.js'
import { verdict } from './fits.js'

const NOT_TAUGHT = ['Open mat', 'Competition']
export const taught = s => !NOT_TAUGHT.includes(s.type)
const wroteToday = s => isoDate(new Date(s.updatedAt || 0)) === today()

// The class to bring back: your last one, from the week before today. Not once you've trained today or answered for it,
// and not on the day you wrote about it.
export function lastClass() {
  const last = S.session.filter(s => s.date <= today()).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).at(-1)
  return last && last.date < today() && last.date >= daysAgo(6) && taught(last) && last.id !== S.settings.recalled && !wroteToday(last) ? last : null
}

// The taps read back: where you are now, the moves so far, and what's still open in the one you're on.
export function readWalk([start, ...taps]) {
  const steps = []
  let k = start
  for (let i = 0; i < taps.length; i += 3) {
    const [kind, id, to] = taps.slice(i, i + 3)
    steps.push({ from: k, kind, id, to })
    if (to) k = isPlace(to) ? to : to === 'finish' ? '' : k
  }
  const open = steps.at(-1)
  return { start, k, steps, open: open && !open.to ? open : null }
}
export const movesIn = walks => uniq(walks.flatMap(w => readWalk(w).steps.map(s => s.id)).filter(Boolean))

const PLACES = uniq(PHASES.flatMap(p => p.keys))
export const startsFor = walks => uniq([...walks.map(w => w[0]).filter(Boolean), ...MAIN])
export const otherPlaces = shown => PLACES.filter(k => !shown.includes(k))

// The moves to tap from a position: yours first, then your lessons', then the rest. A class can teach a move that isn't
// legal at your belt yet, so those are here too, last. Nothing suggests one because you saved it.
export const movesAt = (k, nogi = false) =>
  uniq([...knownAt(k), ...partsAt(k).flatMap(p => p.moves).filter(id => verdict(id, k).ok), ...choicesAt(k)]).sort((a, b) => legal(b, nogi) - legal(a, nogi))

// Where a move can leave you: where it usually lands, then the main positions on that side. A move of yours that ends
// on the bottom ends in a guard, and a pass doesn't end in the guard it passed, but for half guard.
const ENDS_ON_TOP = ['Takedown', 'Pass', 'Sweep']
export function landingsFor(id, k) {
  const row = FLOW[id]?.find(r => r.from === k), type = techById(id)?.type, there = landing(id, at(k))
  const known = row?.lands || (!row && there ? [there.pos + '|' + there.role] : [])
  if (type === 'Submission') return ['finish', ...known, 'stay']
  const role = known[0] ? at(known[0]).role : ENDS_ON_TOP.includes(type) ? 'Top' : at(k).role
  const guard = p => p.includes('guard'), fits = p => role === 'Bottom' ? guard(p) : type !== 'Pass' || !guard(p) || p.startsWith('Half')
  const near = MAIN.filter(p => p !== k && at(p).role === (role === 'Neutral' ? 'Top' : role) && fits(p))
  const stays = row ? row.stays : !known.length && !ENDS_ON_TOP.includes(type)
  return uniq(stays ? ['stay', ...known, ...near] : [...known, ...near, 'stay'])
}

// What you logged for the class, next to what you brought back.
export const loggedIn = s => uniq([...(s.drilled || []), ...(s.reps || []).map(r => r.techId)]).filter(techById)
export function compare(s, walks) {
  const logged = loggedIn(s), mine = movesIn(walks)
  return { logged, mine, got: logged.filter(id => mine.includes(id)), fresh: mine.filter(id => !logged.includes(id)) }
}

// The class with your walks added. What was there stays.
export const withWalks = (s, walks) => ({
  ...s,
  drilled: uniq([...(s.drilled || []), ...movesIn(walks)]),
  focus: uniq([...(s.focus || []), ...walks.filter(w => movesIn([w]).length).map(w => at(w[0]).pos)]),
  walks: [...(s.walks || []), ...walks.filter(w => movesIn([w]).length)],
})
