// Resources, inside Library: what to study next, your teachers' lessons, one page per position, and
// everything there is to look up, with one search over all of it. The rest opens as sub-screens.
import { S, save, remove } from '../store.js'
import { UI } from '../ui.js'
import { POSITIONS } from '../vocab.js'
import { $, cap, esc, newId, plural, sum, toast, trunc, uniq } from '../util.js'
import { fold, isOpen, more, subHead, subOf } from './hub.js'
import { field, openSheet } from '../sheet.js'
import { techById } from '../model.js'
import { masteryButton } from './library.js'
import { GAME_MAPS } from '../maps.js'
import { CHECKLISTS, GLOSSARY, POINTS, RESOURCE_GROUPS } from '../resources.js'
import { videoSearch } from '../catalog.js'
import { VIDEOS, TIPS_INSTRUCTORS } from '../videos.js'
import { actions as videoActions, instructorsHub, libraryHub, videosSection } from './videos.js'
import { actions as lessonActions, lessonPage, lessonsAt, lessonsCards, lessonsHub, wireLessons } from './classnotes.js'
import { opens, who } from '../classnotes.js'
import { OBJECTIVES } from '../objectives.js'
import { PHASES, place } from '../gameplan.js'
import { posLabel } from '../flow.js'
import { FIXES } from '../fixes.js'
import { find } from '../find.js'
import { still } from '../still.js'
import { beltMoves, learned, nextBeltMoves, recordLine, spotRecord, studyNext } from '../studynext.js'

const isAdded = map => S.seq.some(s => s.fromMap === map.id)

// Fold-outs remember whether they're open, so ticking a box doesn't close them.
const folds = (key, open) => `data-fold="${key}" ${isOpen(key, open) ? 'open' : ''}`

function mapTree(map) {
  const children = parentId => map.nodes.filter(n => n.parentId === parentId)
  const node = n => {
    const tech = techById(n.techId), kids = children(n.id)
    return `<li><div class="node ${n.who}">
      <span class="who ${n.who}">${n.who === 'them' ? 'They' : 'You'}</span>
      <span class="node-label">${esc(n.label)}${tech && tech.name !== n.label ? ` <span class="node-tech">(${esc(tech.name)})</span>` : ''}</span>
    </div>${kids.length ? `<ul class="tree">${kids.map(node).join('')}</ul>` : ''}</li>`
  }
  return `<div class="tree-wrap"><ul class="tree">${children(null).map(node).join('')}</ul></div>`
}

// In a list a map starts folded; on a screen of its own (`alone`) it starts open.
function mapCard(map, alone = '') {
  const first = map.nodes.find(n => !n.parentId), reactions = map.nodes.filter(n => n.who === 'them').length
  return `<details class="map-card" ${folds((alone || 'map') + ':' + map.id, !!alone)}>
    <summary><span class="map-title">${esc(map.name)}</span>
      <span class="map-preview"><span class="tag pos">${esc(map.position)}</span>${isAdded(map) ? '<span class="tag good">In my sequences</span>' : ''}</span>
      <span class="small muted">${esc(first?.label || '')}${reactions ? ` → ${plural(reactions, 'reaction')} mapped` : ''}</span></summary>
    <p class="small" style="margin:8px 0 4px;max-width:70ch">${esc(map.summary)}</p>
    ${mapTree(map)}
    <div class="row-actions">${isAdded(map)
      ? `<span class="promoted">In your sequences.</span> <button class="link" data-act="open-map" data-id="${map.id}">Open it</button>`
      : `<button class="btn sm" data-act="add-map" data-id="${map.id}">Add to my sequences</button>`}</div>
  </details>`
}

const linkCard = (item, own) => `<div class="res-item">
  <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="res-name">${esc(item.name)} <span aria-hidden="true">↗</span></a>
  ${item.note ? `<p class="small muted">${esc(item.note)}</p>` : ''}
  ${own ? `<div><button class="mini" data-act="edit-link" data-id="${item.id}">Edit</button></div>` : ''}
</div>`

// A line that opens something: a sub-screen, a page of the app, or a site (those show ↗).
const row = ({ title, sub = '', n = '', url = '', act = '', data = {}, tag = '' }) => {
  const inside = `${act === 'pm-open' ? still(data.k) : ''}<span class="res-row-text">${tag ? `<span class="res-tag">${esc(tag)}</span>` : ''}<b>${esc(title)}</b>${sub ? `<span class="small muted">${esc(sub)}</span>` : ''}</span>${n === '' ? '' : `<span class="res-n">${n}</span>`}<span aria-hidden="true">${url ? '↗' : '›'}</span>`
  return url ? `<a class="res-row" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${inside}</a>`
    : `<button class="res-row" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${inside}</button>`
}
const rows = list => `<div class="res-rows">${list.map(row).join('')}</div>`
const sub = (key, title, line, n) => ({ title, sub: line, n, act: 'open-sub', data: { sub: key } })

export function view() {
  const [kind, ...rest] = subOf('resources').split(':'), screen = SCREENS[kind]?.(rest.join(':'))
  if (screen) return subHead(screen[0], screen[2] || 'Resources', screen[3]) + screen[1]
  return `<div class="page-head"><div><h1>Resources</h1><p class="lede">What to study next, and everything to look up.</p></div></div>
    <label class="field search res-search"><span class="field-label">Search everything here</span><input type="search" id="res-search" value="${esc(UI.resQ)}" placeholder="Try “half guard” or “triangle”" autocomplete="off"></label>
    <div id="res-body">${body()}</div>`
}

export function mount(root) {
  wireLessons(root)
  $('#res-search')?.addEventListener('input', e => { UI.resQ = e.target.value; UI.more = {}; $('#res-body').innerHTML = body(); wireLessons(root) })
}

const body = () => UI.resQ.trim() ? results(UI.resQ) : next() + lessonsCards() + byPosition() + browse()

function results(q) {
  const found = find(q)
  return found.map(([kind, list]) => `<h2 class="section-title">${kind} <span class="small muted">${list.length}</span></h2><div class="res-rows">${more('find:' + kind, list, 4, row)}</div>`).join('')
    || `<p class="muted">Nothing here for “${esc(trunc(q.trim(), 40))}”. Try one word, like a position or a move.</p>`
}

// ---------- What to study next ----------

function next() {
  const spots = studyNext(), i = Math.min(UI.studyAt, spots.length - 1), s = spots[i]
  if (!s) return firstSteps()
  const arrow = (d, label, on) => `<button class="icon-btn" data-act="study-step" data-d="${d}" aria-label="${label}" ${on ? '' : 'disabled'}>${d < 0 ? '‹' : '›'}</button>`
  return `<section class="panel res-next"><div class="history-head"><p class="w-lbl">Study next</p>${spots.length > 1 ? `<span class="res-step">${arrow(-1, 'Previous position', i > 0)}<span class="small muted">${i + 1} of ${spots.length}</span>${arrow(1, 'Next position', i < spots.length - 1)}</span>` : ''}</div>
    <h2>${esc(s.title)}</h2><p class="small">${esc(s.why)}</p>
    ${rows([
      s.cue && { tag: who(s.cue.lesson), title: s.cue.lesson.title, sub: s.cue.text, ...opens(s.cue.lesson) },
      s.cause && { tag: 'Fix', title: s.cause, sub: FIXES[s.cause].cues[0], act: 'fix', data: { reason: s.cause } },
      s.map && { tag: 'Game map', title: s.map.name, sub: s.map.summary, act: 'open-sub', data: { sub: 'map:' + s.map.id } },
      s.video && { tag: 'Video', title: s.video.title, sub: s.video.by, url: s.video.url },
      { title: 'Everything on this position', act: 'open-sub', data: { sub: 'at:' + s.k.split('|')[0] } },
    ].filter(Boolean))}</section>`
}

// Nothing to go by yet: the next moves on their belt checklist.
function firstSteps() {
  const belt = nextBeltMoves()
  return `<section class="panel res-next"><p class="w-lbl">Study next</p>
    <p class="small">Once you log a round that didn’t go your way, this picks what to study from it. ${belt?.moves.length ? `Until then, these are next on ${esc(belt.list.title.toLowerCase())}.` : ''}</p>
    ${rows([...(belt?.moves || []).map(t => ({ title: t.name, sub: `${t.position} · ${t.type}`, act: 'lib-open', data: { move: t.id } })), sub('belts', 'Belt checklists', beltLine())])}</section>`
}

// ---------- By position ----------

// The eight most rounds go through come first; the rest are a tap away.
const MAIN = ['Standing', 'Closed guard', 'Half guard', 'Open guard', 'Side control', 'Mount', 'Back', 'Turtle']
const byPosition = () => `<h2 class="section-title">By position</h2><p class="small muted">Lessons, maps, moves and videos for one position, together.</p>
  <div class="chips pics res-spots">${[...MAIN, ...(UI.more.spots ? POSITIONS.filter(p => !MAIN.includes(p)) : [])].map(p => `<button class="pill" data-act="open-sub" data-sub="at:${esc(p)}">${still(p)}${esc(p)}</button>`).join('')}
    ${UI.more.spots ? '' : `<button class="pill more" data-act="show-more" data-k="spots" data-n="${POSITIONS.length}">${POSITIONS.length - MAIN.length} more</button>`}</div>`

function positionHub(pos) {
  const sides = ['Neutral', 'Top', 'Bottom'].map(role => pos + '|' + role).filter(k => OBJECTIVES[k])
  const lessons = lessonsAt(pos), maps = GAME_MAPS.filter(m => m.position === pos), belt = uniq(CHECKLISTS.flatMap(beltMoves)).filter(t => t.position === pos)
  return `<div class="res-rows">${sides.map(k => row({ title: cap(place(k)), sub: spotRecord(k).n ? recordLine(spotRecord(k)) : 'Objectives, key details and moves', act: 'pm-open', data: { k, from: 'resources' } })).join('')}</div>
    ${lessons}
    ${maps.length ? `<h2 class="section-title">Game maps</h2><div class="stack">${maps.map(m => mapCard(m)).join('')}</div>` : ''}
    ${belt.length ? fold('res-belt', `<b>Belt checklist moves</b><span class="small muted">${belt.filter(learned).length} of ${belt.length} hit in sparring</span>`, checkRows(belt)) : ''}
    ${videosSection({ pos })}`
}

// ---------- Everything else ----------

const beltLine = () => { const all = CHECKLISTS.flatMap(beltMoves); return `${all.filter(learned).length} of ${all.length} hit in sparring` }

function browse() {
  const added = GAME_MAPS.filter(isAdded).length, saved = S.link.length, sites = sum(RESOURCE_GROUPS, g => g.items.length)
  return `<h2 class="section-title">Look it up</h2>${rows([
      sub('positions', 'Position pages', 'Objectives, mistakes and how it goes for you', Object.values(OBJECTIVES).filter(o => !o.shared).length),
      sub('maps', 'Game maps', added ? `Your move, their reaction. ${added} in your sequences` : 'Your move, their reaction, your answer', GAME_MAPS.length),
      sub('belts', 'Belt checklists', beltLine()),
      sub('glossary', 'Glossary', 'Terms you’ll hear on the mat', GLOSSARY.length),
      sub('points', 'Competition points', 'IBJJF scoring at a glance'),
    ])}
    <h2 class="section-title">Watch</h2>${rows([
      sub('videos', 'Video library', 'Checked by hand, by position and creator', VIDEOS.length),
      sub('instructors', 'Instructors on bjj.tips', 'Their videos and courses', TIPS_INSTRUCTORS.length),
      { title: 'Video notes and fixes', sub: 'What you watched, and cues for common mistakes', n: S.study.length || '', act: 'tab', data: { view: 'study' } },
    ])}
    <h2 class="section-title">Links</h2>${rows([
      ...(saved ? [sub('links', 'My links', '', saved)] : []),
      { title: 'Save a link', sub: 'An instructional, video or article to come back to', act: 'new-link' },
      sub('sites', 'Websites and courses', 'Study guides, channels, courses, rules and reading', sites),
    ])}`
}

// Each sub-screen: its title, what's on it, and where Back goes if that isn't Resources. Some take what comes after
// the colon, like 'at:Mount'.
const SCREENS = {
  at: pos => [pos, positionHub(pos)],
  map: id => { const m = GAME_MAPS.find(m => m.id === id); return ['Game map', m ? mapCard(m, 'one-map') : ''] },
  lessons: only => [only.split(':')[0] || 'Lessons', lessonsHub(only), ...(only ? ['Lessons', 'lessons'] : [])],
  lesson: lessonPage,
  positions: () => ['Position pages', `<p class="small muted" style="margin-bottom:10px;max-width:70ch">Every position as a map: what to work on there, how it goes for you, the chains out of it and videos.</p>
      ${PHASES.filter(p => p.id !== 'subs').map(p => `<h3 class="map-group">${p.label}</h3><div class="chips pics pm-index">${p.keys.filter(k => OBJECTIVES[k] && !OBJECTIVES[k].shared).map(k => `<button class="pill" data-act="pm-open" data-k="${esc(k)}" data-from="resources">${still(k)}${esc(k.startsWith('Leg') ? posLabel(k) : cap(place(k)))}</button>`).join('')}</div>`).join('')}`],
  videos: () => ['Video library', libraryHub()],
  instructors: () => ['Instructors on bjj.tips', instructorsHub()],
  maps: () => ['Game maps', `
      <p class="small muted" style="margin-bottom:10px;max-width:70ch">Decision trees for common positions: your move, how partners usually react, and an answer for each. Add one to Sequences, then edit it and log rolls against it.</p>
      ${MAP_GROUPS.map(([role, title]) => {
        const maps = GAME_MAPS.filter(m => m.role === role)
        return maps.length ? `<h3 class="map-group">${title} <span class="small muted">${maps.length}</span></h3><div class="stack">${maps.map(m => mapCard(m)).join('')}</div>` : ''
      }).join('')}`],
  belts: () => ['Belt checklists', `
      <p class="small muted" style="margin-bottom:10px;max-width:70ch">The moves most coaches expect you to know before the next belt. Each climbs four levels: seen it, drilled it, hit it in sparring, hit it on a higher belt. Your logs fill these in; tap a level to raise it yourself.</p>
      <div class="stack">${CHECKLISTS.map(checklist).join('')}</div>`],
  glossary: () => ['Glossary', `<p class="small muted">${GLOSSARY.length} terms you’ll hear on the mat</p>
      <dl class="glossary">${GLOSSARY.map(([term, meaning]) => `<dt>${esc(term)}</dt><dd>${esc(meaning)}</dd>`).join('')}</dl>`],
  points: () => ['Competition points', `<p class="small muted">IBJJF scoring at a glance</p>
      <div class="table-scroll" style="margin-top:10px"><table><thead><tr><th scope="col">Position</th><th scope="col">Points</th></tr></thead>
        <tbody>${POINTS.table.map(([what, pts]) => `<tr><td>${esc(what)}</td><td>${pts}</td></tr>`).join('')}</tbody></table></div>
      <ul class="small" style="margin:10px 0 0;padding-left:18px">${POINTS.notes.map(n => `<li style="margin:4px 0">${esc(n)}</li>`).join('')}</ul>
      <p class="small muted" style="margin-top:8px">Rules change. Check the current rule book on <a href="https://ibjjf.com/" target="_blank" rel="noopener noreferrer">ibjjf.com</a> before you compete.</p>`],
  links: () => {
    const mine = [...S.link].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    return ['My links', `<div class="row-actions" style="margin-bottom:10px"><button class="btn sm" data-act="new-link">Save a link</button></div>
      ${mine.length ? `<div class="res-grid">${more('links', mine, 10, l => linkCard(l, true))}</div>` : '<p class="muted">Save instructionals, videos and articles you want to come back to.</p>'}`]
  },
  sites: () => ['Websites and courses', RESOURCE_GROUPS.map(g => `<h3 class="map-group">${esc(g.title)}</h3><div class="res-grid">${g.items.map(i => linkCard(i, false)).join('')}</div>`).join('')],
}

const checkRows = moves => `<ul class="checklist">${moves.map(t => `<li>
      <span class="check-name">${esc(t.name)} <span class="small muted">${esc(t.position)}</span></span>
      ${masteryButton(t)}
      <a class="mini" href="${esc(t.link || videoSearch(t.name))}" target="_blank" rel="noopener noreferrer">Video</a>
    </li>`).join('')}</ul>`

function checklist(list) {
  const moves = beltMoves(list), n = moves.filter(learned).length
  return `<details class="map-card" ${folds('list:' + list.id)}>
    <summary><span class="map-title">${esc(list.title)}</span><span class="small muted">${n} of ${moves.length} hit in sparring</span></summary>
    <div class="meter good" style="margin:10px 0"><span style="width:${Math.max(2, n / moves.length * 100)}%"></span></div>
    <p class="small" style="margin-bottom:8px">${esc(list.note)}</p>
    ${checkRows(moves)}
  </details>`
}

const MAP_GROUPS = [['Top', 'Attacking from top'], ['Bottom', 'From bottom'], ['Neutral', 'Standing']]

function linkForm(id) {
  const l = id ? S.link.find(x => x.id === id) : { name: '', url: '', note: '' }
  if (!l) return
  openSheet(id ? 'Edit link' : 'Save a link', `
    ${field('Title', `<input type="text" name="name" id="l-name" value="${esc(l.name)}" placeholder="Half guard instructional" required>`)}
    ${field('Link', `<input type="url" name="url" id="l-url" value="${esc(l.url)}" placeholder="https://" inputmode="url" required>`)}
    ${field('Why it’s useful', `<textarea name="note" id="l-note" rows="2" placeholder="Volume 2 covers the knee shield">${esc(l.note)}</textarea>`)}
    <p class="form-error" id="form-error"></p>`, {
    submitLabel: id ? 'Save' : 'Save link',
    onDelete: id ? () => remove(l) : null,
    onSubmit: fd => {
      const name = fd.get('name').trim(), url = fd.get('url').trim()
      if (!name || !/^https?:\/\//i.test(url)) { $('#form-error').textContent = 'Add a title and a link that starts with https://'; return false }
      save({ ...(id ? l : {}), id: id || newId('link'), kind: 'link', name, url, note: fd.get('note').trim() })
    },
  })
}

export const actions = {
  ...videoActions,
  ...lessonActions,
  // Coming in from another screen starts at the top, not in your last search.
  'resources': () => { UI.view = 'resources'; UI.sub.resources = UI.resQ = ''; scrollTo(0, 0) },
  'study-step': el => { UI.studyAt = Math.max(0, UI.studyAt + +el.dataset.d) },
  'new-link': () => linkForm(),
  'edit-link': el => linkForm(el.dataset.id),
  'add-map': el => {
    const map = GAME_MAPS.find(m => m.id === el.dataset.id)
    if (!map || isAdded(map)) return
    const ids = Object.fromEntries(map.nodes.map(n => [n.id, newId('n')]))
    save({ id: newId('seq'), kind: 'seq', fromMap: map.id, name: map.name, position: map.position, role: map.role, notes: map.summary,
      nodes: map.nodes.map(n => ({ ...n, id: ids[n.id], parentId: n.parentId ? ids[n.parentId] : null })) })
    toast('Added to your sequences')
  },
  'open-map': el => {
    const seq = S.seq.find(s => s.fromMap === el.dataset.id)
    if (seq) { UI.seqSel = seq.id; UI.view = 'sequences'; scrollTo(0, 0) }
  },
}
