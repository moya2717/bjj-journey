// The BJJ card on Home: the one thing to bring to your next class, and how hard to go. Plus your races.
import { S, save } from '../store.js'
import { $, byDateAsc, esc, fmtDate, newId, parseD, plural, toast, today } from '../util.js'
import { field, openSheet, radioChips } from '../sheet.js'
import { nextPlan, todaysFocus } from '../loop.js'
import { RACES, nextRace, races, suggestion } from '../today.js'
import { activeInjuries, duration, injuryName } from '../body.js'
import { coachTip } from './classnotes.js'

// Ashigaru Mode puts its own head on the card.
export function bjjCard(head = '') {
  const s = suggestion(), plan = nextPlan(), idea = plan ? { ...plan, why: 'You planned this one' } : todaysFocus()[0]
  return `<section class="today ${head && 'samurai'} ${s.kind}" aria-labelledby="today-h">${head}
    <div class="history-head"><p class="w-lbl">Bring to your next class</p>${nextEvent()}</div>
    ${idea ? `<div><h2 id="today-h">${esc(idea.text)}</h2><p class="small muted">${esc(idea.why)}</p></div>${coachTip(idea)}` : '<h2 id="today-h">One thing to fix</h2><p class="small muted">Answer the questions after class, and what you want to fix waits for you here.</p>'}
    <p class="today-try ${s.kind}"><b>${esc(s.title)}.</b> ${esc(s.why)}</p>
    ${hurtLine()}
    <button class="card-link" data-act="tab" data-view="focus">Your focus and other ideas</button>
  </section>`
}

export function hurtLine() {
  const hurt = activeInjuries()
  return hurt.length ? `<button class="hurt-line" data-act="tab" data-view="injuries"><b>${hurt.length === 1 ? 'Active injury' : `${hurt.length} active injuries`}</b> ${esc(hurt.slice(0, 2).map(i => `${injuryName(i)}, ${duration(i).toLowerCase()}`).join('; '))}</button>` : ''
}

const raceName = r => r.name || r.distance
const away = r => { const n = Math.round((parseD(r.date) - parseD(today())) / 864e5); return n ? `in ${plural(n, 'day')}` : 'today' }

// The next race or tournament, whichever comes first. Add one from Profile: Running or Compete.
function nextEvent() {
  const race = nextRace(), event = [...S.profile.tournaments].sort(byDateAsc).find(t => t.date >= today())
  if (event && (!race || event.date < race.date)) return `<button class="card-link" data-act="tab" data-view="compete">${esc(event.name)} ${away(event)}</button>`
  return race ? `<button class="card-link" data-act="edit-race" data-id="${race.id}">${esc(raceName(race))} ${away(race)}</button>` : '<button class="card-link" data-act="new-race">Add a race</button>'
}

// In the Running screen: every race you've added.
export function racesList() {
  const list = [...races()].sort(byDateAsc)
  return `<div class="history-head" style="margin-top:14px"><h3>Races</h3><button class="btn sm ghost" data-act="new-race">Add a race</button></div>
    ${list.length ? `<ul class="list run-list">${list.map(r => `<li><button class="run-row race-row" data-act="edit-race" data-id="${r.id}"><span class="run-date">${fmtDate(r.date)}</span><span>${esc(raceName(r))}</span><span class="muted">${r.date >= today() ? away(r) : 'done'}</span></button></li>`).join('')}</ul>`
      : '<p class="small muted">Add a race date, and BJJ goes lighter in the last days before it.</p>'}`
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
  // How you slept and your energy, from Home's question. Saved for today only.
  'checkin': el => {
    const c = S.settings.checkin?.date === today() ? S.settings.checkin : { date: today() }, k = el.dataset.k
    save({ ...S.settings, checkin: { ...c, [k]: c[k] === el.dataset.v ? '' : el.dataset.v } })
  },
}
