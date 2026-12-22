// Your instructor's lessons on screen: the list itself under Resources, and the cues and links that turn up on
// move and position pages, in your round log, in Study and on Home. Every lesson opens its own page.
import { S, removeMany, save, saveMany } from '../store.js'
import { $, esc, fmtDate, plural, toast, today, trunc } from '../util.js'
import { armDelete, field, openSheet } from '../sheet.js'
import { posLabel } from '../flow.js'
import { cueToday, lessons, partsAt, partsFor, planLessons, readLessons } from '../classnotes.js'
import { fold } from './hub.js'
import { chips, posChip } from './library.js'

const out = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} <span aria-hidden="true">↗</span></a>`
const cueList = cues => cues.length ? `<ul class="small fix-list">${cues.map(c => `<li>${esc(c.text)}</li>`).join('')}</ul>` : ''
const partTitle = p => `<p class="lesson-part">${p.video ? out(p.video, `<span aria-hidden="true">▶</span> ${esc(p.title)}`) : esc(p.title)}</p>`

// ---------- The cues, wherever you are ----------

// Cues with the lessons they came from. `them` is what cuesFor found; where they're from different positions, say which.
export function coachCues(them, n = 2, where = false) {
  const top = them.slice(0, n).map(c => where && c.at.length ? { ...c, text: posLabel(c.at[0]) + ': ' + c.text } : c)
  return top.length ? `<div class="coach"><p class="coach-by">Your instructor</p>${cueList(top)}<p class="small">${sources(top)}</p></div>` : ''
}
const sources = cues => [...new Set(cues.map(c => c.lesson))].map(l => out(l.url, esc(l.title))).join(' · ')

// Ready to tap as the thing to try next time.
export const coachChips = (them, n = 3) => {
  const top = them.slice(0, n)
  return top.length ? `<div class="coach"><p class="coach-by">From your instructor</p><div class="pick-chips">${top.map(c => `<button type="button" class="pick-chip" data-cue="${esc(c.text)}">${esc(c.text)}</button>`).join('')}</div><p class="small">${sources(top)}</p></div>` : ''
}

// Under one thing to work on.
export function coachTip(idea) {
  const c = idea && cueToday(idea)
  return c ? `<p class="coach small"><b class="coach-by">Your instructor</b> ${esc(c.text)}. ${out(c.lesson.url, esc(c.lesson.title))}</p>` : ''
}

// On a move or position page: the parts about it, under the lesson they're from.
function byLesson(parts) {
  return [...new Set(parts.map(p => p.lesson))].map(l => `<div class="lesson-from">${parts.filter(p => p.lesson === l).map(p => partTitle(p) + cueList(p.cues)).join('')}<p class="small">${out(l.url, `Open “${esc(l.title)}”`)}</p></div>`).join('')
}
export function moveLessons(id) {
  const parts = partsFor(id), yours = parts.filter(p => p.moves.includes(id)), against = parts.filter(p => !p.moves.includes(id))
  return parts.length ? `<section class="flow-card"><h2>From your instructor</h2>${byLesson(yours)}${against.length ? `<p class="flow-sub">When they go for it</p>${byLesson(against)}` : ''}</section>` : ''
}
export function spotLessons(k) {
  const parts = partsAt(k)
  return parts.length ? fold('pm-lessons', `<b>From your instructor</b><span class="small muted">${plural(new Set(parts.map(p => p.lesson)).size, 'lesson')}</span>`, byLesson(parts)) : ''
}

// ---------- The list ----------

const bringIn = (label, cls = '') => `<label class="btn sm file-btn ${cls}">${label}<input type="file" data-lessons-file accept=".json,application/json"></label>`

// On the Resources screen: the next one to go through, and a way into each section.
export function lessonsCard() {
  const all = lessons(), done = all.filter(l => l.done).length, next = all.find(l => !l.done && l.parts.length) || all.find(l => !l.done)
  if (!all.length) return `<section class="panel res-coach"><h2>Your instructor</h2><p class="small">Bring in their lesson list once. Each lesson sits here by section, and its tips turn up on the moves and positions they’re about.</p><div class="row-actions">${bringIn('Bring in a lesson list')}</div></section>`
  return `<section class="panel res-coach"><div class="history-head"><h2>Your instructor</h2><span class="small muted">${done} of ${all.length} gone through</span></div>
    <div class="meter good"><span style="width:${done / all.length * 100}%"></span></div>
    <div class="res-rows">${next ? `<a class="res-row" href="${esc(next.url)}" target="_blank" rel="noopener noreferrer"><span class="res-row-text"><span class="res-tag">Next lesson</span><b>${esc(next.title)}</b><span class="small muted">${esc(next.about || next.section)}</span></span><span aria-hidden="true">↗</span></a>` : ''}
      <button class="res-row" data-act="open-sub" data-sub="lessons"><span class="res-row-text"><b>All lessons</b></span><span class="res-n">${all.length}</span><span aria-hidden="true">›</span></button></div>
    <div class="chips res-spots">${sectionsOf(all).map(s => `<button class="pill" data-act="open-sub" data-sub="lessons:${esc(s)}">${esc(s)} <span class="muted">${all.filter(l => l.section === s).length}</span></button>`).join('')}</div></section>`
}
const sectionsOf = all => [...new Set(all.map(l => l.section))]

// The lessons with a part about a position, from either side.
export function lessonsAt(pos) {
  const here = lessons().filter(l => l.parts.some(p => p.at.some(k => k.startsWith(pos + '|'))))
  return here.length ? `<h2 class="section-title">From your instructor</h2><div class="stack">${here.map(lessonCard).join('')}</div>` : ''
}

// All of them, or one section.
export function lessonsHub(only = '') {
  const all = lessons()
  if (!all.length) return `<div class="empty-state"><h2>No lessons yet</h2><p>Bring in a lesson list, and your instructor’s lessons and cues show up on the moves and positions they’re about, and when a round goes wrong there.</p>${bringIn('Bring in a lesson list')}</div>`
  const sections = sectionsOf(all), shown = sections.includes(only) ? [only] : sections, done = all.filter(l => l.done).length
  return `<p class="small muted lesson-intro">${plural(all.length, 'lesson')} in ${plural(sections.length, 'section')}${done ? `, ${done} gone through` : ''}. Each opens its own page. The cues are short versions; the full explanation is there.</p>
    ${sections.length > 1 ? `<div class="pos-filter sticky-chips" role="group" aria-label="Section">${['', ...sections].map(s => `<button class="pill" data-act="open-sub" data-sub="lessons${s && ':' + esc(s)}" aria-pressed="${s === (shown.length > 1 ? '' : only)}">${esc(s || 'All')}</button>`).join('')}</div>` : ''}
    ${shown.map(s => `<h3 class="map-group">${esc(s)}</h3><div class="stack">${all.filter(l => l.section === s).map(lessonCard).join('')}</div>`).join('')}
    <div class="row-actions lesson-tools">${bringIn('Bring in a newer list', 'ghost')}<button class="btn sm ghost" data-act="lessons-remove">Remove all lessons</button></div>`
}

function lessonCard(l) {
  const spots = [...new Set(l.parts.flatMap(p => p.at))], moves = [...new Set(l.parts.flatMap(p => [...p.moves, ...p.vs]))], n = l.parts.filter(p => p.video).length
  return `<article class="res-item">
    <a class="res-name" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)} <span aria-hidden="true">↗</span></a>
    ${l.about ? `<p class="small muted">${esc(l.about)}</p>` : ''}
    ${l.mine ? `<p class="small"><b>My note:</b> ${esc(l.mine)}</p>` : ''}
    ${l.parts.length ? fold('lesson:' + l.id, `<b>What’s in it</b><span class="small muted">${n ? plural(n, 'video') : plural(l.parts.length, 'part')}</span>`, `<div>
      ${l.parts.map(p => partTitle(p) + cueList(p.cues)).join('')}
      ${spots.length ? `<p class="flow-sub">Positions</p><div class="flow-chips">${spots.map(posChip).join('')}</div>` : ''}
      ${moves.length ? `<p class="flow-sub">Moves</p>${chips(moves, 99)}` : ''}</div>`) : ''}
    <div class="row-actions"><button class="mini" data-act="lesson-done" data-id="${esc(l.id)}" aria-pressed="${!!l.done}">${l.done ? `✓ Went through it ${fmtDate(l.done)}` : 'Mark as gone through'}</button><button class="mini" data-act="lesson-note" data-id="${esc(l.id)}">${l.mine ? 'Edit my note' : 'Add a note'}</button></div>
  </article>`
}

export function wireLessons(root = document) {
  $('[data-lessons-file]', root)?.addEventListener('change', async e => {
    const files = [...e.target.files]
    e.target.value = ''
    if (files.length && !await previewLessons(files)) toast('That isn’t a lesson list. Nothing was changed.')
  })
}

// Says what's in the file and what it would change, then does it. False when it isn't a lesson list, so the
// general importer can take it.
export async function previewLessons([file]) {
  const found = /\.(json|txt)$/i.test(file.name) && readLessons(await file.text())
  if (!found?.lessons.length) return false
  const plan = planLessons(found), n = plan.fresh.length + plan.changed.length + plan.gone.length
  const line = (list, what) => list.length ? `<li><strong>${list.length} ${what}</strong>: ${esc(trunc(list.map(l => l.title).join(', '), 160))}</li>` : ''
  openSheet('Bring in lessons', `
    <p>Found <strong>${plural(found.lessons.length, 'lesson')}</strong> in ${esc(found.from)}.</p>
    <ul class="list">${line(plan.fresh, 'new')}${line(plan.changed, 'updated')}${line(plan.gone, 'no longer in the list, so taken out')}${plan.same ? `<li>${plan.same} already here, left as is</li>` : ''}</ul>
    <p class="hint">Kept on this phone with your entries, and in your backups. Your notes on lessons stay.</p>`, {
    submitLabel: n ? 'Bring them in' : 'Nothing new',
    onSubmit: async () => {
      if (plan.gone.length) await removeMany(plan.gone)
      if (n) await saveMany([...plan.fresh, ...plan.changed])
      toast(n ? 'Your lessons are in' : 'You already had all of them')
    },
  })
  return true
}

const lessonById = id => S.lesson.find(l => l.id === id)
export const actions = {
  'lesson-done': el => { const l = lessonById(el.dataset.id); save({ ...l, done: l.done ? '' : today() }) },
  'lesson-note': el => {
    const l = lessonById(el.dataset.id)
    openSheet(l.title, field('My note', `<textarea name="mine" rows="4" placeholder="What clicked, what to ask next time">${esc(l.mine)}</textarea>`), { onSubmit: fd => save({ ...l, mine: fd.get('mine').trim() }) })
    return false
  },
  'lessons-remove': async el => {
    if (!armDelete(el, () => {})) return false
    await removeMany(S.lesson)
    toast('Lessons removed')
  },
}
