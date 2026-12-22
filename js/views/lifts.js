// Lifts: pick your exercises, then set sets, reps and weight with arrows. Each one starts from the
// numbers you used last time. Saved on the activity: exercises [{ name, sets, reps, weight }] and weightUnit.
import { S, remove, save } from '../store.js'
import { UI } from '../ui.js'
import { $, $$, byDateDesc, esc, fmtDate, newId, toast, today } from '../util.js'
import { field, openSheet, radioChips, stepper } from '../sheet.js'
import { distUnit, isLift, rpeIntensity } from '../load.js'
import { forgetGarmin } from '../garmin.js'
import { effortPicker } from './journal.js'

const COMMON = ['Squat', 'Deadlift', 'Bench press', 'Overhead press', 'Row', 'Pull-up', 'Lunge', 'Romanian deadlift', 'Hip thrust', 'Kettlebell swing', 'Push-up', 'Dip', 'Curl', 'Lat pulldown', 'Leg press', 'Farmer carry']
const START = { sets: 3, reps: 8, weight: 0 }
const same = (a, b) => a.toLowerCase() === b.toLowerCase()

const lifts = () => S.activity.filter(a => isLift(a) && a.exercises?.length).sort(byDateDesc)
const lastTime = (name, skip) => lifts().filter(a => a.id !== skip).flatMap(a => a.exercises.map(x => ({ ...x, date: a.date, unit: a.weightUnit }))).find(x => same(x.name, name))

// Yours first, most used first, then the common ones.
function names() {
  const n = {}
  lifts().forEach(a => a.exercises.forEach(x => n[x.name] = (n[x.name] || 0) + 1))
  const mine = Object.keys(n).sort((a, b) => n[b] - n[a])
  return [...mine, ...COMMON.filter(c => !mine.some(m => same(m, c)))]
}

export const liftLine = (x, unit) => `${x.name} ${x.sets} × ${x.reps}${x.weight ? ` at ${x.weight} ${unit || 'lb'}` : ''}`
export const liftLines = a => (a.exercises || []).map(x => liftLine(x, a.weightUnit))

const row = (x, i, skip) => {
  const last = lastTime(x.name, skip)
  return `<section class="lift" data-ex="${i}" data-name="${esc(x.name)}">
    <div class="history-head"><h3>${esc(x.name)}</h3><button type="button" class="mini" data-drop aria-label="Remove ${esc(x.name)}">Remove</button></div>
    ${last ? `<p class="hint">Last time, ${fmtDate(last.date)}: ${last.sets} × ${last.reps}${last.weight ? ` at ${last.weight} ${esc(last.unit || 'lb')}` : ''}</p>` : ''}
    <div class="steppers">${stepper(`x${i}_sets`, 'Sets', x.sets, { min: 1, max: 20 })}${stepper(`x${i}_reps`, 'Reps', x.reps, { min: 1, max: 100 })}${stepper(`x${i}_weight`, 'Weight', x.weight, { step: 5, max: 1500 })}</div></section>`
}

export function liftForm(id, date) {
  const last = S.activity.filter(isLift).sort(byDateDesc)[0], before = lifts().find(a => a.id !== id)
  const a = id ? S.activity.find(x => x.id === id) : { date: date || today(), time: '', minutes: last?.minutes || 45, rpe: '', notes: '', exercises: [] }
  if (!a) return
  const unit = a.weightUnit || before?.weightUnit || (distUnit() === 'km' ? 'kg' : 'lb')
  let i = 0
  openSheet(id ? 'Edit lift' : 'Log a lift', `
    <div data-lifts>${(a.exercises || []).map(x => row(x, i++, id)).join('')}</div>
    ${before ? `<div data-repeat ${a.exercises?.length ? 'hidden' : ''}><button type="button" class="btn sm" data-repeat-last>Same as ${fmtDate(before.date)}</button><p class="hint">${esc(before.exercises.map(x => x.name).join(', '))}</p></div>` : ''}
    <fieldset><legend>Add an exercise</legend><div class="chips" data-names>${names().map((n, j) => `<button type="button" class="pill" data-add="${esc(n)}" ${j > 7 ? 'hidden' : ''}>${esc(n)}</button>`).join('')}<button type="button" class="pill" data-all>More…</button></div>
      <div class="inline-row" data-own hidden><input type="text" id="x-own" aria-label="Another exercise" placeholder="Name another exercise"><button type="button" class="btn sm ghost" data-add-own>Add</button></div></fieldset>
    <div class="steppers two">${stepper('minutes', 'Minutes', Math.round(+a.minutes || 0), { step: 5, max: 600 })}
      <fieldset><legend>Weights in</legend>${radioChips('unit', ['lb', 'kg'], unit)}</fieldset></div>
    ${effortPicker(a.rpe)}
    <div class="grid2">${field('Date', `<input type="date" name="date" value="${esc(a.date)}" required>`)}${field('Time', `<input type="time" name="time" value="${esc(a.time)}">`)}</div>
    ${field('Notes', `<textarea name="notes" rows="2" placeholder="How it felt, how it carried over to the mat">${esc(a.notes)}</textarea>`)}
    <p class="form-error" id="form-error"></p>`, {
    submitLabel: id ? 'Save changes' : 'Save lift',
    onDelete: id ? () => { remove(a); forgetGarmin(a) } : null,
    onMount: form => {
      const box = $('[data-lifts]', form)
      const sync = () => {
        const on = $$('[data-ex]', box).map(r => r.dataset.name)
        $$('[data-add]', form).forEach(b => b.setAttribute('aria-pressed', on.some(n => same(n, b.dataset.add))))
        const repeat = $('[data-repeat]', form)
        if (repeat) repeat.hidden = on.length > 0
      }
      const add = x => box.insertAdjacentHTML('beforeend', row(x, i++, id))
      const addNamed = name => {
        if (!name || $$('[data-ex]', box).some(r => same(r.dataset.name, name))) return
        const { sets, reps, weight } = lastTime(name, id) || START
        add({ name, sets, reps, weight })
        box.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }
      form.addEventListener('click', e => {
        const b = e.target.closest('button'), own = $('#x-own', form)
        if (!b) return
        if (b.dataset.add) addNamed(b.dataset.add)
        if ('addOwn' in b.dataset) { addNamed(own.value.trim()); own.value = '' }
        if ('all' in b.dataset) { $$('[data-add]', form).forEach(x => x.hidden = false); $('[data-own]', form).hidden = false; b.remove() }
        if ('repeatLast' in b.dataset) before.exercises.forEach(add)
        if ('drop' in b.dataset) b.closest('[data-ex]').remove()
        sync()
      })
      sync()
    },
    onSubmit: (fd, form) => {
      const date = fd.get('date'), rpe = +fd.get('rpe') || ''
      if (!date) { $('#form-error').textContent = 'Add the date.'; return false }
      const exercises = $$('[data-ex]', form).map(r => { const n = k => +fd.get(`x${r.dataset.ex}_${k}`) || 0; return { name: r.dataset.name, sets: n('sets'), reps: n('reps'), weight: n('weight') } }).filter(x => x.sets && x.reps)
      UI.calDay = date
      UI.calMonth = date.slice(0, 7)
      save({ ...(id ? a : {}), id: id || newId('activity'), kind: 'activity', type: 'Strength training', date, time: fd.get('time') || '', minutes: +fd.get('minutes') || 0,
        exercises, weightUnit: fd.get('unit'), rpe, intensity: rpe ? rpeIntensity(rpe) : a.intensity || '', notes: fd.get('notes').trim() })
      toast(id ? 'Lift saved' : 'Lift logged')
    },
  })
}
