// The app once had a personal journal, Daily thoughts. The page is gone, but what was written there stays on the
// phone and in backups, and this turns it into one text file to keep anywhere. Nothing here changes or deletes an entry.
import { S } from './store.js'
import { shareFile } from './backup.js'
import { byDateAsc, fmtTime, parseD, today } from './util.js'

// Something typed but never saved.
const draft = () => { try { return localStorage.getItem('bjj-thought-draft') || '' } catch { return '' } }
export const hasThoughts = () => S.thought.length > 0 || !!draft().trim()

const byMoment = (a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '') || byDateAsc(a, b)
const day = date => parseD(date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })

export function thoughtsText() {
  const entries = [...S.thought].sort(byMoment).map(t => `${[day(t.date), fmtTime(t.time)].filter(Boolean).join(', ')}\n\n${t.text}`)
  return [...entries, ...(draft().trim() ? [`Not saved yet\n\n${draft()}`] : [])].join('\n\n\n') + '\n'
}

// The mark at the start tells iPhones the file is UTF-8, so accents and emoji open as typed.
export const saveThoughts = () => shareFile(new File(['\ufeff' + thoughtsText()], `daily-thoughts-${today()}.txt`, { type: 'text/plain' }), 'Daily thoughts')
