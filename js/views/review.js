// Weekly review: the week filled in from your log, open coach questions, and what to work on next week.
import { S, save, saveSettings } from '../store.js'
import { loadPlan } from '../loadplan.js'
import { nextRange } from './loadplan.js'
import { $, esc, fmtDate, isoDate, parseD, hrs, pct, plural, toast, today, trunc } from '../util.js'
import { field, openSheet } from '../sheet.js'
import { fmtDist } from '../load.js'
import { logMode } from '../model.js'
import { figure, fold } from './hub.js'
import { garminButton, wireGarmin } from './garmin.js'
import { focusBlock, weekLine } from '../focus.js'
import { bring, ideas, wentOptions, workOn } from '../bring.js'
import { openCoachQs, reviewWeek, weekReview } from '../loop.js'

const moveList = list => list.length ? `<ul class="list">${list.map(m => `<li class="move-line"><span>${esc(m.tech.name)}</span><span class="muted">× ${m.n}</span></li>`).join('')}</ul>` : '<p class="small muted">None logged this week.</p>'

// The week at a glance and the one job (keep what you work on, or change it) up top; the detail folds away.
export function view() {
  // A simple log has no rolls, moves or plans to count, so those panels give way to your notes.
  const w = weekReview(), done = S.settings.reviewedWeek === w.from, detailed = logMode() === 'detailed'
  const part = (key, title, peek, body) => body ? fold('week-' + key, `<b>${title}</b><span class="small muted">${peek}</span>`, body) : ''
  const notes = notesPanel(w, detailed), qs = openCoachQs().length
  return `<div class="page-head"><div><h1>Week in review</h1><p class="lede">${fmtDate(w.from)} – ${fmtDate(w.to)}${w.back ? '' : ', so far'}. Filled in from your log; finish by keeping what you work on, or changing it.</p></div><div class="head-actions">${garminButton()}</div></div>
  <div class="stat-grid">
    <section class="panel"><h2>Training</h2><div class="figures tight">
      ${figure(`${w.sessions}<small>/${w.target}</small>`, 'sessions vs target')}
      ${figure(hrs(w.minutes[0]), 'mat hours')}
      ${figure(w.ratio == null ? w.load : pct(w.ratio), w.ratio == null ? 'training load' : 'of your 4-week load')}
      ${figure(`${fmtDist(w.runs.dist)}<small> ${w.runs.unit}</small>`, plural(w.runs.n, 'run'))}
    </div>${w.ratio > 1.4 ? '<p class="small muted">Load was well above your average. Plan an easier start to next week.</p>' : ''}${w.back || new Date().getDay() === 0 ? nextRange(loadPlan(w.back ? today() : isoDate(new Date(parseD(w.to).getTime() + 1296e5)))) : ''}</section>
    ${focusPanel(done)}
    <div class="wide">
    ${part('notes', 'From your notes', '', notes)}
    ${part('rolls', 'Rolls', w.rolls.n ? `${w.rolls.worked} worked · ${w.rolls.broke} broke down` : 'none this week', w.rolls.n || detailed ? `<section class="panel"><h2>Rolls</h2>${w.rolls.n ? `<div class="figures tight">
      ${figure(w.rolls.worked, 'worked')}${figure(w.rolls.partial, 'partly')}${figure(w.rolls.broke, 'broke down')}</div>
      ${w.causes.length ? `<p class="sub">What went wrong, as you noted it</p><div class="tags">${w.causes.map(([k, n]) => `<span class="tag bad">${esc(k)} · ${n}</span>`).join('')}</div>` : ''}`
      : '<p class="small muted">No rolls logged this week.</p>'}</section>` : '')}
    ${part('rounds', 'Positional rounds', w.rounds.tries ? `you scored ${w.rounds.wins} of ${w.rounds.tries} goes` : 'none this week', w.rounds.n ? `<section class="panel"><h2>Positional rounds</h2><div class="figures tight">
      ${figure(pct(w.rounds.wins / (w.rounds.tries || 1)), 'goes you scored')}${figure(w.rounds.wins, 'you scored')}${figure(w.rounds.losses, 'they scored')}</div>
      <p class="small muted">Per position, and the trend, in Stats → Positional rounds.</p></section>` : '')}
    ${part('moves', 'Moves', `${w.landed.length} landed · ${w.caught.length} caught by`, w.landed.length || w.caught.length || detailed ? `<section class="panel"><h2>Moves</h2><div class="trend-grid">
      <div><p class="sub">Landed</p>${moveList(w.landed)}</div><div><p class="sub">Caught by</p>${moveList(w.caught)}</div></div></section>` : '')}
    ${part('brought', 'What you brought to class', w.brought.length ? `${w.brought.filter(b => b.went === 'worked').length} of ${w.brought.length} worked` : '', w.brought.length ? `<section class="panel"><h2>What you brought to class</h2><ul class="list">${w.brought.map(b => `<li class="move-line"><span>${esc(b.text)}<span class="small muted"> ${fmtDate(b.date)}</span></span><span class="muted">${esc(wentOptions(b)[b.went])}</span></li>`).join('')}</ul></section>` : '')}
    ${part('coach', 'Questions for your coach', qs ? `${qs} open` : 'none open', coachPanel())}
    </div>
  </div>`
}

// What worked and what to fix, straight from this week's logs.
function notesPanel(w, detailed) {
  if (!w.notes.length && detailed) return ''
  const items = w.notes.flatMap(s => [s.worked && ['good', '✓', s.worked, s.date], s.struggled && ['bad', '✗', s.struggled, s.date]]).filter(Boolean)
  return `<section class="panel"><h2>From your notes</h2>${items.length
    ? `<ul class="list">${items.slice(0, 6).map(([look, mark, text, date]) => `<li><p><span class="tag ${look}">${mark}</span> ${esc(trunc(text, 140))}</p><p class="small muted">${fmtDate(date)}</p></li>`).join('')}</ul>`
    : '<p class="small muted">When you log class, jot down one thing that worked and one to fix. They collect here so you can spot what keeps coming up.</p>'}</section>`
}

function coachPanel() {
  const qs = openCoachQs()
  return `<section class="panel wide" id="coach-qs"><h2>Questions for your coach</h2>${qs.length ? `<ul class="list">${qs.map(s => `<li>
    <p>${esc(s.coachQ)}</p><p class="small muted">From ${fmtDate(s.date)}${s.coachAsked ? ' · asked, waiting on an answer' : ''}</p>
    <div class="row-actions">${s.coachAsked ? '' : `<button class="btn sm ghost" data-act="coach-asked" data-id="${s.id}">Asked it</button>`}<button class="btn sm ghost" data-act="coach-answer" data-id="${s.id}">Got an answer</button></div></li>`).join('')}</ul>`
    : '<p class="small muted">No open questions. Add one under “Think it through” when you log a session' + (logMode() === 'simple' ? ' (tap “Add more detail”)' : '') + '.</p>'}</section>`
}

let options = []
function focusPanel(done) {
  const block = focusBlock()
  options = ideas().slice(0, 5)
  return `<section class="panel wide" id="week-focus"><h2>Keep it or change it</h2>
    <button class="dojo-row" data-act="tab" data-view="focus"><span><b>${block ? esc(block.name) : 'Pick one position to stay with'}</b><span class="small muted">${block ? weekLine(block) : 'What you work on follows it for a few weeks'}</span></span><span aria-hidden="true">›</span></button>
    ${options.length ? `<div class="focus-pick">${options.map((f, i) => `<label class="focus-opt"><input type="radio" name="wf" value="${i}" ${i === 0 ? 'checked' : ''}><span><b>${esc(f.text)}</b><small>${i ? esc(f.why) : `What you’re working on now. ${esc(bring().why)}`}</small></span></label>`).join('')}</div>` : ''}
    <label class="field" style="margin-top:10px"><span class="field-label">${options.length ? 'Or in your own words' : 'One thing to work on'}</span><input type="text" id="wf-own" placeholder="Win the grip fight before engaging"></label>
    <div class="row-actions"><button class="btn" data-act="set-week-focus">${done ? 'Save' : 'Save and finish review'}</button></div>
    ${done && S.settings.lastBackup !== today() ? `<div class="callout"><p><strong>Review done.</strong> Back up while you’re here, so a lost phone costs you a week at most.</p><div class="row-actions"><button class="btn sm" data-act="export">Back up now</button></div></div>` : ''}
  </section>`
}

export function mount(root) {
  wireGarmin(root)
  // Typing your own focus clears the picked idea, so it's clear which one gets saved.
  $('#wf-own', root)?.addEventListener('input', e => { if (e.target.value.trim()) root.querySelectorAll('[name=wf]').forEach(r => r.checked = false) })
}

export const actions = {
  'set-week-focus': () => {
    const own = $('#wf-own').value.trim(), i = +(document.querySelector('[name=wf]:checked')?.value ?? -1), f = own ? { text: own } : options[i]
    if (!f) { toast('Pick one or write your own.'); return false }
    // Keeping what leads changes nothing, so it still moves on by itself when it's done.
    saveSettings({ ...(own || i ? workOn(f) : {}), reviewedWeek: reviewWeek().from })
    toast(own || i ? 'Saved. Every screen follows it.' : 'Kept. Every screen follows it.')
  },
  'coach-answer': el => {
    const s = S.session.find(x => x.id === el.dataset.id)
    if (!s) return
    openSheet('Coach’s answer', `<p>${esc(s.coachQ)}</p>
      ${field('What they said (optional)', `<textarea name="answer" id="ca-text" rows="3" placeholder="The short version, so you remember it">${esc(s.coachA || '')}</textarea>`)}`, {
      submitLabel: 'Mark answered',
      onSubmit: fd => { save({ ...s, coachAsked: true, coachAnswered: true, coachA: fd.get('answer').trim() }); toast('Answer saved with the session') },
    })
    return false
  },
}
