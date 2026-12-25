// The one thing Home says to bring to your next class, how it went, and what your answer changes.
// Only two things are saved: what Home showed and since when, in settings.shown, and on each class what you had brought
// to it with your answer, in session.brought: { text, techId, seqId, goalId, k, cause, caught, went }.
import { S, cached, keepMany } from './store.js'
import { addDays, byDateDesc, daysAgo, parseD, times, today, trunc } from './util.js'
import { RATINGS } from './focus.js'
import { nextPlan, todaysFocus } from './loop.js'

export const WENT = { worked: 'It worked', partly: 'Partly', not: 'Not this time', untried: 'Didn’t get to try it' }
// An objective of your focus is answered by how much resistance you did it against, which rates it with the same tap.
export const RATED = { not: 1, partly: 2, worked: 3 }
export const wentOptions = b => b.goalId ? { ...Object.fromEntries(Object.entries(RATED).map(([went, n]) => [went, RATINGS[n]])), untried: WENT.untried } : WENT

// ---------- What Home says ----------

// What you planned, else the first idea from your log, with what your last answer did to it.
export const bring = () => cached('bring', () => {
  const plan = nextPlan(), idea = plan ? { ...plan, why: 'You planned this one' } : todaysFocus()[0]
  return idea && { ...idea, why: because(idea) }
})

// Some have a name in quotes in them already.
export const quote = (b, n = 200) => `“${trunc(b.text, n).replace(/“/g, '‘').replace(/”/g, '’')}”`
function because(idea) {
  const last = answered()[0]?.brought
  if (!last) return idea.why
  if (last.text === idea.text) return again(last)
  const done = last.goalId && last.went === 'worked' ? `You did ${quote(last, 60)} against a resisting partner, so this is next.`
    : idea.blade && last.seqId && ['worked', 'partly'].includes(last.went) ? `${quote(last, 60)} had its turn, so this is next.`
    : { worked: `${quote(last, 60)} worked twice in a row, so this is next.`, not: `${quote(last, 60)} didn’t come off ${MISSES} times in a row, so give it a rest and try this.` }[resting(last.text)]
  return done ? `${done} ${idea.why}` : idea.why
}

// The same thing again: why it's still here.
function again({ text, went }) {
  const n = inARow(text).n
  return { untried: 'You didn’t get to it last time, so it’s still here.', partly: 'It partly worked last time, so stay on it.',
    worked: n < WORKED ? 'It worked last time. Do it once more to make it stick.' : `It has worked ${times(n)} in a row. Keep using it.`,
    not: n < 2 ? 'It didn’t come off last time. One class is early, so try it again.' : `It hasn’t come off ${times(n)} in a row. Drill it slowly first, or ask your coach what’s missing.` }[went]
}

// ---------- What you brought, and how it went ----------

// Called when a screen shows it. The date only moves when the suggestion changes, and saving it never makes your
// settings look newer than a backup's.
let noted
export function noteShown() {
  const idea = bring(), log = S.settings.shown || []
  if (!idea || idea.text === noted) return
  noted = idea.text
  if (idea.text !== log.at(-1)?.text) keepMany([{ ...S.settings, shown: [...log, { at: Date.now(), ...card(idea) }].slice(-30) }]).catch(() => {})
}
const card = ({ text, techId = '', seqId = '', goalId = '', k = '', cause = '', caught = '' }) => ({ text, techId, seqId, goalId, k, cause, caught })

// What Home said before a class: today that's before it started, going by how long it was, and any other day what
// it said last.
export function broughtTo(date, minutes = 0) {
  const start = date === today() ? Date.now() - minutes * 6e4 : +parseD(addDays(date, 1)), b = (S.settings.shown || []).filter(x => x.at < start).at(-1)
  return b ? { ...card(b), went: '' } : null
}

// Your answers from the last four weeks, newest first. One you didn't get to try says nothing for or against it.
const answered = () => cached('answered', () => S.session.filter(s => s.brought?.went && s.date >= daysAgo(27)).sort(byDateDesc))
function inARow(text) {
  const tries = answered().filter(s => s.brought.text === text && s.brought.went !== 'untried'), went = tries[0]?.brought.went, n = tries.findIndex(s => s.brought.went !== went)
  return { went, n: n < 0 ? tries.length : n, date: tries[0]?.date }
}

// Twice in a row it worked, or three times it didn't: for two weeks it lets something else go first. One class never does that.
const WORKED = 2, MISSES = 3
export function resting(text) {
  const { went, n, date } = inARow(text)
  return date >= daysAgo(13) && (went === 'worked' && n >= WORKED || went === 'not' && n >= MISSES) ? went : ''
}
