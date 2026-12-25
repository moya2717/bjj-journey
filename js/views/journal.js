import { S, save, saveMany, saveSettings, remove } from '../store.js'
import { UI } from '../ui.js'
import { ACTIVITY_TYPES, AREAS, ENERGY, FEELS, PROMPTS, RESULTS, SESSION_TYPES, SLEEP, promptFor } from '../vocab.js'
import { $, $$, byDateDesc, cap, esc, fmtDateLong, fmtTime, hrs, isoDate, monthLabel, newId, parseD, plural, posRole, shiftMonth, sum, toast, today, uniq, weekStart, ym } from '../util.js'
import { ask, askOneByOne, field, selectEl, chipsEl, focusPicker, radioChips, stepper, techSelect, openSheet, wireUntoggle } from '../sheet.js'
import { rollFlow } from '../picker.js'
import { noteMovesBox, readNoteMoves, wireNoteMoves, withoutNote } from '../notemoves.js'
import { hasDetail, logMode, rollMoves, roundResults, stoppedMoves, techById } from '../model.js'
import { heatLevel } from '../charts.js'
import { addPhotos, removePhotos, hydratePhotos, openViewer, photoURL } from '../photos.js'
import { movesUsed, partnerDatalist } from './rolls.js'
import { readTell, resultChips, tellFields, tellSteps, unchecked, wireTell } from '../tell.js'
import { partnerLinker } from '../partners.js'
import { newRound, readRound, roundMini, roundProblem, roundRow, wireRounds } from './rounds.js'
import { activeInjuries, activeOn, injuriesOf, injuryName } from '../body.js'
import { liftForm, liftLines } from './lifts.js'
import { distUnit, fmtClock, isLift, isRun, paceOf, rpeIntensity } from '../load.js'
import { latestTags } from '../loop.js'
import { RATED, broughtTo, quote, wentOptions } from '../bring.js'
import { RATINGS, focusBlock, focusGoal, rated } from '../focus.js'
import { forgetGarmin, garminFacts } from '../garmin.js'
import { lessonsFor } from '../classnotes.js'
import { lessonLink } from './classnotes.js'
import { walkFlow } from './recall.js'
import { taught } from '../recall.js'

// ---------- Calendar ----------

export function view() {
  return `<div class="page-head"><div><h1>Journal</h1><p class="lede">Every training day on the calendar. Tap a day to see or add what happened.</p></div>
</div>
    <div class="filters"><label class="field search"><span class="field-label">Search your notes</span><input type="search" id="journal-search" value="${esc(UI.journalQ)}" placeholder="Try “underhook” or “mount”"></label></div>
    <div id="journal-body">${UI.journalQ.trim() ? searchResults() : calendar() + dayPanel()}</div>
    <button class="dojo-row" data-act="tab" data-view="review"><span><b>Week in review</b><span class="small muted">Your week from your log, and what to work on next</span></span><span aria-hidden="true">›</span></button>`
}

export function mount(root) {
  $('#journal-search')?.addEventListener('input', e => {
    UI.journalQ = e.target.value
    $('#journal-body').innerHTML = UI.journalQ.trim() ? searchResults() : calendar() + dayPanel()
    hydratePhotos(root)
  })
  hydratePhotos(root)
}

function calendar() {
  const [y, m] = UI.calMonth.split('-').map(Number)
  const first = new Date(y, m - 1, 1), start = weekStart(first)
  const monthSessions = S.session.filter(s => s.date.startsWith(UI.calMonth))
  const photoCount = sum(monthSessions, s => (s.photos || []).length)
  const otherMinutes = sum(S.activity.filter(a => a.date.startsWith(UI.calMonth)), 'minutes')
  const cells = []
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(d.getDate() + i)
    if (i >= 35 && d.getMonth() !== m - 1) break
    cells.push(dayCell(d, d.getMonth() === m - 1))
  }
  return `<section class="panel">
    <div class="cal-head">
      <div class="month-nav"><button class="icon-btn" data-act="cal-month" data-d="-1" aria-label="Previous month">‹</button><h2>${monthLabel(UI.calMonth)}</h2><button class="icon-btn" data-act="cal-month" data-d="1" aria-label="Next month">›</button></div>
      <p class="cal-summary">${plural(monthSessions.length, 'session')} · ${hrs(sum(monthSessions, 'minutes'))} mat hrs${otherMinutes ? ` · ${hrs(otherMinutes)} hrs other` : ''}${photoCount ? ` · ${plural(photoCount, 'photo')}` : ''}${UI.calMonth !== ym(new Date()) ? ` · <button class="link" data-act="cal-today">Today</button>` : ''}</p>
    </div>
    <div class="cal" role="grid" aria-label="${monthLabel(UI.calMonth)}">
      ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="cal-dow" aria-hidden="true">${d}</div>`).join('')}
      ${cells.join('')}
    </div></section>`
}

function dayCell(d, inMonth) {
  if (!inMonth) return '<div class="cal-day out" aria-hidden="true"></div>'
  const key = isoDate(d)
  const sessions = S.session.filter(s => s.date === key), rolls = S.roll.filter(r => r.date === key)
  const activities = S.activity.filter(a => a.date === key)
  const photo = sessions.flatMap(s => s.photos || [])[0]
  const minutes = sum(sessions, 'minutes')
  const label = `${fmtDateLong(key)}: ${[sessions.length && plural(sessions.length, 'session') + `, ${minutes} min`, activities.length && plural(activities.length, 'other activity', 'other activities')].filter(Boolean).join(', ') || 'nothing logged'}`
  return `<button class="cal-day l${photo ? 0 : heatLevel(minutes)} ${key === today() ? 'today' : ''}" data-act="cal-day" data-date="${key}" aria-pressed="${key === UI.calDay}" aria-label="${esc(label)}">
    ${photo ? `<img data-photo="${photo}" alt="">` : ''}
    <span class="cal-n">${d.getDate()}</span>
    <span class="cal-dots">${sessions.map(() => '<i></i>').join('')}${activities.map(() => '<i class="act"></i>').join('')}${rolls.filter(r => r.result === 'broke').slice(0, 3).map(() => '<i class="broke"></i>').join('')}</span>
  </button>`
}

function dayPanel() {
  const byTime = (a, b) => (a.time || '99').localeCompare(b.time || '99')
  const sessions = S.session.filter(s => s.date === UI.calDay).sort(byTime)
  const activities = S.activity.filter(a => a.date === UI.calDay).sort(byTime)
  const studies = S.study.filter(v => v.date === UI.calDay)
  const looseRolls = S.roll.filter(r => r.date === UI.calDay && !sessions.some(s => s.id === r.sessionId))
  const looseRounds = S.round.filter(g => g.date === UI.calDay && !sessions.some(s => s.id === g.sessionId))
  return `<div class="day-panel">
    <div class="day-head"><h2>${fmtDateLong(UI.calDay)}</h2><div class="head-actions"><button class="btn sm" data-act="log" data-date="${UI.calDay}">+ Log</button></div></div>
    ${sessions.length || activities.length || studies.length
      ? [...sessions.map(s => [s.time, entryCard(s)]), ...activities.map(a => [a.time, activityCard(a)]), ...studies.map(v => ['99', studyMini(v)])].sort((a, b) => (a[0] || '99').localeCompare(b[0] || '99')).map(x => x[1]).join('')
      : `<p class="muted">Nothing logged on this day.</p>`}
    ${looseRolls.length ? `<section class="panel"><h3>Roll notes</h3>${looseRolls.map(rollMini).join('')}</section>` : ''}
    ${looseRounds.length ? `<section class="panel"><h3>Positional rounds</h3><div class="log-rolls">${looseRounds.map(g => roundMini(g)).join('')}</div></section>` : ''}
  </div>`
}

function searchResults() {
  const q = UI.journalQ.trim().toLowerCase()
  const text = s => [s.worked, s.struggled, s.lesson, s.plan, s.brought?.went && s.brought.text, s.reflectA, s.coachQ, s.notes, s.type, (s.focus || []).join(' '), (s.drilled || []).map(id => techById(id)?.name).join(' ')].join(' ').toLowerCase()
  const hits = [...S.session].sort(byDateDesc).filter(s => text(s).includes(q))
  return hits.length ? `<div class="stack">${hits.map(entryCard).join('')}</div>` : `<p class="muted">No sessions mention “${esc(UI.journalQ)}”.</p>`
}

// Long notes show three lines and a "more" that opens the rest, no script needed.
let clamps = 0
const clamp = (text, n = 200) => text.length <= n ? esc(text)
  : `<span class="clamp"><input type="checkbox" id="clamp${++clamps}" class="clamp-tog"><span class="clamp-text">${esc(text)}</span><label for="clamp${clamps}" class="link small">more</label></span>`

const rollMini = r => `<div class="log-roll ${esc(r.result)}">
  <div class="log-roll-head"><span><b>${r.round ? `Round ${r.round}` : r.chain?.length ? 'Roll' : posRole(r.position, r.role)}</b>${r.round && r.position && !r.chain?.length ? ` <span class="small muted">${posRole(r.position, r.role)}</span>` : ''}${r.partner ? ` <span class="small muted">with ${esc(r.partner)}</span>` : ''}</span>
    <span class="result ${esc(r.result)}">${esc(RESULTS[r.result]?.label || '')}</span><button class="mini" data-act="edit-roll" data-id="${r.id}">Edit</button></div>
  ${rollFlow(r)}${movesUsed({ ...r, moves: r.chain?.length ? r.moves : [...rollMoves(r), ...stoppedMoves(r)] })}
  ${r.what ? `<p class="small log-what">${clamp(r.what, 140)}</p>` : ''}
</div>`

// Results at a glance: how every round went, and how many moves landed or got you.
function rollSummary(rolls, taps) {
  const went = [...taps.filter(Boolean), ...rolls.filter(r => !r.round).map(r => r.result)], count = k => went.filter(x => x === k).length, moves = rolls.flatMap(rollMoves)
  const landed = moves.filter(m => m.outcome === 'landed').length, caught = moves.filter(m => m.outcome === 'caughtBy').length
  return `<div class="tags sum-chips"><span class="tag">${plural(went.length, went.length > rolls.length ? 'round' : 'roll')}</span>${[['worked', 'good'], ['partial', 'mid'], ['broke', 'bad']].map(([k, c]) => count(k) ? `<span class="tag ${c}">${count(k)} ${RESULTS[k].label.toLowerCase()}</span>` : '').join('')}${landed ? `<span class="tag good">${plural(landed, 'move')} landed</span>` : ''}${caught ? `<span class="tag bad">Caught ${caught}×</span>` : ''}</div>`
}

// How what you brought went, and on older entries the plan they had instead.
const broughtLine = ({ brought: b, plan, planHit }) => b?.went ? `<p class="log-plan"><span class="tag pos">Brought</span> ${esc(b.text)} <span class="tag ${WENT_LOOK[b.went]}">${esc(wentOptions(b)[b.went])}</span></p>`
  : plan ? `<p class="log-plan"><span class="tag pos">Plan</span> ${esc(plan)}${planHit ? ` <span class="tag ${PLAN_LOOK[planHit] || ''}">${esc(planHit)}</span>` : ''}</p>` : ''
const WENT_LOOK = { worked: 'good', partly: 'mid', not: 'bad', untried: '' }
const PLAN_LOOK = { 'Stuck to it': 'good', 'Partly': 'mid', 'Went another way': 'bad' }

// A training day as one card: the photos up top, the facts at a glance, each roll as a flow of moves.
const garminLine = x => x.garmin ? `<p class="small muted">Garmin${garminFacts(x) ? ': ' + esc(garminFacts(x)) : ''}</p>` : ''

function entryCard(s) {
  const d = parseD(s.date), rolls = S.roll.filter(r => r.sessionId === s.id).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
  const games = S.round.filter(g => g.sessionId === s.id).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
  const drilled = (s.drilled || []).map(techById).filter(Boolean), photos = s.photos || [], taps = roundResults(s)
  const reps = (s.reps || []).filter(r => r.count && techById(r.techId))
  const facts = [s.minutes && s.minutes + ' min', +s.rounds && plural(+s.rounds, 'round'), s.rpe && `effort ${s.rpe}/10`, s.feel && 'felt ' + s.feel.toLowerCase()].filter(Boolean)
  const body = [s.energy && `Energy ${ENERGY[s.energy].toLowerCase()}`, s.sleep && `Sleep ${SLEEP[s.sleep].toLowerCase()}`].filter(Boolean)
  const notes = [['Worked', s.worked], ['Went wrong', s.struggled], ['Lesson', s.lesson], ['Notes', s.notes]].filter(x => x[1])
  return `<article class="entry log-card">
    ${photos.length ? `<button class="log-hero" data-act="view-photo" data-session="${s.id}" data-i="0" aria-label="Open photos"><img data-photo="${photos[0]}" alt="Training photo">${photos.length > 1 ? `<span class="photo-count">${photos.length} photos</span>` : ''}</button>
      ${photos.length > 1 ? `<div class="log-strip">${photos.slice(1).map((id, i) => `<button data-act="view-photo" data-session="${s.id}" data-i="${i + 1}" aria-label="Open photo ${i + 2}"><img data-photo="${id}" alt=""></button>`).join('')}</div>` : ''}` : ''}
    <div class="log-body">
      <div class="log-head">${dateBlock(d)}
        <div style="min-width:0"><h3>${esc(s.type)}${s.time ? ` <span class="entry-time">${fmtTime(s.time)}</span>` : ''}</h3><p class="entry-meta">${esc(cap(facts.join(' · ')))}</p>${garminLine(s)}</div></div>
      ${body.length || injuriesOf(s).length ? `<div class="tags">${body.map(b => `<span class="tag">${esc(b)}</span>`).join('')}${injuriesOf(s).map(i => `<span class="tag bad">Around ${esc(injuryName(i).toLowerCase())}</span>`).join('')}</div>` : ''}
      ${broughtLine(s)}
      ${games.length ? `<div class="log-rolls">${games.map(g => roundMini(g)).join('')}</div>` : ''}
      ${rolls.length || taps.some(Boolean) ? `<div class="log-rolls">${rollSummary(rolls, taps)}${rolls.map(rollMini).join('')}</div>` : ''}
      ${(s.walks || []).map(walkFlow).join('')}
      ${(s.focus || []).length || drilled.length ? `<div class="tags">${(s.focus || []).map(p => `<span class="tag pos">${esc(p)}</span>`).join('')}${drilled.map(t => `<span class="tag">${esc(t.name)}</span>`).join('')}</div>` : ''}
      ${lessonsFor(s.drilled || []).length ? `<p class="small">Go over it: ${lessonsFor(s.drilled).map(l => lessonLink(l)).join(' · ')}</p>` : ''}
      ${reps.length ? `<p class="small">Reps: ${reps.map(r => `${r.count} × ${esc(techById(r.techId).name.toLowerCase())}`).join(', ')}</p>` : ''}
      ${(s.wentWell || []).length || (s.trouble || []).length ? `<div class="tags">${(s.wentWell || []).map(a => `<span class="tag good">✓ ${esc(a)}</span>`).join('')}${(s.trouble || []).map(a => `<span class="tag bad">✗ ${esc(a)}</span>`).join('')}</div>` : ''}
      ${notes.length ? `<dl class="refl">${notes.map(([k, v]) => `<dt>${k}</dt><dd>${clamp(v)}</dd>`).join('')}</dl>` : ''}
      ${s.reflectA ? `<p class="prompt-q">${esc(s.reflectQ)}</p><p class="small" style="max-width:70ch">${clamp(s.reflectA)}</p>` : ''}
      ${s.coachQ ? `<p class="coach-q"><span class="tag pos">Ask coach</span> ${esc(s.coachQ)}${s.coachAnswered ? ' <span class="small muted">(answered)</span>' : s.coachAsked ? ' <span class="small muted">(asked)</span>' : ''}</p>${s.coachA ? `<p class="small" style="max-width:70ch">${clamp(s.coachA)}</p>` : ''}` : ''}
      <div class="row-actions">
        <button class="btn sm ghost" data-act="new-roll" data-session="${s.id}">Tell me about a round</button>
        <button class="btn sm ghost" data-act="new-round" data-session="${s.id}">Add a positional round</button>
        ${drilled.length || !taught(s) ? '' : `<button class="btn sm ghost" data-act="recall" data-id="${s.id}">Tap what you drilled</button>`}
        <button class="btn sm ghost" data-act="edit-session" data-id="${s.id}">Edit</button>
      </div>
    </div></article>`
}

// Classes start on the quarter hour, so the class time is a list of 15-minute slots. iOS ignores
// step on its time wheel. A time saved off the grid (from an import) stays as its own option.
const SLOTS = Array.from({ length: 96 }, (_, i) => `${String(i / 4 | 0).padStart(2, '0')}:${String(i % 4 * 15).padStart(2, '0')}`)
const classTime = value => selectEl('time', [{ value: '', label: 'Not set' }, ...uniq([...SLOTS, value].filter(Boolean)).sort().map(t => ({ value: t, label: fmtTime(t) }))], value, 'id="s-time"')

// ---------- Session form: the session, its drills, its rolls and photos on one screen ----------
// The basics and a note come first, rolls last. Simple mode folds everything past the note into one
// "Add more detail"; Detailed lays it all open. Both are the same form, so switching keeps what you typed.

// Energy, sleep and injuries: optional one-tap tags that the Stats insights compare roll results across.
const tagChips = (name, options, value) => `<div class="chips">${Object.entries(options).map(([v, l]) => `<label class="chip"><input type="radio" name="${name}" value="${v}" ${v === value ? 'checked' : ''} data-untoggle><span>${l}</span></label>`).join('')}</div>`

function bodyCheck(s) {
  const tagged = injuriesOf(s)
  const hurt = [...new Map([...tagged, ...activeOn(s.date), ...activeInjuries()].map(i => [i.id, i])).values()]
  return `<div class="session-tags">
    <fieldset><legend>Energy</legend>${tagChips('energy', ENERGY, s.energy || '')}</fieldset>
    <fieldset><legend>Sleep</legend>${tagChips('sleep', SLEEP, s.sleep || '')}</fieldset>
    ${hurt.length ? `<fieldset><legend>Injury</legend>
      <div class="chips"><label class="chip"><input type="checkbox" name="aroundInjury" value="1" data-around ${tagged.length ? 'checked' : ''}><span>Training around an injury</span></label></div>
      <div class="chips" data-injury-pick ${tagged.length ? '' : 'hidden'} style="margin-top:6px">${hurt.map(i => `<label class="chip"><input type="checkbox" name="injuryIds" value="${i.id}" ${!tagged.length || tagged.includes(i) ? 'checked' : ''}><span>${esc(injuryName(i))}</span></label>`).join('')}</div>
    </fieldset>` : ''}
  </div>`
}

function wireBodyCheck(form) {
  wireUntoggle(form)
  $('[data-around]', form)?.addEventListener('change', e => { $('[data-injury-pick]', form).hidden = !e.target.checked })
}

// How what Home said to bring went. One tap, on the first screen where you write, so it never adds one.
const wentAsk = b => b ? `<fieldset><legend>${esc(quote(b))}: how did it go? <span class="hint">What Home said to bring</span></legend>${tagChips('went', wentOptions(b), b.went)}</fieldset>` : ''

const step = (n, title, body) => `<section class="form-step"><h3 class="step-title"><span class="step-n" aria-hidden="true">${n}</span>${title}</h3>${body}</section>`

function howItWent(s) {
  return `<fieldset><legend>How did your body feel?</legend>${radioChips('feel', FEELS, s.feel || '')}</fieldset>
    ${ask('went-well', `<fieldset><legend>What went well? <span class="hint">Pick any</span></legend>${chipsEl('wentWell', AREAS, s.wentWell || [])}</fieldset>`)}
    ${ask('trouble', `<fieldset><legend>What gave you trouble? <span class="hint">Pick any</span></legend>${chipsEl('trouble', AREAS, s.trouble || [])}</fieldset>`)}
    ${field('Lesson to keep', `<textarea name="lesson" id="f-lesson" rows="2" placeholder="One sentence you want to remember">${esc(s.lesson || '')}</textarea>`)}`
}

// The question after class. With a focus it asks about this week's objective, right under your note,
// and one tap rates it; otherwise it waits with the other reflections.
function question(s, about) {
  const text = about ? `“${about.goal.text}”: how did it go?` : s.reflectQ || promptFor(s.date || today())
  return `<div class="prompt-box">
      <div class="prompt-head"><span class="small muted">${about ? `Your focus: ${esc(about.name.toLowerCase())}` : 'Something to think about'}</span><button type="button" class="link small" data-new-prompt>Different question</button></div>
      <p class="q-text" data-prompt-text>${esc(text)}</p><input type="hidden" name="reflectQ" value="${esc(text)}">
      ${about ? `<div data-focus-rate>${tagChips('focusRate', RATINGS, '')}</div>` : ''}
      <textarea name="reflectA" id="f-reflect" rows="${about ? 2 : 3}" aria-label="Your answer" placeholder="${about ? 'What you noticed (optional)' : 'Take a minute with this one'}">${esc(s.reflectA || '')}</textarea>
    </div>`
}

function thinkItThrough(s, about) {
  return `${about ? '' : question(s)}
    ${field('Question for your coach', `<input type="text" name="coachQ" id="f-coach" value="${esc(s.coachQ || '')}" placeholder="How do I stop the knee shield coming back?">`)}`
}

// The note comes first: it's the one thing every log needs. Simple mode keeps the copy jargon-free.
function noteStep(s, simple) {
  // Older entries kept longer notes here, so those stay in a textarea and keep their line breaks.
  const line = (name, value, hint) => (value || '').includes('\n')
    ? `<textarea name="${name}" id="f-${name}" rows="3">${esc(value)}</textarea>`
    : `<input type="text" name="${name}" id="f-${name}" value="${esc(value || '')}" placeholder="${hint}">`
  return `${ask('note', `${field('How was class? What did you learn?', `<textarea name="notes" id="f-notes" rows="4" placeholder="${simple ? 'We worked on escaping when someone is on top of you. I got stuck a lot, but my partner showed me how to bridge.' : 'What class covered, how the rolls went, ideas to try'}">${esc(s.notes || '')}</textarea>`)}
    ${noteMovesBox()}`)}
    <div class="grid2">
      ${ask('worked', field('What worked?', line('worked', s.worked, simple ? 'Keeping my elbows tight' : 'Framing early on bottom')))}
      ${ask('fix', field('What do you want to fix?', line('struggled', s.struggled, simple ? 'I held my breath and got tired' : 'Let them flatten me out')))}
    </div>`
}

function repRow(i, rep = { techId: 'c:shrimp', count: '' }) {
  return `<div class="rep-row" data-rep="${i}">${techSelect(`rep${i}_tech`, rep.techId, { empty: 'Pick a move', extra: 'aria-label="Move"' })}
    <input type="number" name="rep${i}_count" min="0" max="10000" inputmode="numeric" value="${esc(rep.count)}" placeholder="Reps" aria-label="Reps">
    <button type="button" class="mini" data-remove-row>Remove</button></div>`
}

// ---------- Your rounds: one tap each, then a few questions about the ones you pick ----------

const roundTap = (i, result) => `<div class="tap-round" data-tap="${i}" role="group" aria-label="Round ${i + 1}"><span>Round ${i + 1}</span>${resultChips(`r${i}_result`, result)}</div>`

function toldRound(i, hint, result) {
  const t = tellFields(`r${i}_`, { result }, { it: `round ${i + 1}`, hint, went: resultChips(`r${i}_went`, result) })
  return `<div class="ql-roll" data-row="${i}"><div class="ql-roll-head"><h3>Round ${i + 1}</h3><button type="button" class="mini" data-remove-row>Remove</button></div>
    ${t.moves}${t.went}${t.rest}${t.who}${t.where}${t.why}${t.next}${ask(`r${i}_again`, '<button type="button" class="link small" data-again>Tell me about another round</button>')}${t.more}</div>`
}

// The rows follow the number of rounds you set, the question about the best one follows your taps.
function wireYourRounds(form, { hint, usual, done, goTo }) {
  const taps = $('#s-taps', form), told = $('#s-rolls', form), pick = $('[data-pick]', form), number = form.elements.rounds
  const rounds = () => $$('[data-tap]', taps).map(t => +t.dataset.tap).filter(i => !done.includes(i + 1)), rated = () => $$('[data-tap]', taps).filter(t => $('input:checked', t)).map(t => +t.dataset.tap)
  const picks = () => {
    const all = rounds(), on = $$('[data-row]', told).map(r => +r.dataset.row)
    pick.hidden = !all.length
    $('[data-picks]', pick).innerHTML = all.map(i => `<button type="button" class="pick-chip" data-tell="${i}" aria-label="Tell about round ${i + 1}" aria-pressed="${on.includes(i)}">${i + 1}${on.includes(i) ? ' ✓' : ''}</button>`).join('')
  }
  const rows = (wanted = +number.value) => {
    const n = Math.min(40, Math.max(wanted, ...rated().map(i => i + 1))), now = $$('[data-tap]', taps)
    now.slice(n).forEach(t => t.remove())
    for (let i = now.length; i < n; i++) taps.insertAdjacentHTML('beforeend', roundTap(i))
    picks()
  }
  number.addEventListener('input', () => rows())
  taps.addEventListener('change', picks)
  $('[data-one-more]', form).addEventListener('click', () => { number.value = $$('[data-tap]', taps).length + 1; rows() })
  form.addEventListener('click', e => {
    const tell = e.target.closest('[data-tell]')
    if (e.target.closest('[data-again]')) goTo('rounds')
    if (!tell) return
    const i = +tell.dataset.tell
    if (!$(`[data-row="${i}"]`, told)) {
      told.insertAdjacentHTML('beforeend', toldRound(i, hint, form.elements[`r${i}_result`].value))
      $(`[data-told="r${i}_"]`, told).dispatchEvent(new Event('told', { bubbles: true }))
      picks()
    }
    goTo(`r${i}_moves`)
  })
  rows(+number.value || usual)
  return { picks, left: () => rounds().some(i => !$(`[data-row="${i}"]`, told)) }
}

export const effortPicker = rpe => `<fieldset><legend>How hard was it, 1 to 10? <span class="hint">1 is a walk, 10 is all-out</span></legend>${radioChips('rpe', RPE, String(rpe || ''))}</fieldset>`

// Class, one question at a time: what it was, how hard, your rounds, then what you'll want to remember. The
// rounds you tell about ask their own questions, and those already cover what worked or what to fix.
function classQuestions(form, left) {
  const rows = $$('[data-row]', form).map(row => +row.dataset.row), went = i => form.elements[`r${i}_result`]?.value
  const told = rows.flatMap((i, j) => {
    const steps = tellSteps(form, `r${i}_`)
    if (left() && j === rows.length - 1) steps.at(-1).push(`r${i}_again`)
    return steps
  })
  const writing = [...(rows.some(i => went(i) === 'worked') ? [] : [['worked', 'went-well']]), ...(rows.some(i => went(i) !== 'worked') ? [] : [['fix', 'trouble']]), ['note']]
  return [['class'], ['effort'], ...($('[data-tap]', form) ? [['rounds']] : []), ...told, ['focus'], ['went', ...writing[0]], ...writing.slice(1)]
}
const oneByOne = () => S.settings.askOneByOne !== false

function sessionForm(id, date, asking = !id && oneByOne()) {
  const last = [...S.session].sort(byDateDesc)[0] || { type: 'Gi', minutes: 90, rounds: 5 }
  // A new log picks up today's check-in when it's for today.
  const check = latestTags()
  const s = id ? S.session.find(x => x.id === id) : {
    date: date || today(), time: last.time || '', type: last.type, minutes: last.minutes, rounds: last.rounds, focus: [], drilled: [], reps: [], photos: [],
    ...((date || today()) === today() && check.from === 'check-in' ? { sleep: check.sleep, energy: check.energy } : {}),
  }
  if (!s) return
  // One question about what you're working on: what Home said to bring or, when it said nothing, your focus.
  let brought = s.brought || broughtTo(s.date, s.minutes)
  const block = !brought && (!id || (asking && !s.reflectA)) && focusBlock(), about = block && { ...block, goal: focusGoal(block) }
  const existingRolls = id ? S.roll.filter(r => r.sessionId === id) : [], existingRounds = id ? S.round.filter(g => g.sessionId === id) : []
  const keptPhotos = [...(s.photos || [])], newFiles = []
  // Simple mode folds everything past the note into one "Add more detail". An entry that already
  // has detail opens it, so nothing you wrote is ever hidden.
  const mode = logMode(), simple = mode === 'simple', firstRun = !asking && !id && !S.settings.logMode && !S.session.length
  const showDetail = id && hasDetail(s)
  let games = 0, guide

  openSheet(id ? 'Edit training' : 'Log training', `<div class="log-form" data-log-form data-mode="${mode}">
    ${firstRun ? `<div class="first-run" data-first-run><p><b>How much do you want to log?</b> You can change this any time.</p>
      <div class="first-run-picks"><button type="button" class="btn sm" data-log-mode="simple">I’m new to jiu-jitsu: keep it simple</button><button type="button" class="btn sm ghost" data-log-mode="detailed">I want everything</button></div></div>` : ''}
    <div class="log-mode-row" ${firstRun ? 'hidden' : ''}><div class="seg" role="group" aria-label="How much to log">${['simple', 'detailed'].map(m => `<button type="button" data-log-mode="${m}" aria-pressed="${m === mode}">${cap(m)}</button>`).join('')}</div>
      ${id ? '' : `<button type="button" class="link small" data-act="new-activity" data-date="${esc(s.date)}">Log a run or other activity</button>`}</div>
    ${step(1, 'The session', ask('class', `
      <div class="grid3">${field('Date', `<input type="date" name="date" id="s-date" value="${esc(s.date)}" required>`)}${field('Class type', selectEl('type', SESSION_TYPES, s.type, 'id="s-type"'))}<span data-detail-only>${field('Class time', classTime(s.time || ''))}</span></div>
      <div class="grid2">
        ${field('Minutes on the mat', `<input type="number" name="minutes" id="s-min" min="0" max="600" step="5" inputmode="numeric" value="${esc(s.minutes)}">`)}
        ${field(simple ? 'Rounds of sparring' : 'Rounds rolled', `<input type="number" name="rounds" id="s-rounds" min="0" max="40" inputmode="numeric" value="${esc(s.rounds)}">`)}
      </div>`) + ask('effort', effortPicker(s.rpe)))}
    ${step(2, 'Your rounds', ask('rounds', `<fieldset><legend>How did your rounds go?</legend><p class="hint">Skip any you don’t remember.</p>
        <div class="tap-rounds" id="s-taps">${roundResults(s).map((x, i) => roundTap(i, x)).join('')}</div>
        <button type="button" class="link small" data-one-more>One more round</button></fieldset>
      <fieldset data-pick hidden><legend>Want to tell me about one?</legend><p class="hint">Tap its number, then the moves you each tried.</p><div class="round-picks" data-picks></div></fieldset>`) + `
      ${existingRolls.length ? `<div>${existingRolls.map(r => `<div class="roll-mini"><span>${r.round ? `Round ${r.round}: ` : ''}${posRole(r.position, r.role)} <span class="result ${esc(r.result)}">${esc(RESULTS[r.result]?.label || '')}</span></span></div>`).join('')}<p class="hint">Edit what you told about a round from the journal.</p></div>` : ''}
      <div class="ql-rolls" id="s-rolls"></div>`)}
    ${step(3, simple ? 'Your notes' : 'Notes', ask('went', wentAsk(brought)) + noteStep(s, simple) + (about ? ask('focus', question(s, about)) : ''))}
    <details class="more" ${(s.photos || []).length ? 'open' : ''}><summary>Add a photo</summary><div>
      <div class="photos" id="s-photos"></div>
      <label class="btn sm ghost file-btn">Add photos<input type="file" id="s-file" accept="image/*" multiple></label>
    </div></details>
    <details class="more" data-games ${existingRounds.length ? 'open' : ''}><summary>Positional rounds <span class="hint">sparring games, scored each go</span></summary><div>
      ${existingRounds.length ? `<div class="log-rolls">${existingRounds.map(g => roundMini(g)).join('')}</div><p class="hint">Edit saved rounds from the journal.</p>` : ''}
      <div class="ql-rolls" id="s-games"></div>
      <div><button type="button" class="btn sm ghost" id="s-add-game">+ Add a positional round</button></div>
    </div></details>
    <details class="more add-detail" data-add-detail ${!simple || showDetail ? 'open' : ''}><summary>Add more detail <span class="hint">energy, drills, reflection</span></summary><div>
      ${step(4, 'How you felt', bodyCheck(s) + howItWent(s))}
      <details class="more" ${id && (withoutNote(s.focus, s, 'noteFocus').length || withoutNote(s.drilled, s, 'noteMoves').length) ? 'open' : ''}><summary>What class covered: positions and moves drilled <span class="hint">or just name them in your note</span></summary><div>
        ${focusPicker(withoutNote(s.focus, s, 'noteFocus'), withoutNote(s.drilled, s, 'noteMoves'))}
      </div></details>
      <details class="more" ${(s.reps || []).length ? 'open' : ''}><summary>Drill reps (shrimps, bridges, stand-ups…)</summary><div>
        <div class="reps" id="s-reps">${(s.reps || []).map((r, i) => repRow(i, r)).join('')}</div>
        <div><button type="button" class="btn sm ghost" id="s-add-rep">+ Add reps</button></div>
      </div></details>
      <details class="more" ${s.reflectA || s.coachQ ? 'open' : ''}><summary>${about ? 'A question for your coach' : 'Think it through: reflection and a question for your coach'}</summary><div>${thinkItThrough(s, about)}</div></details>
    </div></details>
    ${partnerDatalist()}</div>
    <p class="form-error" id="form-error"></p>`, {
    submitLabel: id ? 'Save changes' : 'Save',
    onDelete: id ? () => { remove(s); forgetGarmin(s); removePhotos(s.photos || []); saveMany([...existingRolls, ...existingRounds].map(r => ({ ...r, sessionId: '' }))) } : null,
    onMount: form => {
      if (!s.brought) form.addEventListener('change', e => {
        if (!['date', 'minutes'].includes(e.target.name)) return
        brought = broughtTo(form.elements.date.value, +form.elements.minutes.value)
        $('[data-ask="went"]', form).innerHTML = wentAsk(brought)
      })
      const repBox = $('#s-reps', form), photoBox = $('#s-photos', form)
      let reps = (s.reps || []).length
      wireBodyCheck(form)
      wireNoteMoves(form, s)
      wireRounds(form)
      wireTell(form)
      // Garmin brings a class in without its rounds, so that one offers as many as you usually do.
      const yours = wireYourRounds(form, {
        hint: [...S.roll].sort(byDateDesc)[0]?.position, usual: [...S.session].sort(byDateDesc).find(x => +x.rounds)?.rounds || 5, done: existingRolls.map(r => r.round),
        goTo: name => guide ? guide.go(name) : $(`[data-ask="${name}"]`, form).scrollIntoView({ behavior: 'smooth' }),
      })
      // A game starts as your last one did; opening the empty fold adds the first one.
      const gameBox = $('#s-games', form), addGame = () => gameBox.insertAdjacentHTML('beforeend', roundRow(games++, newRound()))
      $('#s-add-game', form).addEventListener('click', addGame)
      $('[data-games]', form).addEventListener('toggle', e => { if (e.target.open && !existingRounds.length && !$('[data-game-row]', gameBox)) addGame() })
      // Switching modes keeps what you've typed: it only folds or unfolds the extras, and remembers the pick.
      form.addEventListener('click', e => {
        const pick = e.target.closest('[data-log-mode]')
        if (!pick) return
        const m = pick.dataset.logMode, box = $('[data-log-form]', form)
        box.dataset.mode = m
        $('[data-add-detail]', form).open = m === 'detailed' || !!showDetail
        $$('.seg [data-log-mode]', form).forEach(b => b.setAttribute('aria-pressed', b.dataset.logMode === m))
        $('[data-first-run]', form)?.remove()
        $('.log-mode-row', form).hidden = false
        saveSettings({ logMode: m })
      })

      $('#s-add-rep', form).addEventListener('click', () => repBox.insertAdjacentHTML('beforeend', repRow(reps++)))
      form.addEventListener('click', e => {
        const removeBtn = e.target.closest('[data-remove-row]')
        if (removeBtn) { removeBtn.closest('[data-row],[data-rep],[data-game-row]').remove(); yours.picks() }
        const dropPhoto = e.target.closest('[data-drop-photo]')
        if (dropPhoto) { const i = keptPhotos.indexOf(dropPhoto.dataset.dropPhoto); if (i >= 0) keptPhotos.splice(i, 1); dropPhoto.parentElement.remove() }
        const dropFile = e.target.closest('[data-drop-file]')
        if (dropFile) { newFiles[+dropFile.dataset.dropFile] = null; dropFile.parentElement.remove() }
      })
      $('[data-new-prompt]', form).addEventListener('click', () => {
        const next = PROMPTS[(PROMPTS.indexOf(form.elements.reflectQ.value) + 1) % PROMPTS.length]
        form.elements.reflectQ.value = next
        $('[data-prompt-text]', form).textContent = next
        $('[data-focus-rate]', form)?.remove()
      })

      keptPhotos.forEach(async pid => photoBox.insertAdjacentHTML('beforeend', `<span class="photo-thumb"><img src="${await photoURL(pid)}" alt="Training photo"><button type="button" class="x" data-drop-photo="${pid}" aria-label="Remove photo">×</button></span>`))
      $('#s-file', form).addEventListener('change', e => {
        ;[...e.target.files].forEach(file => {
          const i = newFiles.push(file) - 1
          photoBox.insertAdjacentHTML('beforeend', `<span class="photo-thumb"><img src="${URL.createObjectURL(file)}" alt="New photo"><button type="button" class="x" data-drop-file="${i}" aria-label="Remove photo">×</button></span>`)
        })
        e.target.value = ''
      })
      if (asking) guide = askOneByOne(form, () => classQuestions(form, yours.left), id && s.minutes ? 1 : 0)
    },
    onSubmit: async (fd, form) => {
      const date = fd.get('date')
      if (!date) { $('#form-error').textContent = 'Add the date you trained.'; return false }
      const went = i => fd.get(`r${i}_result`) || '', results = $$('[data-tap]', form).map(t => went(t.dataset.tap))
      while (results.length && !results.at(-1)) results.pop()
      // A round you picked but said nothing about is only its tap.
      const said = t => t.moves.length || t.position || t.what || t.tryNext || t.seqId || t.techId || t.reasons.length || t.styles.length
      const told = $$('[data-row]', form).map(row => [+row.dataset.row, readTell(fd, form, `r${row.dataset.row}_`, went(row.dataset.row))]).filter(([i, t]) => said(t) || fd.get(`r${i}_partner`).trim())
      const missing = told.find(([, t]) => !t.result)
      const look = unchecked(form)
      if (look) { $('#form-error').textContent = 'Check the moves I heard in your words, then save.'; guide?.go(look); return false }
      if (missing) { $('#form-error').textContent = `Tap how round ${missing[0] + 1} went, or remove it.`; guide?.go(`r${missing[0]}_went`); return false }
      // A game block nobody touched is left out; one with anything in it needs its goes counted.
      const games = $$('[data-game-row] [data-round]', form).map(box => [box.dataset.round, readRound(fd, box)]).filter(([, r]) => r.tries || r.moves.length || r.note || r.partner)
      const played = games.map(([, r]) => r)
      const gameProblem = played.map((r, j) => roundProblem(r, played.length > 1 ? j + 1 : '')).find(Boolean)
      if (gameProblem) { $('#form-error').textContent = gameProblem; return false }

      const added = await addPhotos(newFiles.filter(Boolean))
      const dropped = (s.photos || []).filter(p => !keptPhotos.includes(p))
      if (dropped.length) removePhotos(dropped)

      const howWent = fd.get('went') || '', answer = (fd.get('reflectA') || '').trim(), coachQ = fd.get('coachQ').trim()
      const sessionId = id || newId('session'), fromNote = readNoteMoves(fd)
      const session = {
        ...(id ? s : {}), id: sessionId, kind: 'session', date, type: fd.get('type'),
        time: fd.get('time') || '', minutes: +fd.get('minutes') || 0, rounds: Math.max(+fd.get('rounds') || 0, results.length), ...(results.length || s.results ? { results } : {}), rpe: +fd.get('rpe') || '',
        // Moves and positions named in the note count as drilled and covered, alongside the picker's.
        focus: uniq([...fd.getAll('focus'), ...fromNote.noteFocus]), drilled: uniq([...fd.getAll('drilled'), ...fromNote.noteMoves]), ...fromNote,
        reps: $$('[data-rep]', form).map(r => ({ techId: fd.get(`rep${r.dataset.rep}_tech`), count: +fd.get(`rep${r.dataset.rep}_count`) || 0 })).filter(r => r.techId && r.count),
        photos: [...keptPhotos, ...added],
        ...(brought ? { brought: { ...brought, went: howWent } } : {}), feel: fd.get('feel') || '',
        wentWell: fd.getAll('wentWell'), trouble: fd.getAll('trouble'),
        worked: (fd.get('worked') ?? s.worked ?? '').trim(), struggled: (fd.get('struggled') ?? s.struggled ?? '').trim(), lesson: fd.get('lesson').trim(),
        reflectQ: answer ? fd.get('reflectQ') : '', reflectA: answer, notes: fd.get('notes').trim(),
        coachQ, coachAsked: coachQ && coachQ === s.coachQ ? !!s.coachAsked : false,
        coachAnswered: coachQ && coachQ === s.coachQ ? !!s.coachAnswered : false, coachA: coachQ && coachQ === s.coachQ ? s.coachA || '' : '',
        energy: fd.get('energy') || '', sleep: fd.get('sleep') || '', injuryIds: fd.get('aroundInjury') ? fd.getAll('injuryIds') : [],
      }
      const partners = partnerLinker()
      const rolls = told.map(([i, t], j) => {
        const rollId = newId('roll')
        return { id: rollId, kind: 'roll', date, sessionId, round: i + 1, ...t, ...partners.link(fd, `r${i}_`, { ...t, date, refId: rollId }), tryStatus: t.tryNext ? 'open' : '', createdAt: Date.now() + j }
      })
      // Tapping a different result for a round you've told about changes that roll too.
      const changed = existingRolls.filter(r => r.round && results[r.round - 1] && results[r.round - 1] !== r.result).map(r => ({ ...r, result: results[r.round - 1], ...(results[r.round - 1] === 'worked' ? { reasons: [] } : {}) }))
      const rounds = games.map(([p, r], j) => {
        const roundId = newId('round')
        return { ...r, ...partners.link(fd, p, { level: r.level, size: r.size, date, refId: roundId }), id: roundId, kind: 'round', date, sessionId, createdAt: Date.now() + j }
      })
      UI.calDay = date
      UI.calMonth = date.slice(0, 7)
      // Your first log also keeps the mode you used, so adding detail once doesn't switch you to Detailed.
      const rating = fd.get('focusRate') ? rated(about.k, about.goal.id, fd.get('focusRate'), date) : brought?.goalId && howWent !== brought.went ? rated(brought.k, brought.goalId, RATED[howWent], date) : {}
      const settings = { ...rating, ...(S.settings.logMode ? {} : { logMode: $('[data-log-form]', form).dataset.mode }) }
      saveMany([session, ...rolls, ...changed, ...rounds, ...partners.recs(), ...(Object.keys(settings).length ? [{ ...S.settings, ...settings }] : [])])
      const extras = [rolls.length && plural(rolls.length, 'roll'), rounds.length && plural(rounds.length, 'positional round')].filter(Boolean)
      toast(extras.length ? `Training and ${extras.join(' and ')} saved` : 'Training saved')
    },
  })
}

// ---------- Other activities: running, lifting, yoga, recovery ----------

const dateBlock = d => `<div class="date-block"><span class="d">${d.getDate()}</span><span class="m">${d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' })}</span></div>`

function activityCard(a) {
  const d = parseD(a.date)
  return `<article class="entry activity">
    ${dateBlock(d)}
    <div style="min-width:0">
      <div class="entry-top"><h3>${esc(a.type)}${a.time ? ` <span class="entry-time">${fmtTime(a.time)}</span>` : ''}</h3>
        <span class="entry-meta">${[a.minutes && (isRun(a) ? fmtClock(+a.minutes) : a.minutes + ' min'), a.distance && `${a.distance} ${a.unit || 'mi'}`, isRun(a) && paceOf(+a.minutes, +a.distance) && fmtClock(paceOf(+a.minutes, +a.distance)) + ' /' + (a.unit || 'mi'), a.rpe ? 'RPE ' + a.rpe : a.intensity].filter(Boolean).map(esc).join(', ')}</span></div>
      ${garminLine(a)}
      ${liftLines(a).length ? `<ul class="small lift-lines">${liftLines(a).map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      ${a.notes ? `<p class="small" style="margin-top:6px;max-width:70ch">${esc(a.notes)}</p>` : ''}
      <div class="row-actions"><button class="btn sm ghost" data-act="edit-activity" data-id="${a.id}">Edit</button></div>
    </div></article>`
}

const studyMini = v => `<article class="entry activity">
  <div class="date-block"><span class="d">${parseD(v.date).getDate()}</span><span class="m">study</span></div>
  <div style="min-width:0"><div class="entry-top"><h3>${esc(v.title)}</h3><span class="entry-meta">${v.minutes ? v.minutes + ' min of video study' : 'Video study'}</span></div>
    ${(v.notes || []).length ? `<p class="small muted" style="margin-top:4px">${plural(v.notes.length, 'note')}</p>` : ''}
    <div class="row-actions"><button class="btn sm ghost" data-act="edit-study" data-id="${v.id}">Open</button></div></div></article>`

const DISTANCE_TYPES = ['Running', 'Cycling', 'Swimming']

// A ski day comes with its type already picked. Lifts have a form of their own (lifts.js).
function activityForm(id, date, type) {
  const last = S.activity.filter(x => type ? x.type === type : !isRun(x)).sort(byDateDesc)[0]
  const a = id ? S.activity.find(x => x.id === id) : { date: date || today(), time: '', type: type || last?.type || 'Strength training', minutes: last?.minutes || (type === 'Skiing' ? 180 : 30), distance: '', unit: last?.unit || 'mi', rpe: '', notes: '' }
  if (!a) return
  openSheet(id ? 'Edit activity' : type === 'Skiing' ? 'Log a ski day' : 'Log other activity', `
    ${type ? `<input type="hidden" name="type" value="${esc(type)}">` : `<p class="hint">Training outside BJJ. It shows on your calendar and in your training load, but doesn’t count toward mat hours.${id ? '' : ` Went for a run? <button type="button" class="link" data-act="new-run" data-date="${esc(a.date)}">Log a run</button> to get your pace.`}</p>
    ${ask('type', `<fieldset><legend>What did you do?</legend>${radioChips('type', ACTIVITY_TYPES, id || type ? a.type : '')}</fieldset>`)}`}
    ${ask('time', `<div class="steppers two">${stepper('minutes', 'Minutes', Math.round(+a.minutes || 0), { step: type === 'Skiing' ? 15 : 5, max: 1440 })}
      <div class="stack">${field('Date', `<input type="date" name="date" id="a-date" value="${esc(a.date)}" required>`)}
      ${field('Time', `<input type="time" name="time" id="a-time" value="${esc(a.time)}">`)}</div></div>
    <div class="grid2" data-distance ${DISTANCE_TYPES.includes(a.type) ? '' : 'hidden'}>
      ${field('Distance', `<input type="number" name="distance" id="a-dist" min="0" step="0.1" inputmode="decimal" value="${esc(a.distance)}">`)}
      ${field('Unit', selectEl('unit', ['mi', 'km'], a.unit, 'id="a-unit"'))}
    </div>`)}
    ${ask('effort', effortPicker(a.rpe))}
    ${ask('note', field('Anything to remember?', `<textarea name="notes" id="a-notes" rows="3" placeholder="${type === 'Skiing' ? 'Where, the snow, your best run' : 'What you did, how you felt, how it carried over to the mat'}">${esc(a.notes)}</textarea>`))}
    <p class="form-error" id="form-error"></p>`, {
    submitLabel: id ? 'Save changes' : 'Save activity',
    onDelete: id ? () => { remove(a); forgetGarmin(a) } : null,
    onMount: form => {
      form.addEventListener('change', e => { if (e.target.name === 'type') $('[data-distance]', form).hidden = !DISTANCE_TYPES.includes(e.target.value) })
      if (!id && oneByOne()) askOneByOne(form, () => [['type'], ['time'], ['effort'], ['note']])
    },
    onSubmit: fd => {
      const date = fd.get('date')
      if (!date) { $('#form-error').textContent = 'Add the date.'; return false }
      const type = fd.get('type') || 'Other sport', rpe = +fd.get('rpe') || ''
      UI.calDay = date
      UI.calMonth = date.slice(0, 7)
      save({
        ...(id ? a : {}), id: id || newId('activity'), kind: 'activity', date, time: fd.get('time') || '', type,
        minutes: +fd.get('minutes') || 0, distance: DISTANCE_TYPES.includes(type) ? +fd.get('distance') || '' : '', unit: fd.get('unit'),
        rpe, intensity: rpe ? rpeIntensity(rpe) : a.intensity || '', notes: fd.get('notes').trim(),
      })
      toast(id ? 'Activity saved' : `${type} logged`)
    },
  })
}

// ---------- Runs: an activity of type Running, with distance, time, pace and effort ----------

const RPE = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']

function runForm(id, date) {
  const a = id ? S.activity.find(x => x.id === id) : { date: date || today(), time: '', minutes: '', distance: '', unit: distUnit(), rpe: '', notes: '' }
  if (!a) return
  const secs = Math.round((+a.minutes || 0) * 60)
  openSheet(id ? 'Edit run' : 'Log a run', `
    ${ask('run', `<div class="inline-row dist-row">
      ${field('Distance', `<input type="number" name="distance" id="r-dist" min="0" step="0.01" inputmode="decimal" value="${esc(a.distance)}" placeholder="3.1">`)}
      ${field('Unit', selectEl('unit', ['mi', 'km'], a.unit || 'mi', 'id="r-unit"'))}
    </div>
    <div class="inline-row">
      ${field('Hours', `<input type="number" name="h" id="r-h" min="0" max="24" inputmode="numeric" value="${secs >= 3600 ? Math.floor(secs / 3600) : ''}" placeholder="0">`)}
      ${field('Minutes', `<input type="number" name="m" id="r-m" min="0" max="59" inputmode="numeric" value="${secs ? Math.floor(secs / 60) % 60 : ''}" placeholder="28">`)}
      ${field('Seconds', `<input type="number" name="s" id="r-s" min="0" max="59" inputmode="numeric" value="${secs % 60 || ''}" placeholder="30">`)}
    </div>
    <p class="pace-live" id="r-pace" aria-live="polite"></p>
    <div class="grid2">
      ${field('Date', `<input type="date" name="date" id="r-date" value="${esc(a.date)}" required>`)}
      ${field('Time', `<input type="time" name="time" id="r-time" value="${esc(a.time)}">`)}
    </div>`)}
    ${ask('effort', effortPicker(a.rpe))}
    ${ask('note', field('Anything to remember?', `<textarea name="notes" id="r-notes" rows="2" placeholder="Route, how your legs felt, how it affected class">${esc(a.notes)}</textarea>`))}
    <p class="form-error" id="form-error"></p>`, {
    submitLabel: id ? 'Save changes' : 'Save run',
    onDelete: id ? () => { remove(a); forgetGarmin(a) } : null,
    onMount: form => {
      const show = () => {
        const fd = new FormData(form), p = paceOf(runMinutes(fd), +fd.get('distance'))
        $('#r-pace', form).textContent = p ? `Pace ${fmtClock(p)} per ${fd.get('unit')}` : 'Add distance and time to see your pace.'
      }
      form.addEventListener('input', show)
      show()
      if (!id && oneByOne()) askOneByOne(form, () => [['run'], ['effort'], ['note']])
    },
    onSubmit: fd => {
      const date = fd.get('date'), minutes = runMinutes(fd), rpe = +fd.get('rpe') || ''
      if (!date) { $('#form-error').textContent = 'Add the date.'; return false }
      if (!minutes && !+fd.get('distance')) { $('#form-error').textContent = 'Add how far or how long you ran.'; return false }
      UI.calDay = date
      UI.calMonth = date.slice(0, 7)
      save({
        ...(id ? a : {}), id: id || newId('activity'), kind: 'activity', date, time: fd.get('time') || '', type: 'Running',
        minutes: Math.round(minutes * 100) / 100, distance: +fd.get('distance') || '', unit: fd.get('unit'),
        rpe, intensity: rpe ? rpeIntensity(rpe) : a.intensity || 'Moderate', notes: fd.get('notes').trim(),
      })
      toast(id ? 'Run saved' : 'Run logged')
    },
  })
}

const runMinutes = fd => (+fd.get('h') || 0) * 60 + (+fd.get('m') || 0) + (+fd.get('s') || 0) / 60

// The + button: everything you can log, in one place. On the calendar it logs to the day you're on.
function logSheet(date = UI.view === 'journal' ? UI.calDay : '') {
  const item = (act, label, small, extra = '') => `<button type="button" class="dojo-row" data-act="${act}" data-date="${date}" ${extra}><span><b>${label}</b><span class="small muted">${small}</span></span><span aria-hidden="true">›</span></button>`
  openSheet(date && date !== today() ? `Log for ${fmtDateLong(date)}` : 'Log', `<div class="stack log-menu">
    ${item('new-session', 'Class', 'BJJ, with your notes and rolls')}
    ${item('new-roll', 'Round', 'Tap the moves you each tried, or just say it')}
    ${item('new-run', 'Run', 'Distance, time and effort')}
    ${item('new-lift', 'Lift', 'Sets, reps and weight')}
    ${item('new-activity', 'Ski day', 'Time on snow and how it went', 'data-type="Skiing"')}
    ${item('new-thought', 'Thought', 'Your own journal, about anything')}</div>
    <div class="row-actions log-more"><button type="button" class="link small" data-act="new-round">Positional round</button><button type="button" class="link small" data-act="new-activity" data-date="${date}">Another activity</button></div>`)
}

export const actions = {
  'log': el => { logSheet(el.dataset.date); return false },
  'new-run': el => runForm(null, el.dataset.date),
  'new-activity': el => activityForm(null, el.dataset.date, el.dataset.type),
  'new-lift': el => liftForm(null, el.dataset.date),
  'edit-activity': el => { const { id } = el.dataset, a = S.activity.find(x => x.id === id); if (a) (isRun(a) ? runForm : isLift(a) ? liftForm : activityForm)(id) },
  'new-session': el => sessionForm(null, el.dataset.date),
  'edit-session': el => sessionForm(el.dataset.id),
  'ask-session': el => sessionForm(el.dataset.id, '', true),
  'cal-month': el => { UI.calMonth = shiftMonth(UI.calMonth, +el.dataset.d) },
  'cal-today': () => { UI.calMonth = ym(new Date()); UI.calDay = today() },
  'cal-day': el => { UI.calDay = el.dataset.date },
  // A session's photos open together, so you can swipe through them. Nothing behind needs redrawing.
  'view-photo': el => { openViewer(S.session.find(x => x.id === el.dataset.session)?.photos || [el.dataset.id], +el.dataset.i || 0); return false },
  'coach-asked': el => { const s = S.session.find(x => x.id === el.dataset.id); if (s) { saveMany([{ ...s, coachAsked: true }]); toast('Marked as asked') } },
}
