// Bring in Garmin: pick the file, see exactly what it would do, answer anything unclear, import.
import { S } from '../store.js'
import { $, esc, fmtDate, fmtTime, plural, toast, trunc } from '../util.js'
import { armDelete, field, openSheet, selectEl } from '../sheet.js'
import { ACTIVITY_TYPES, SESSION_TYPES } from '../vocab.js'
import { distUnit, fmtClock } from '../load.js'
import { BJJ, SKIP, importGarmin, isGarmin, lastGarmin, planGarmin, readGarmin, undoGarmin, usualClass } from '../garmin.js'

export const garminButton = () => `<label class="btn ghost sm file-btn">Bring in Garmin<input type="file" data-garmin-file multiple accept=".csv,text/csv"></label>`

export function wireGarmin(root = document) {
  $('[data-garmin-file]', root)?.addEventListener('change', async e => {
    const files = [...e.target.files]
    e.target.value = ''
    if (files.length && !await previewGarmin(files)) toast('That isn’t Garmin’s activity list. Choose the CSV you exported from Garmin Connect.')
  })
}

const day = date => `${fmtDate(date)} ${date.slice(0, 4)}`
const list = rows => `<ul class="list">${rows.join('')}</ul>`

// Answers whether these files were Garmin's, so the general importer can hand them over.
export async function previewGarmin(files) {
  const texts = await Promise.all(files.map(f => f.text()))
  if (!texts.length || !texts.every(isGarmin)) return false
  const read = texts.map(readGarmin), items = read.flatMap(r => r.items).filter((g, i, all) => all.findIndex(o => o.key === g.key) === i)
  const unread = read.flatMap(r => r.unread).length, missing = [...new Set(read.flatMap(r => r.missing))], headers = [...new Set(read.flatMap(r => r.headers))]
  const answers = { ...S.settings.garminTypes }, apart = new Set()
  let plan

  const body = () => {
    plan = planGarmin(items, answers, apart)
    const dates = items.map(g => g.date).sort(), unsure = plan.pairs.filter(p => !p.sure), ask = Object.entries(plan.ask)
    const counts = {}
    plan.fresh.forEach(g => counts[g.sport] = (counts[g.sport] || 0) + 1)
    const newClasses = counts[BJJ] || 0, waiting = ask.reduce((n, [, a]) => n + (a.answer ? 0 : a.items.length), 0)
    return `
      ${items.length ? `<p>Found <strong>${plural(items.length, 'activity', 'activities')}</strong>, ${day(dates[0])} to ${day(dates.at(-1))}.</p>` : '<p>There are no activities I can read in that file.</p>'}
      ${missing.length ? `<div class="callout warn"><p>I couldn’t find ${missing.map(m => `“${esc(m)}”`).join(' or ')} in this file, so that part stays blank.</p></div>` : ''}
      ${ask.length ? `<h3>What are these?</h3><p class="hint">Your answer is remembered for next time.</p>
        <div class="settings-list">${ask.map(([key, a]) => `<label class="setting"><span>${esc(trunc(a.title && a.title !== a.type ? `${a.type}: ${a.title}` : a.type, 60))} <span class="hint">${plural(a.items.length, 'activity', 'activities')}, latest ${day(a.items.map(g => g.date).sort().at(-1))}</span></span>${selectEl('', [{ value: '', label: 'Choose…' }, { value: BJJ, label: 'BJJ class' }, ...ACTIVITY_TYPES, { value: SKIP, label: 'Leave out' }], a.answer, `data-ask="${esc(key)}"`)}</label>`).join('')}</div>` : ''}
      ${unsure.length ? `<h3>Same class?</h3><p class="hint">The times don’t line up, so check these. “Same” adds Garmin’s heart rate to the entry you logged.</p>
        <div class="settings-list">${unsure.map(({ g, x }) => `<label class="setting"><span>${day(g.date)} <span class="hint">You logged ${esc(x.type)}${x.time ? ` at ${fmtTime(x.time)}` : ', no time'}, ${+x.minutes || 0} min. Garmin has ${fmtTime(g.time)}, ${Math.round(g.minutes)} min.</span></span>${selectEl('', [{ value: 'same', label: 'Same' }, { value: 'apart', label: 'Two different ones' }], apart.has(g.key) ? 'apart' : 'same', `data-pair="${esc(g.key)}"`)}</label>`).join('')}</div>` : ''}
      <h3>What this import does</h3>
      ${list([
        plan.fills.length && `<li>Adds heart rate to <strong>${plural(plan.fills.length, 'entry', 'entries')}</strong> you logged. Your notes and numbers stay as they are.</li>`,
        ...Object.entries(counts).map(([sport, n]) => `<li><strong>${n} new</strong>: ${esc(sport === BJJ ? 'BJJ classes' : sport.toLowerCase())}</li>`),
        !plan.fills.length && !plan.fresh.length && '<li>Nothing new to add.</li>',
        plan.known && `<li>${plan.known} already in your journal, left alone</li>`,
        plan.deleted && `<li>${plan.deleted} you deleted before, left out</li>`,
        waiting && `<li>${waiting} left out until you choose what ${waiting === 1 ? 'it is' : 'they are'} above</li>`,
        plan.skipped && `<li>${plan.skipped} left out, as you chose</li>`,
        unread && `<li>${plural(unread, 'row')} without a date, a length or a start time of its own, left out</li>`,
      ].filter(Boolean))}
      ${plan.fresh.length ? `<div class="grid2">
        ${newClasses ? field('New classes go in as', selectEl('classType', SESSION_TYPES, classType, 'data-opt')) : ''}
        ${plan.fresh.some(g => g.distance) ? field('Distances in the file are', selectEl('unit', [{ value: 'mi', label: 'Miles' }, { value: 'km', label: 'Kilometers' }], unit, 'data-opt')) : ''}</div>
        <details class="more"><summary>See the newest entries</summary><div>${list([...plan.fresh].sort((a, b) => b.key.localeCompare(a.key)).slice(0, 12).map(g => `<li><b>${esc(g.sport === BJJ ? 'BJJ class' : g.sport)}</b> <span class="small muted">${[`${day(g.date)}, ${fmtTime(g.time)}`, fmtClock(g.minutes), ['Running', 'Cycling'].includes(g.sport) && g.distance && `${g.distance} ${unit}`, g.avgHr && `${g.avgHr} bpm`].filter(Boolean).join(' · ')}</span></li>`))}</div></details>` : ''}
      <details class="more"><summary>Columns in this file</summary><div><p class="hint">${esc(headers.join(', '))}</p></div></details>`
  }

  let unit = distUnit(), classType = usualClass()
  openSheet('Bring in Garmin', `<div data-garmin></div>`, {
    submitLabel: 'Import',
    onMount: form => {
      const box = $('[data-garmin]', form), draw = () => {
        box.innerHTML = body()
        $('[type=submit]', form).disabled = !plan.fills.length && !plan.fresh.length
      }
      box.addEventListener('change', e => {
        const el = e.target
        if (el.dataset.ask) answers[el.dataset.ask] = el.value
        else if (el.dataset.pair) apart[el.value === 'apart' ? 'add' : 'delete'](el.dataset.pair)
        else if (el.name === 'unit') unit = el.value
        else if (el.name === 'classType') classType = el.value
        draw()
      })
      draw()
    },
    onSubmit: async () => {
      const done = await importGarmin(plan, { unit, classType, answers, apart })
      toast([done.fresh && `${plural(done.fresh, 'entry', 'entries')} added`, done.fills && `${done.fills} filled in`].filter(Boolean).join(', '))
    },
  })
  return true
}

export const undoButton = () => { const last = lastGarmin(); return last ? `<button class="btn ghost sm" data-act="undo-garmin">Undo last Garmin import (${last.n})</button>` : '' }

export const actions = {
  'undo-garmin': async el => {
    if (!armDelete(el, () => {})) return false
    await undoGarmin()
    toast('That import is undone. What you logged yourself is still here.')
  },
}
