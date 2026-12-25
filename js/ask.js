// The question on Home. Each one is asked only when your log leaves it open, and the first that applies wins:
//   morning   how you slept and your energy, then whether yesterday got logged
//   any time  a class with no effort and nothing written about it, then whether you trained today
//   before    your last class, to bring back. From 4 PM, whether you trained today comes first
//   after     a backup that's due, the weekly review, and loose ends from your rolls and for your coach
// "Not today" puts a question away for the day. Skips are kept for two days, in settings.askSkip: { date: [key] }.
import { S } from './store.js'
import { ENERGY, SLEEP } from './vocab.js'
import { byDateDesc, daysAgo, parseD, today, trunc } from './util.js'
import { latestTags, reviewDue } from './loop.js'
import { thisWeek } from './scenarios.js'
import { lastClass } from './recall.js'

const skips = date => S.settings.askSkip?.[date] || []
export const skipped = (key, date) => Object.fromEntries([daysAgo(1), today()].map(d => [d, [...skips(d), ...(d === date ? [key] : [])]]))

const trained = date => S.session.some(s => s.date === date) || S.activity.some(a => a.date === date)
const bare = s => ![s.rpe, s.worked, s.struggled, s.notes, s.lesson, s.reflectA, s.brought?.went, ...(s.results || [])].some(Boolean) && !S.roll.some(r => r.sessionId === s.id)
const when = date => date === today() ? 'today' : date === daysAgo(1) ? 'yesterday' : `on ${parseD(date).toLocaleDateString(undefined, { weekday: 'long' })}`

const KINDS = [['BJJ class', 'new-session'], ['Run', 'new-run'], ['Lift', 'new-lift'], ['Ski day', 'new-activity', 'Skiing'], ['Something else', 'new-activity']]
const didYouTrain = date => ({ key: 'trained', date, text: `Did you train ${when(date)}?`, skip: date === today() ? 'Not today' : 'No, a day off', answers: KINDS.map(([label, act, type]) => ({ label, act, date, ...(type ? { type } : {}) })) })
const feeling = (key, text, options) => ({ key, text, skip: 'Skip', answers: Object.entries(options).map(([v, label]) => ({ label, act: 'checkin', k: key, v })) })

const logged = () => S.session.length + S.activity.length + S.roll.length + S.round.length + S.seq.length + S.thought.length
// Nothing trained or rolled yet, and then also nobody in it: a restored backup is neither.
export const empty = () => !S.session.length && !S.activity.length && !S.roll.length
export const needsSetup = () => empty() && !S.profile.createdAt && !S.settings.setupLater
const backupDue = () => logged() > 0 && !(S.settings.lastBackup >= daysAgo(7)) && !(S.settings.backupSnooze >= daysAgo(6))
const askBackup = () => ({ key: 'backup', text: S.settings.lastBackup ? 'Time to back up your journal?' : 'Back up your journal? It only lives on this phone.', skip: 'Not this week', answers: [{ label: 'Back up now', act: 'export' }] })

function* questions(hour) {
  const morning = hour >= 4 && hour < 12, tags = latestTags(), checked = tags.from === 'check-in'
  if (morning && !trained(today())) {
    if (!(checked && tags.sleep)) yield feeling('sleep', 'How did you sleep?', SLEEP)
    if (!(checked && tags.energy)) yield feeling('energy', 'How’s your energy?', ENERGY)
  }
  const open = [...S.session].filter(s => s.date >= daysAgo(2) && s.date <= today() && bare(s)).sort(byDateDesc)[0]
  if (open) yield { key: 'class ' + open.id, text: `How was class ${when(open.date)}?`, skip: 'Skip', answers: [{ label: 'Answer a few questions', act: 'ask-session', id: open.id }] }
  if (morning && logged() && !trained(daysAgo(1))) yield didYouTrain(daysAgo(1))
  // One question a day about the same class: how it was matters more than what it covered.
  const last = lastClass(), back = last && !skips(today()).includes('class ' + last.id) && last !== open && { key: 'recall ' + last.id, text: `What did you drill in class ${when(last.date)}?`, skip: 'Skip', answers: [{ label: 'Tap through what you remember', act: 'recall', id: last.id }] }
  if (back && hour < 16) yield back
  if (!trained(today())) yield didYouTrain(today())
  if (back) yield back
  if (backupDue()) yield askBackup()
  if (reviewDue()) yield { key: 'review', text: 'Ready to look back at your week?', skip: 'Not today', answers: [{ label: 'Look back at your week', act: 'tab', view: 'review' }] }
  const since = date => S.session.some(s => s.date > date)
  const idea = S.roll.filter(r => r.tryNext && (r.tryStatus || 'open') === 'open' && since(r.date)).sort(byDateDesc)[0]
  if (idea) yield { key: 'try ' + idea.id, text: 'Did you get to try this?', quote: trunc(idea.tryNext, 120), skip: 'Not yet', answers: [{ label: 'It worked', act: 'exp', id: idea.id, status: 'worked' }, { label: 'It didn’t work', act: 'exp', id: idea.id, status: 'failed' }] }
  const coach = S.session.filter(s => s.coachQ && !s.coachAsked && !s.coachAnswered && since(s.date)).sort(byDateDesc)[0]
  if (coach) yield { key: 'coach ' + coach.id, text: 'Did you ask your coach?', quote: trunc(coach.coachQ, 120), skip: 'Not yet', answers: [{ label: 'Asked it', act: 'coach-asked', id: coach.id }] }
  if (thisWeek().left.length) yield { key: 'study', text: 'Got two minutes to think through a spot from your rolls?', skip: 'Not today', answers: [{ label: 'Show me', act: 'tab', view: 'study' }] }
}

export function nextQuestion(hour = new Date().getHours()) {
  for (const q of questions(hour)) if (!skips(q.date || today()).includes(q.key)) return q
  return null
}
