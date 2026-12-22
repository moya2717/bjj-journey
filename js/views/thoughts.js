// Daily thoughts: a personal journal beside the training one. Entries stay on the phone and in your
// backups. They never show on the calendar and never go into "Copy for Claude".
import { S, remove, save } from '../store.js'
import { UI } from '../ui.js'
import { $, byDateDesc, esc, fmtDateLong, fmtTime, newId, plural, toast, today, trunc } from '../util.js'
import { field, openSheet, selectEl } from '../sheet.js'
import { inPeriod, makeBooklet, periodLabel } from '../booklet.js'
import { shareFile } from '../backup.js'
import { more } from './hub.js'

const newestFirst = (a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || '') || byDateDesc(a, b)
const now = () => new Date().toTimeString().slice(0, 5)

export function view() {
  const q = UI.thoughtQ.trim().toLowerCase(), all = [...S.thought].sort(newestFirst), list = q ? all.filter(t => t.text.toLowerCase().includes(q)) : all
  return `<div class="page-head"><div><h1>Daily thoughts</h1><p class="lede">Your own journal, about anything. It stays on this phone and in your backups.</p></div>
    <div class="head-actions"><button class="btn" data-act="new-thought">Write</button>${all.length ? '<button class="btn ghost" data-act="booklet">Make a booklet</button>' : ''}</div></div>
    ${all.length > 5 || q ? `<input type="search" id="thought-q" class="search" placeholder="Search your thoughts" aria-label="Search your thoughts" value="${esc(UI.thoughtQ)}">` : ''}
    <div class="stack" id="thought-list">${entries(list, q)}</div>`
}

let day
const entries = (list, q) => {
  day = ''
  return list.length ? more('thoughts', list, 20, card) : `<p class="muted">${q ? `Nothing mentions “${esc(UI.thoughtQ)}”.` : 'Nothing here yet. A line or two a day is plenty.'}</p>`
}

const card = t => {
  const heading = t.date === day ? '' : `<h2 class="section-title">${fmtDateLong(t.date)}</h2>`
  day = t.date
  return `${heading}<button class="thought" data-act="edit-thought" data-id="${t.id}">${t.time ? `<span class="small muted">${fmtTime(t.time)}</span>` : ''}<span class="thought-text">${esc(trunc(t.text, 600))}</span></button>`
}

export function mount(root) {
  $('#thought-q', root)?.addEventListener('input', e => {
    UI.thoughtQ = e.target.value
    const q = UI.thoughtQ.trim().toLowerCase()
    $('#thought-list', root).innerHTML = entries([...S.thought].sort(newestFirst).filter(t => t.text.toLowerCase().includes(q)), q)
  })
}

// What you're typing is kept as you go, so a stray swipe or a phone call never loses it.
const DRAFT = 'bjj-thought-draft'
const draft = { get: () => { try { return localStorage.getItem(DRAFT) || '' } catch { return '' } }, set: v => { try { v ? localStorage.setItem(DRAFT, v) : localStorage.removeItem(DRAFT) } catch {} } }

function thoughtForm(id) {
  const t = id ? S.thought.find(x => x.id === id) : { date: today(), time: now(), text: draft.get() }
  if (!t) return
  openSheet(id ? 'Edit entry' : 'Daily thoughts', `
    <label class="field"><span class="sr">Your thoughts</span><textarea name="text" id="t-text" class="thought-input" rows="12" placeholder="What’s on your mind today?">${esc(t.text)}</textarea></label>
    <div class="grid2">${field('Date', `<input type="date" name="date" value="${esc(t.date)}" required>`)}${field('Time', `<input type="time" name="time" value="${esc(t.time || '')}">`)}</div>
    <p class="form-error" id="form-error"></p>`, {
    onDelete: id ? () => remove(t) : null,
    onMount: form => { if (!id) $('#t-text', form).addEventListener('input', e => draft.set(e.target.value)) },
    onSubmit: async fd => {
      const text = fd.get('text').trim(), date = fd.get('date')
      if (!text || !date) { $('#form-error').textContent = text ? 'Add the date.' : 'Write something first.'; return false }
      await save({ ...(id ? t : {}), id: id || newId('thought'), kind: 'thought', date, time: fd.get('time') || '', text })
      if (!id) draft.set('')
      toast('Saved')
    },
  })
}

function bookletForm() {
  const months = [...new Set(S.thought.map(t => t.date.slice(0, 7)))].sort().reverse(), years = [...new Set(months.map(m => m.slice(0, 4)))]
  const option = p => ({ value: p, label: `${periodLabel(p)} (${plural(inPeriod(S.thought, p).length, 'entry', 'entries')})` })
  openSheet('Make a booklet', `
    ${field('Month or year', selectEl('period', [...years.map(option), ...months.map(option)], months[0]))}
    <p class="hint">You get a PDF with a cover and your entries in order. Read it on your phone, print it, or keep it in Files.</p>
    <p class="hint" id="booklet-progress" aria-live="polite"></p>`, {
    submitLabel: 'Make it',
    onSubmit: async (fd, form) => {
      const button = $('[type=submit]', form)
      button.disabled = true
      try {
        const book = await makeBooklet(S.thought, fd.get('period'), S.profile.name, (n, of) => { $('#booklet-progress', form).textContent = `Page ${n} of ${of}…` })
        ready(book)
      } catch {
        toast('Couldn’t make the booklet. Try a single month.')
        button.disabled = false
        return false
      }
    },
  })
}

// Sharing needs a fresh tap: iPhones refuse it when a long job ran since the last one.
function ready({ file, pages, title }) {
  openSheet('Your booklet is ready', `<p><strong>${esc(title)}</strong>, ${plural(pages, 'page')}.</p>
    <p class="hint">On iPhone, choose <b>Save to Files</b> to keep it or <b>Print</b> to put it on paper. Anyone you send it to can read it.</p>`, {
    submitLabel: 'Save or print',
    onSubmit: async () => {
      try { if (!await shareFile(file, title)) return false } catch { toast('Couldn’t open sharing. Try again.'); return false }
    },
  })
}

export const actions = { 'new-thought': () => thoughtForm(), 'edit-thought': el => thoughtForm(el.dataset.id), 'booklet': () => bookletForm() }
