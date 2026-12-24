import { POSITIONS } from './vocab.js'
import { $, $$, byDateDesc, esc, fmtDateLong, toast } from './util.js'
import { S, written } from './store.js'
import { allTechs, myTechs, techById } from './model.js'
import { findMove, wireChains, wireTechFields } from './picker.js'
import { wireDescribe } from './describe.js'
import { wirePartnerPicks } from './partners.js'

// Form building blocks. Every form in the app is a sheet: a dialog with a form inside.

export const field = (label, control) => `<label class="field"><span class="field-label">${esc(label)}</span>${control}</label>`

const optValue = o => typeof o === 'object' ? o.value : o
const optLabel = o => typeof o === 'object' ? o.label : o

// The class something belongs to, and its date along with it.
export const classSelect = value => selectEl('sessionId', [{ value: '', label: 'Not linked' }, ...[...S.session].sort(byDateDesc).slice(0, 60).map(s => ({ value: s.id, label: fmtDateLong(s.date) + ', ' + s.type }))], value, 'data-class')
const wireClassSelect = form => $('[data-class]', form)?.addEventListener('change', e => { const s = S.session.find(x => x.id === e.target.value); if (s) form.elements.date.value = s.date })

export function selectEl(name, options, value, extra = '') {
  return `<select ${name ? `name="${name}"` : ''} ${extra}>${options.map(o =>
    `<option value="${esc(optValue(o))}" ${String(optValue(o)) === String(value ?? '') ? 'selected' : ''}>${esc(optLabel(o))}</option>`).join('')}</select>`
}

export function chipsEl(name, options, values) {
  return `<div class="chips">${options.map(o =>
    `<label class="chip"><input type="checkbox" name="${name}" value="${esc(optValue(o))}" ${values.includes(optValue(o)) ? 'checked' : ''}><span>${esc(optLabel(o))}</span></label>`).join('')}</div>`
}

export function radioChips(name, options, value) {
  return `<div class="chips">${options.map(o =>
    `<label class="chip"><input type="radio" name="${name}" value="${esc(o)}" ${o === value ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`
}

// A number you set with arrows. Hold one to keep going. Tap the number itself if you'd rather type.
export const stepper = (name, label, value, { step = 1, min = 0, max = 999 } = {}) => {
  const arrow = (by, word, d) => `<button type="button" class="step-arrow" data-by="${by}" aria-label="${word} ${esc(label.toLowerCase())}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`
  return `<div class="stepper" role="group" aria-label="${esc(label)}"><span class="field-label">${esc(label)}</span>${arrow(step, 'More', 'M5 15l7-7 7 7')}
    <input type="number" name="${name}" value="${esc(value)}" min="${min}" max="${max}" step="any" inputmode="decimal" aria-label="${esc(label)}">${arrow(-step, 'Less', 'M5 9l7 7 7-7')}</div>`
}

function wireSteppers(form) {
  let wait, held = false
  const bump = b => {
    const input = b.parentElement.querySelector('input'), by = +b.dataset.by, size = Math.abs(by), now = +input.value || 0
    // From a typed 47, the arrows go to 50 or 45: always a round step.
    const next = by > 0 ? Math.floor(now / size + 1e-9) * size + size : Math.ceil(now / size - 1e-9) * size - size
    input.value = Math.min(+input.max, Math.max(+input.min, next))
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const stop = () => { clearTimeout(wait); clearInterval(wait) }
  form.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-by]')
    stop(); held = false
    if (b) wait = setTimeout(() => { held = true; bump(b); wait = setInterval(() => bump(b), 110) }, 420)
  })
  ;['pointerup', 'pointercancel', 'pointerleave'].forEach(t => form.addEventListener(t, stop))
  form.addEventListener('contextmenu', e => { if (e.target.closest('[data-by]')) e.preventDefault() })
  form.addEventListener('click', e => { const b = e.target.closest('[data-by]'); stop(); if (b && !held) bump(b); held = false })
}

// Tapping a picked data-untoggle chip again clears it, so an answer can stay blank.
export function wireUntoggle(form) {
  const picked = {}
  $$('[data-untoggle]:checked', form).forEach(i => picked[i.name] = i.value)
  form.addEventListener('click', e => {
    const input = e.target.closest('[data-untoggle]')
    if (!input) return
    if (picked[input.name] === input.value) { input.checked = false; picked[input.name] = ''; input.dispatchEvent(new Event('change', { bubbles: true })) }
    else picked[input.name] = input.value
  })
}

// Single-move fields and the roll chain builder live in picker.js.
export { techSelect } from './picker.js'

// What class covered: pick positions first, and that position's moves appear to tap.
// With no position picked, your usual moves show instead. Search adds anything else.
export function focusPicker(focus = [], drilled = []) {
  return `<div class="focus-pick" data-focus-pick>
    <p class="pick-step"><span class="step-n small-n">1</span>Which positions did class cover?</p>
    <div class="chips">${POSITIONS.map(p => `<label class="chip"><input type="checkbox" name="focus" value="${esc(p)}" ${focus.includes(p) ? 'checked' : ''}><span>${esc(p)}</span></label>`).join('')}</div>
    <p class="pick-step"><span class="step-n small-n">2</span>Which moves did you drill?</p>
    <div data-focus-moves>${focusMoves(focus, drilled)}</div>
    <div><button type="button" class="btn sm ghost" data-find-add="drilled">+ Something else? Search all moves</button></div>
  </div>`
}

function focusMoves(focus, drilled) {
  const groups = focus.length
    ? focus.map(p => [p, allTechs().filter(t => t.position === p)])
    : [['Your usual moves', myTechs().filter(t => t.type !== 'Movement').slice(0, 12)]]
  const shown = new Set(groups.flatMap(([, list]) => list.map(t => t.id)))
  const others = drilled.filter(id => !shown.has(id)).map(techById).filter(Boolean)
  return groups.map(([title, list]) => list.length ? `<div class="move-group"><p class="small muted">${esc(title)}</p>
      <div class="chips">${list.map(t => techChip('drilled', t, drilled.includes(t.id))).join('')}</div></div>` : '').join('')
    + `<div class="move-group"><div class="chips" data-chips="drilled">${others.map(t => techChip('drilled', t, true)).join('')}</div></div>`
}

function wireFocusPickers(form) {
  $$('[data-focus-pick]', form).forEach(box => box.addEventListener('change', e => {
    if (e.target.name !== 'focus') return
    const focus = $$('input[name="focus"]:checked', box).map(i => i.value)
    const drilled = $$('input[name="drilled"]:checked', box).map(i => i.value)
    $('[data-focus-moves]', box).innerHTML = focusMoves(focus, drilled)
  }))
}

const techChip = (name, t, checked) =>
  `<label class="chip"><input type="checkbox" name="${name}" value="${esc(t.id)}" ${checked ? 'checked' : ''}><span>${esc(t.name)}</span></label>`

// "Search all moves" opens the move finder and adds what you pick as a ticked chip.
function wireFindAdd(form) {
  form.addEventListener('click', e => {
    const btn = e.target.closest('[data-find-add]')
    if (!btn) return
    const name = btn.dataset.findAdd, chips = $(`[data-chips="${name}"]`, form)
    findMove({ title: 'Add a move', onPick: id => {
      const tech = techById(id)
      if (!tech) return
      const existing = $(`input[name="${name}"][value="${CSS.escape(tech.id)}"]`, form)
      if (existing) existing.checked = true
      else chips.insertAdjacentHTML('beforeend', techChip(name, tech, true))
    } })
  })
}

// Delete buttons ask twice instead of using confirm().
export function armDelete(button, onConfirm) {
  if (button.dataset.armed) { onConfirm(); return true }
  button.dataset.armed = '1'
  const label = button.textContent
  button.textContent = 'Tap again to confirm'
  setTimeout(() => { if (button.isConnected) { delete button.dataset.armed; button.textContent = label } }, 3500)
  return false
}

// Walks through a form one question at a time. It's the same form with everything else out of sight, so
// Save works at any point and "Show the whole form" is one tap. `steps` is asked again at every turn, so what
// comes next can follow from your answers: it returns the data-ask names each question shows. A question
// that's only a row of choices moves on when you tap one, and so does anything marked data-answer.
// Hands back go(name), which jumps to a question.
export function askOneByOne(form, steps, from = 0) {
  const body = $('.sheet-body', form), save = $('[type=submit]', form)
  const asked = () => steps().map(names => names.map(n => $(`[data-ask="${n}"]`, body)).filter(Boolean)).filter(els => els.length)
  body.insertAdjacentHTML('beforeend', `<div class="ask-nav"><button type="button" class="btn ghost" data-go="-1">Back</button><span class="small muted" aria-live="polite"></span><button type="button" class="btn" data-go="1">Next</button></div>
    <button type="button" class="link small ask-all">Show the whole form</button>`)
  const nav = $('.ask-nav', body), all = $('.ask-all', body), [back, next] = $$('button', nav)
  let at = 0
  const count = () => {
    const n = asked().length
    back.disabled = !at
    next.hidden = at >= n - 1
    save.classList.toggle('ghost', !next.hidden)
    $('span', nav).textContent = `${at + 1} of ${n}`
  }
  const keep = [nav, all, $('.form-error', body)], show = to => {
    // On an iPhone a button doesn't take the focus, so what you were typing only counts once we let go of it.
    if (body.contains(document.activeElement)) document.activeElement.blur()
    const list = asked()
    at = Math.max(0, Math.min(list.length - 1, to))
    const on = [...list[at], ...keep]
    $$('details', body).filter(d => list[at].some(el => d.contains(el))).forEach(d => d.open = true)
    $$('*', body).forEach(n => n.toggleAttribute('data-off', !on.some(el => el?.contains(n) || n.contains(el))))
    body.dataset.asking = ''
    count()
    body.scrollTop = 0
  }
  const stop = () => { $$('[data-off]', body).forEach(n => n.removeAttribute('data-off')); delete body.dataset.asking; save.classList.remove('ghost'); nav.remove(); all.remove() }
  const moveOn = () => { const here = at; setTimeout(() => nav.isConnected && at === here && !next.hidden && show(at + 1), 220) }
  nav.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) show(at + +b.dataset.go) })
  all.addEventListener('click', stop)
  // Enter goes to the next question; on the last one it saves. In a search box it picks the top match.
  body.addEventListener('keydown', e => { if (e.key === 'Enter' && nav.isConnected && !next.hidden && e.target.matches('input:not([type=search])')) { e.preventDefault(); show(at + 1) } })
  body.addEventListener('click', e => { if (nav.isConnected && e.target.closest('[data-answer]') && asked()[at].length === 1) moveOn() })
  body.addEventListener('change', e => {
    if (!nav.isConnected) return
    count()
    if (e.target.type === 'radio' && e.target.checked && asked()[at].flatMap(el => $$('input,textarea,select', el)).every(i => i.type === 'radio' && i.name === e.target.name)) moveOn()
  })
  show(from)
  return { go: name => { const i = asked().findIndex(els => els.some(el => el.dataset.ask === name)), el = $(`[data-ask="${name}"]`, body); nav.isConnected ? show(i) : el.scrollIntoView({ behavior: 'smooth' }) } }
}
export const ask = (name, html) => `<div class="ask-part" data-ask="${name}">${html}</div>`

const dialog = () => $('#sheet')
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// The sheet slides away before it closes. Every way out goes through here.
// `shown` counts sheets, so a late close never shuts a sheet opened after it.
let shown = 0, closing
function dismiss() {
  const dlg = dialog()
  if (!dlg.open || dlg.classList.contains('closing')) return
  const done = () => { dlg.classList.remove('closing'); dlg.style.transform = ''; dlg.close() }
  if (calm()) return done()
  dlg.classList.add('closing')
  closing = setTimeout(done, 260)
}

// On a phone the keyboard covers the bottom of the screen without shrinking the page, so a short
// form like Log a run had fields hidden under it and nothing to scroll. The sheet sizes itself to
// the part of the screen you can see, and a field you tap scrolls into view.
function wireKeyboard(dlg) {
  const vv = window.visualViewport
  if (!vv) return
  const fit = () => {
    dlg.style.setProperty('--vv-h', vv.height + 'px')
    dlg.style.setProperty('--kb', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px')
  }
  vv.addEventListener('resize', fit)
  vv.addEventListener('scroll', fit)
  fit()
  dlg.addEventListener('focusin', e => {
    if (e.target.matches('input,select,textarea')) setTimeout(() => e.target.scrollIntoView({ block: 'nearest' }), 300)
  })
}

// Drag the sheet down by its handle, or from the top of the form, to close it.
// Not while you're typing: then a drag scrolls the form instead.
function wireSwipe(dlg) {
  let y0 = null, dy = 0, t0 = 0
  dlg.addEventListener('touchstart', e => {
    const body = $('.sheet-body', dlg)
    const typing = dlg.contains(document.activeElement) && document.activeElement.matches('input:not([type=radio]):not([type=checkbox]),select,textarea')
    const top = e.target.closest('.sheet-head') || (!typing && body && body.scrollTop <= 0 && !e.target.closest('input,select,textarea'))
    y0 = top ? e.touches[0].clientY : null
    dy = 0; t0 = e.timeStamp
  }, { passive: true })
  dlg.addEventListener('touchmove', e => {
    if (y0 == null) return
    dy = e.touches[0].clientY - y0
    if (dy < 0) { y0 = null; dlg.style.transform = ''; return }
    if (dy < 8) return
    e.preventDefault()
    dlg.style.transition = 'none'
    dlg.style.transform = `translateY(${dy}px)`
  }, { passive: false })
  dlg.addEventListener('touchend', e => {
    if (y0 == null || dy < 8) { y0 = null; return }
    y0 = null
    dlg.style.transition = ''
    if (dy > 140 || (dy > 40 && dy / (e.timeStamp - t0) > .5)) dismiss()
    else dlg.style.transform = ''
  })
  dlg.addEventListener('cancel', e => { e.preventDefault(); dismiss() })
}

// Forms in numbered steps get a progress bar, and a step's number turns into a tick once it has an answer.
// Steps folded away inside a closed section don't count until you open it.
function wireSteps(form) {
  const bar = $('.sheet-progress i', form)
  if (!bar) return
  const answered = step => $$('input,textarea', step).some(i => ['radio', 'checkbox'].includes(i.type) ? i.checked : !['search', 'hidden', 'file'].includes(i.type) && i.value.trim())
  const update = () => {
    const steps = $$('.form-step', form).filter(s => !s.parentElement.closest('details:not([open])'))
    bar.style.width = steps.filter(s => s.classList.toggle('done', answered(s))).length / (steps.length || 1) * 100 + '%'
  }
  form.addEventListener('input', update)
  form.addEventListener('change', update)
  form.addEventListener('toggle', update, true)
  form.addEventListener('click', () => setTimeout(update))
  update()
}

export function openSheet(title, body, { submitLabel = 'Save', onSubmit, onMount, onDelete, deleteLabel = 'Delete' } = {}) {
  const dlg = dialog(), mine = ++shown
  clearTimeout(closing)
  dlg.classList.remove('closing')
  dlg.style.transform = ''
  if (!dlg.dataset.wired) { wireSwipe(dlg); wireKeyboard(dlg); dlg.dataset.wired = '1' }
  dlg.innerHTML = `<form class="sheet-form" novalidate>
    <div class="sheet-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close">×</button></div>
    ${body.includes('form-step') ? '<div class="sheet-progress" aria-hidden="true"><i></i></div>' : ''}
    <div class="sheet-body">${body}</div>
    <div class="sheet-foot">
      ${onDelete ? `<button type="button" class="btn danger sm" data-delete>${esc(deleteLabel)}</button>` : ''}
      <span class="grow"></span>
      <button type="button" class="btn ghost" data-close>${onSubmit ? 'Cancel' : 'Close'}</button>
      ${onSubmit ? `<button type="submit" class="btn">${esc(submitLabel)}</button>` : ''}
    </div></form>`
  const form = $('form', dlg)
  form.addEventListener('submit', async e => {
    e.preventDefault()
    const save = $('[type=submit]', form)
    if (!onSubmit || save.disabled) return
    if ($('.sheet-body', form).contains(document.activeElement)) document.activeElement.blur()
    // The sheet only closes once the entry is really stored. If that fails, what you typed stays put.
    try {
      if (await onSubmit(new FormData(form), form) === false) return
      await written()
    } catch { return }
    // A saved sheet flashes its button green and the toast gets a tick before the sheet slides away.
    save.disabled = true
    save.classList.add('done')
    save.textContent = 'Saved'
    $('#toast').classList.add('ok')
    navigator.vibrate?.(10)
    setTimeout(() => mine === shown && dismiss(), calm() ? 0 : 280)
  })
  $$('[data-close]', dlg).forEach(b => b.addEventListener('click', dismiss))
  const del = $('[data-delete]', dlg)
  if (del) del.addEventListener('click', () => { if (armDelete(del, onDelete)) { dismiss(); toast('Deleted') } })
  wireTechFields(form)
  wireFindAdd(form)
  wireFocusPickers(form)
  wireClassSelect(form)
  wireChains(form)
  wireSteppers(form)
  wireDescribe(form)
  wirePartnerPicks(form)
  onMount?.(form)
  wireSteps(form)
  if (!dlg.open) dlg.showModal()
  // Only focus on a mouse or trackpad: on a phone it would pop the keyboard over the form.
  const first = $('.sheet-body input:not([type=checkbox]):not([type=radio]):not([type=file]),.sheet-body select,.sheet-body textarea', form)
  if (first && matchMedia('(pointer:fine)').matches) first.focus({ preventScroll: true })
}

