// The card at the top of Home: today's suggestion, one thing to try, and how you feel. Plus your races.
import { S, save } from '../store.js'
import { $, byDateAsc, cap, esc, fmtDate, newId, parseD, plural, toast, today } from '../util.js'
import { field, openSheet, radioChips } from '../sheet.js'
import { runs } from '../load.js'
import { TAG_LABELS, latestTags } from '../loop.js'
import { thisWeek } from '../scenarios.js'
import { RACES, nextRace, races, suggestion } from '../today.js'
import { fold } from './hub.js'
import { garminButton } from './garmin.js'

export function todayCard() {
  const s = suggestion(), t = latestTags(), checked = t.from === 'check-in'
  const button = {
    class: '<button class="btn sm" data-act="new-session">Log class</button>', start: '<button class="btn sm" data-act="new-session">Log class</button>',
    run: '<button class="btn sm" data-act="new-run">Log run</button>', done: '<button class="btn sm ghost" data-act="new-thought">Write a thought</button>',
    rest: thisWeek().left.length ? '<button class="btn sm ghost" data-act="tab" data-view="study">Think through a roll instead</button>' : '',
  }[s.kind] || ''
  return `<section class="today ${s.kind}" aria-labelledby="today-h">
    <div class="history-head"><p class="w-lbl">Today</p>${raceLine()}</div>
    <h2 id="today-h">${esc(s.title)}</h2>
    <p>${esc(s.why)}</p>
    ${s.tryThis ? `<p class="today-try"><b>Try:</b> ${esc(s.tryThis)}</p>` : ''}
    ${s.also ? `<p class="small muted">${esc(s.also)}</p>` : ''}
    ${s.kind === 'done' || runs().length ? '' : '<p class="small muted">Runs count here too, once they’re in.</p>'}
    <div class="row-actions">${button}${s.kind === 'start' || !runs().length ? garminButton() : ''}</div>
    ${fold('checkin', `<span>${checked ? `Sleep ${TAG_LABELS.sleep[t.sleep]?.toLowerCase() || 'not set'}, energy ${TAG_LABELS.energy[t.energy]?.toLowerCase() || 'not set'}` : 'How do you feel today?'}</span>`, checkin())}
  </section>`
}

// Sleep and energy, a tap each. They change today's suggestion.
export function checkin() {
  const t = latestTags(), checked = t.from === 'check-in'
  return `<div class="checkin">${Object.entries(TAG_LABELS).map(([k, opts]) => `<div class="checkin-row"><span class="small muted">${cap(k)}</span>${Object.entries(opts).map(([v, l]) => `<button class="pill" data-act="checkin" data-k="${k}" data-v="${v}" aria-pressed="${checked && t[k] === v}">${l}</button>`).join('')}</div>`).join('')}
    <p class="small muted">A suggestion from your log, not medical advice. Your body and your coach come first.</p></div>`
}

const raceName = r => r.name || r.distance
const away = r => { const n = Math.round((parseD(r.date) - parseD(today())) / 864e5); return n ? `in ${plural(n, 'day')}` : 'today' }

function raceLine() {
  const r = nextRace()
  return r ? `<button class="card-link" data-act="edit-race" data-id="${r.id}">${esc(raceName(r))} ${away(r)}</button>` : runs().length ? '<button class="card-link" data-act="new-race">Add a race</button>' : ''
}

// In the Running screen: every race you've added.
export function racesList() {
  const list = [...races()].sort(byDateAsc)
  return `<div class="history-head" style="margin-top:14px"><h3>Races</h3><button class="btn sm ghost" data-act="new-race">Add a race</button></div>
    ${list.length ? `<ul class="list run-list">${list.map(r => `<li><button class="run-row race-row" data-act="edit-race" data-id="${r.id}"><span class="run-date">${fmtDate(r.date)}</span><span>${esc(raceName(r))}</span><span class="muted">${r.date >= today() ? away(r) : 'done'}</span></button></li>`).join('')}</ul>`
      : '<p class="small muted">Add a race date, and Home eases you into it and out of it.</p>'}`
}

function raceForm(id) {
  const r = id ? races().find(x => x.id === id) : { distance: '10K', date: '', name: '' }
  if (!r) return
  const keep = list => save({ ...S.settings, races: list })
  openSheet(id ? 'Edit race' : 'Add a race', `
    <fieldset><legend>Distance</legend>${radioChips('distance', RACES, r.distance)}</fieldset>
    ${field('Date', `<input type="date" name="date" value="${esc(r.date)}" required>`)}
    ${field('Name (optional)', `<input type="text" name="name" value="${esc(r.name)}" placeholder="Spring 10K">`)}
    <p class="form-error" id="form-error"></p>`, {
    submitLabel: id ? 'Save' : 'Add race',
    onDelete: id ? () => keep(races().filter(x => x.id !== id)) : null,
    onSubmit: fd => {
      if (!fd.get('date')) { $('#form-error').textContent = 'Add the date.'; return false }
      keep([...races().filter(x => x.id !== id), { id: id || newId('race'), distance: fd.get('distance'), date: fd.get('date'), name: fd.get('name').trim() }])
      toast(id ? 'Race saved' : 'Race added')
    },
  })
}

export const actions = {
  'new-race': () => raceForm(),
  'edit-race': el => raceForm(el.dataset.id),
  // Tap again to clear. Saved for today only.
  'checkin': el => {
    const c = S.settings.checkin?.date === today() ? S.settings.checkin : { date: today() }, k = el.dataset.k
    save({ ...S.settings, checkin: { ...c, [k]: c[k] === el.dataset.v ? '' : el.dataset.v } })
  },
}
