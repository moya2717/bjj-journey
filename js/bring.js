// The one thing you're working on: what leads, how it went at class, and what your answer changes. Home says to bring it
// to your next class, and the other screens follow it: Rolls has the counts behind it, Study next how to learn it, My
// game what could come next, and the week in review is where you keep it or change it.
// Saved: what you picked, in settings.focus.picks, newest first; what Home showed and since when, in settings.shown;
// and on each class what you brought to it with your answer, in session.brought: { text, techId, seqId, goalId, k, cause,
// caught, went }.
import { S, cached, keepMany } from './store.js'
import { addDays, byDateDesc, daysAgo, parseD, times, today, trunc } from './util.js'
import { spotOf } from './classnotes.js'
import { RATINGS, focusBlock, ratingsOf } from './focus.js'
import { goalIdeas, logIdeas } from './ideas.js'
import { seqById } from './model.js'
import { legal } from './rules.js'
import { nextBlade, samurai, startOf } from './samurai.js'
import { startsOf } from './sim.js'

const card = ({ text, techId = '', seqId = '', goalId = '', k = '', cause = '', caught = '' }) => ({ text, techId, seqId, goalId, k, cause, caught })
// The position something is about, when it has one.
const spot = x => x.k || spotOf(x.at || seqById(x.seqId)) || startsOf(x.techId)[0] || ''

// ---------- What you pick ----------

// The newest pick leads, and earlier ones wait behind it until it's done.
export const picks = () => S.settings.focus?.picks || []
const keepPicks = list => ({ focus: { ...S.settings.focus, picks: list.slice(0, 5) } })
export const workOn = idea => keepPicks([{ ...card({ ...idea, k: spot(idea) }), at: Date.now() }, ...picks().filter(p => p.text !== idea.text)])
export const letGo = text => keepPicks(picks().filter(p => p.text !== text))

// A pick is done once it worked twice in a row since you picked it, or didn't three times.
const finished = p => p.goalId && ratingsOf(p.k, p.goalId).at(-1)?.[1] === 3 || !!ended(inARow(p.text, p.at))

// ---------- What leads ----------

// What you picked comes first. Close to a competition your A-game goes before the position you're staying with, which
// waits for the day after; something you pick during those weeks still leads. Then the objectives of your position,
// earlier picks, and what your log says. What you've got for now, or keep missing, lets the others go first.
export const ideas = () => cached('ideas', () => {
  const blade = nextBlade(), b = focusBlock(), since = Math.max(blade ? +parseD(startOf(samurai().t)) : 0, b ? b.at || +parseD(b.from) : 0), seen = new Set()
  const mine = picks().filter(p => legal(p.techId) && !finished(p)).map(p => ({ ...p, picked: true, why: 'You picked this one' }))
  const rest = [...goalIdeas(), ...mine.filter(p => p.at < since), ...logIdeas()]
  return [...mine.filter(p => p.at >= since), ...(blade ? [blade] : []), ...rest.filter(f => !resting(f.text)), ...rest.filter(f => resting(f.text))]
    .filter(f => !seen.has(f.text.toLowerCase()) && seen.add(f.text.toLowerCase())).map(f => ({ ...f, k: spot(f) }))
})

// The one thing, with what your last answer did to it.
export const bring = () => cached('bring', () => { const [idea] = ideas(); return idea && { ...idea, why: because(idea) } })

// Some have a name in quotes in them already.
export const quote = (b, n = 200) => `“${trunc(b.text, n).replace(/“/g, '‘').replace(/”/g, '’')}”`
function because(idea) {
  const s = answered()[0], last = s?.date >= daysAgo(27) && s.brought
  if (!last) return idea.why
  if (last.text === idea.text) return again(last)
  const done = last.goalId && last.went === 'worked' ? `You did ${quote(last, 60)} against a resisting partner, so this is next.`
    : idea.blade && last.seqId && ['worked', 'partly'].includes(last.went) ? `${quote(last, 60)} had its turn, so this is next.`
    : { worked: `${quote(last, 60)} worked twice in a row, so this is next.`, not: `${quote(last, 60)} didn’t come off ${MISSES} times in a row, so give it a rest and try this.` }[resting(last.text)]
  return done && !(idea.picked && idea.at > s.updatedAt) ? `${done} ${idea.why}` : idea.why
}

// The same thing again: why it's still here.
function again({ text, went }) {
  const n = inARow(text).n
  return { untried: 'You didn’t get to it last time, so it’s still here.', partly: 'It partly worked last time, so stay on it.',
    worked: n < WORKED ? 'It worked last time. Do it once more to make it stick.' : `It has worked ${times(n)} in a row. Keep using it.`,
    not: n < 2 ? 'It didn’t come off last time. One class is early, so try it again.' : `It hasn’t come off ${times(n)} in a row. Drill it slowly first, or ask your coach what’s missing.` }[went]
}

// ---------- How it went ----------

export const WENT = { worked: 'It worked', partly: 'Partly', not: 'Not this time', untried: 'Didn’t get to try it' }
// An objective of your focus is answered by how much resistance you did it against, which rates it with the same tap.
export const RATED = { not: 1, partly: 2, worked: 3 }
export const wentOptions = b => b.goalId ? { ...Object.fromEntries(Object.entries(RATED).map(([went, n]) => [went, RATINGS[n]])), untried: WENT.untried } : WENT

// Called when a screen shows it. The date only moves when the suggestion changes, and saving it never makes your
// settings look newer than a backup's.
let noted
export function noteShown() {
  const idea = bring(), log = S.settings.shown || []
  if (!idea || idea.text === noted) return
  noted = idea.text
  if (idea.text !== log.at(-1)?.text) keepMany([{ ...S.settings, shown: [...log, { at: Date.now(), ...card(idea) }].slice(-30) }]).catch(() => {})
}

// What Home said before a class: today that's before it started, going by how long it was, and any other day what
// it said last.
export function broughtTo(date, minutes = 0) {
  const start = date === today() ? Date.now() - minutes * 6e4 : +parseD(addDays(date, 1)), b = (S.settings.shown || []).filter(x => x.at < start).at(-1)
  return b ? { ...card(b), went: '' } : null
}

// How often in a row the same answer, newest first: since you picked it, or over the last four weeks. One you didn't
// get to try says nothing for or against it.
const answered = () => cached('answered', () => S.session.filter(s => s.brought?.went).sort(byDateDesc))
function inARow(text, since) {
  const tries = answered().filter(s => s.brought.text === text && s.brought.went !== 'untried' && (since ? s.createdAt > since : s.date >= daysAgo(27))), went = tries[0]?.brought.went, n = tries.findIndex(s => s.brought.went !== went)
  return { went, n: n < 0 ? tries.length : n, date: tries[0]?.date }
}

// Twice in a row it worked, or three times it didn't. An idea from your log then lets something else go first for two
// weeks. One class never does that.
const WORKED = 2, MISSES = 3
const ended = ({ went, n }) => went === 'worked' && n >= WORKED || went === 'not' && n >= MISSES ? went : ''
export const resting = text => { const run = inARow(text); return run.date >= daysAgo(13) ? ended(run) : '' }
