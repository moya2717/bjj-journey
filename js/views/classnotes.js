// Your teachers' lessons on screen: the lists themselves under Resources, and the cues and links that turn up on
// move and position pages, in your round log, in Study and on Home. Each is marked with whose it is. A lesson opens
// its own page on the web, or a screen here when it has none.
import { S, removeMany, save, saveMany } from '../store.js'
import { $, esc, fmtDate, newId, plural, toast, today, trunc, uniq } from '../util.js'
import { armDelete, field, openSheet } from '../sheet.js'
import { posLabel } from '../flow.js'
import { cueToday, lessons, opens, partsAt, partsFor, planLessons, readLessons, who } from '../classnotes.js'
import { UI } from '../ui.js'
import { chartNodes } from '../flowchart.js'
import { actions as chartActions, chartCard } from './flowchart.js'
import { fold, out, videoList } from './hub.js'
import { chips, posChip } from './library.js'

export const lessonLink = (l, label = esc(l.title)) => l.url ? out(l.url, label) : `<button type="button" class="link" data-act="lesson-open" data-id="${esc(l.id)}">${label} <span aria-hidden="true">›</span></button>`
const fromWho = l => 'From ' + who(l).replace(/^Your /, 'your ')
// One block for each teacher, in the order they come.
const byTeacher = (list, block) => uniq(list.map(x => who(x.lesson))).map(name => block(list.filter(x => who(x.lesson) === name), name)).join('')
const cueList = cues => cues.length ? `<ul class="small fix-list">${cues.map(c => `<li>${esc(c.text)}</li>`).join('')}</ul>` : ''
const partTitle = p => `<p class="lesson-part">${p.video ? out(p.video, `<span aria-hidden="true">▶</span> ${esc(p.title)}`) : esc(p.title)}</p>`
// Everything a part says. A chart is followed on its lesson's page.
const partBody = p => (p.about ? `<p class="lesson-think">${esc(p.about)}</p>` : '') + (p.chart ? `<p class="small">A flow chart: ${lessonLink(p.lesson, 'follow it step by step')}</p>` : cueList(p.cues)) + videoList(p.videos, `vids:${p.lesson?.id || ''}:${p.title}`)

// ---------- The cues, wherever you are ----------

// Cues with the lessons they came from. `them` is what cuesFor found; where they're from different positions, say which.
export function coachCues(them, n = 2, where = false) {
  const top = them.slice(0, n).map(c => where && c.at.length ? { ...c, text: posLabel(c.at[0]) + ': ' + c.text } : c)
  return byTeacher(top, (cues, name) => `<div class="coach"><p class="coach-by">${esc(name)}</p>${cueList(cues)}<p class="small">${sources(cues)}</p></div>`)
}
const sources = (cues, link = l => lessonLink(l)) => uniq(cues.map(c => c.lesson)).map(link).join(' · ')

// Ready to tap as the thing to try next time. You're in the middle of a form, so a lesson that opens here is only named.
export const coachChips = (them, n = 3) => {
  const top = them.slice(0, n)
  return byTeacher(top, cues => `<div class="coach"><p class="coach-by">${esc(fromWho(cues[0].lesson))}</p><div class="pick-chips">${cues.map(c => `<button type="button" class="pick-chip" data-cue="${esc(c.text)}">${esc(c.text)}</button>`).join('')}</div><p class="small">${sources(cues, l => l.url ? lessonLink(l) : esc(l.title))}</p></div>`)
}

// Under one thing to work on.
export function coachTip(idea) {
  const c = idea && cueToday(idea)
  return c ? `<p class="coach small"><b class="coach-by">${esc(who(c.lesson))}</b> ${esc(c.text)}. ${lessonLink(c.lesson)}</p>` : ''
}

// On a move or position page: the parts about it, under the lesson they're from.
function byLesson(parts) {
  return uniq(parts.map(p => p.lesson)).map(l => `<div class="lesson-from">${parts.filter(p => p.lesson === l).map(p => partTitle(p) + partBody(p)).join('')}<p class="small">${lessonLink(l, `Open “${esc(l.title)}”`)}</p></div>`).join('')
}
export function moveLessons(id) {
  return byTeacher(partsFor(id), parts => {
    const yours = parts.filter(p => p.moves.includes(id)), against = parts.filter(p => !p.moves.includes(id))
    return `<section class="flow-card"><h2>${esc(fromWho(parts[0].lesson))}</h2>${byLesson(yours)}${against.length ? `<p class="flow-sub">When they go for it</p>${byLesson(against)}` : ''}</section>`
  })
}
export function spotLessons(k) {
  return byTeacher(partsAt(k), (parts, name) => fold('pm-lessons:' + name, `<b>${esc(fromWho(parts[0].lesson))}</b><span class="small muted">${plural(new Set(parts.map(p => p.lesson)).size, 'lesson')}</span>`, byLesson(parts)))
}

// ---------- The list ----------

const bringIn = (label, cls = '') => `<label class="btn sm file-btn ${cls}">${label}<input type="file" data-lessons-file accept=".json,application/json"></label>`

const lists = () => uniq(lessons().map(l => l.from)).map(from => ({ from, all: lessons().filter(l => l.from === from) }))
const sectionsOf = all => uniq(all.map(l => l.section))
const doneIn = all => all.filter(l => l.done).length
const row = (attrs, title, sub, n = '') => `<button class="res-row" ${attrs}><span class="res-row-text"><b>${esc(title)}</b>${sub ? `<span class="small muted">${esc(sub)}</span>` : ''}</span>${n === '' ? '' : `<span class="res-n">${n}</span>`}<span aria-hidden="true">›</span></button>`
const openList = (from, section = '') => `data-act="open-sub" data-sub="lessons:${esc(from + (section && ':' + section))}"`

// On the Resources screen, for each list: the next one to go through, and all of them. With only one list there's room
// for its sections too.
export function lessonsCards() {
  return lists().map(({ from, all }, i, every) => {
    const done = doneIn(all), next = all.find(l => !l.done && (l.parts.length || l.chart)) || all.find(l => !l.done), inside = next && `<span class="res-row-text"><span class="res-tag">Next lesson</span><b>${esc(next.title)}</b><span class="small muted">${esc(next.about || next.section)}</span></span>`
    return `<section class="panel res-coach"><div class="history-head"><h2>${esc(who(all[0]))}</h2><span class="small muted">${done} of ${all.length} gone through</span></div>
    <div class="meter good"><span style="width:${done / all.length * 100}%"></span></div>
    <div class="res-rows">${!next ? '' : next.url ? `<a class="res-row" href="${esc(next.url)}" target="_blank" rel="noopener noreferrer">${inside}<span aria-hidden="true">↗</span></a>` : `<button class="res-row" data-act="lesson-open" data-id="${esc(next.id)}">${inside}<span aria-hidden="true">›</span></button>`}
      ${row(openList(from), from, 'All of them, by section', all.length)}</div>
    ${every.length > 1 ? '' : `<div class="chips res-spots">${sectionsOf(all).map(s => `<button class="pill" ${openList(from, s)}>${esc(s)} <span class="muted">${all.filter(l => l.section === s).length}</span></button>`).join('')}</div>`}</section>`
  }).join('') || `<section class="panel res-coach"><h2>Your instructor</h2><p class="small">Bring in their lesson list once. Each lesson sits here by section, and its tips turn up on the moves and positions they’re about.</p><div class="row-actions">${bringIn('Bring in a lesson list')}</div></section>`
}

// The lessons with a part about a position, from either side.
export function lessonsAt(pos) {
  const has = l => [...l.parts, ...(l.chart ? [{ at: [l.chart.at] }] : [])].some(p => p.at.some(k => k.startsWith(pos + '|')))
  return byTeacher(lessons().filter(has).map(lesson => ({ lesson })), them => `<h2 class="section-title">${esc(fromWho(them[0].lesson))}</h2><div class="stack">${them.map(x => lessonCard(x.lesson)).join('')}</div>`)
}

// Every list, or one of them: whole, or one section. `only` is the list's name, then maybe a colon and the section.
export function lessonsHub(only = '') {
  const every = lists(), one = every.find(x => only === x.from || only.startsWith(x.from + ':'))
  if (!every.length) return `<div class="empty-state"><h2>No lessons yet</h2><p>Bring in a lesson list, and your instructor’s lessons and cues show up on the moves and positions they’re about, and when a round goes wrong there.</p>${bringIn('Bring in a lesson list')}</div>`
  if (!one) return `<div class="res-rows">${every.map(({ from, all }) => row(openList(from), from, `${who(all[0])}${doneIn(all) ? ` · ${doneIn(all)} gone through` : ''}`, all.length)).join('')}</div>
    <div class="row-actions lesson-tools">${bringIn('Bring in a list')}</div>`
  const { from, all } = one, sections = sectionsOf(all), section = only.slice(from.length + 1), shown = sections.includes(section) ? [section] : sections, away = all.some(l => l.url)
  return `<p class="small muted lesson-intro">${plural(all.length, 'lesson')} in ${plural(sections.length, 'section')}${doneIn(all) ? `, ${doneIn(all)} gone through` : ''}.${away ? ' Each opens its own page. The cues are short versions; the full explanation is there.' : ''}</p>
    ${sections.length > 1 ? `<div class="pos-filter sticky-chips" role="group" aria-label="Section">${['', ...sections].map(s => `<button class="pill" ${openList(from, s)} aria-pressed="${s === (shown.length > 1 ? '' : section)}">${esc(s || 'All')}</button>`).join('')}</div>` : ''}
    ${shown.map(s => `<h3 class="map-group">${esc(s)}</h3><div class="stack">${all.filter(l => l.section === s).map(lessonCard).join('')}</div>`).join('')}
    <div class="row-actions lesson-tools">${bringIn('Bring in a newer list', 'ghost')}<button class="btn sm ghost" data-act="lessons-remove" data-from="${esc(from)}">Remove this list</button></div>`
}

const lessonButtons = l => `<div class="row-actions"><button class="mini" data-act="lesson-done" data-id="${esc(l.id)}" aria-pressed="${!!l.done}">${l.done ? `✓ Went through it ${fmtDate(l.done)}` : 'Mark as gone through'}</button><button class="mini" data-act="lesson-note" data-id="${esc(l.id)}">${l.mine ? 'Edit my note' : 'Add a note'}</button></div>`
const myNote = l => l.mine ? `<p class="small"><b>My note:</b> ${esc(l.mine)}</p>` : ''

function lessonCard(l) {
  if (!l.url) return `<div class="res-rows">${row(`data-act="lesson-open" data-id="${esc(l.id)}"`, l.title, l.about, l.done ? '✓' : '')}</div>`
  const spots = uniq(l.parts.flatMap(p => p.at)), moves = uniq(l.parts.flatMap(p => [...p.moves, ...p.vs])), n = l.parts.filter(p => p.video).length
  return `<article class="res-item">
    <a class="res-name" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)} <span aria-hidden="true">↗</span></a>
    ${l.about ? `<p class="small muted">${esc(l.about)}</p>` : ''}
    ${myNote(l)}
    ${l.parts.length ? fold('lesson:' + l.id, `<b>What’s in it</b><span class="small muted">${n ? plural(n, 'video') : plural(l.parts.length, 'part')}</span>`, `<div>
      ${l.parts.map(p => partTitle(p) + cueList(p.cues)).join('')}
      ${spots.length ? `<p class="flow-sub">Positions</p><div class="flow-chips">${spots.map(posChip).join('')}</div>` : ''}
      ${moves.length ? `<p class="flow-sub">Moves</p>${chips(moves, 99)}` : ''}</div>`) : ''}
    ${lessonButtons(l)}
  </article>`
}

// A lesson that opens here, with arrows to the ones before and after it in its list. Gives its title, what's on it, and
// the way back.
export function lessonPage(id) {
  const l = lessonById(id)
  if (!l) return null
  const near = lessons().filter(x => x.from === l.from && !x.url), i = near.indexOf(near.find(x => x.id === id))
  const arrow = (to, label, sign) => `<button class="icon-btn" data-act="lesson-open" data-id="${esc(to?.id || '')}" aria-label="${label}" ${to ? '' : 'disabled'}>${sign}</button>`
  return [l.title, `<div class="history-head lesson-nav"><span class="small muted">${esc(who(l))} · ${esc(l.section)}</span><span class="res-step">${arrow(near[i - 1], 'Previous lesson', '‹')}<span class="small muted">${i + 1} of ${near.length}</span>${arrow(near[i + 1], 'Next lesson', '›')}</span></div>
    ${l.about ? `<p class="lede">${esc(l.about)}</p>` : ''}${myNote(l)}
    ${l.chart ? chartCard(l) : ''}
    ${l.parts.map(p => `<section class="panel lesson-block"><h2>${esc(p.title)}</h2>${p.at.length ? `<div class="flow-chips">${p.at.map(posChip).join('')}</div>` : ''}${partBody({ ...p, lesson: l })}${p.moves.length ? chips(p.moves, 99) : ''}</section>`).join('')}
    ${lessonButtons(l)}`, 'Lessons', 'lessons:' + l.from]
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
    await removeMany(S.lesson.filter(l => l.from === el.dataset.from))
    toast('Lessons removed')
  },
  ...chartActions,
  // From a round, a move, Home or a sheet of fixes.
  'lesson-open': el => {
    el.closest('dialog')?.close()
    UI.view = 'resources'
    UI.sub.resources = 'lesson:' + el.dataset.id
    scrollTo(0, 0)
  },
  'chart-add': el => {
    const l = lessonById(el.dataset.id), [position, role] = l.chart.at.split('|')
    save({ id: newId('seq'), kind: 'seq', fromMap: l.id, name: l.chart.title, position, role, notes: l.about, nodes: chartNodes(l.chart) })
    toast('Added to your sequences')
  },
}
