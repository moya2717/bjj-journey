// Your moves on screen, at the top of Rolls: what your rounds say about the one thing you're working on, then what else
// they show, and the four lists it comes from.
import { UI } from '../ui.js'
import { cap, daysAgo, esc, plural } from '../util.js'
import { place } from '../gameplan.js'
import { DAYS, LISTS, coaching, listOf, moveTally } from '../coach.js'
import { more } from './hub.js'
import { lessonLink } from './classnotes.js'
import { bring } from '../bring.js'
import { recordLine, spotRecord } from '../studynext.js'

const ENOUGH = 3 // rounds, before an empty card explains itself

export function movesPanel() {
  const from = UI.movesAll ? '' : daysAgo(DAYS - 1), { rounds } = moveTally(from)
  if (!moveTally().rounds) return ''
  const pick = LISTS.find(l => l.k === UI.moveList) || LISTS[0], list = listOf(pick.k, from), max = list[0]?.[pick.k] || 1
  return `${coachCard()}
    <section class="panel moves-panel" aria-labelledby="moves-h"><div class="history-head"><h2 id="moves-h">Your moves</h2>
      <div class="seg" role="group" aria-label="Show">${[[false, `${DAYS} days`], [true, 'All']].map(([all, label]) => `<button data-act="moves-all" data-v="${all ? 1 : ''}" aria-pressed="${!!UI.movesAll === all}">${label}</button>`).join('')}</div></div>
      <div class="move-lists" role="group" aria-label="Which list">${LISTS.map(l => `<button class="move-list l-${l.k}" data-act="moves-list" data-k="${l.k}" aria-pressed="${l === pick}"><b>${listOf(l.k, from).length}</b><span>${l.label}</span></button>`).join('')}</div>
      ${list.length ? `<ul class="list">${more('moves:' + pick.k, list, 5, x => `<li><button class="move-count l-${pick.k}" data-act="st-move" data-id="${esc(x.id)}"><span class="move-count-name">${esc(x.t.name)}<span class="small muted">${esc(pick.line(x))}</span></span><span class="meter" aria-hidden="true"><span style="width:${x[pick.k] / max * 100}%"></span></span><b>${x[pick.k]}</b></button></li>`)}</ul>`
        : `<p class="small muted">${pick.none}</p>`}
      <p class="small muted">Counted from ${plural(rounds, 'round')} you logged moves for.</p></section>`
}

// What you're working on leads, with the card that's about the same move when there is one, else how your rounds from
// there went.
function cards() {
  const now = bring(), list = coaching(), about = now && list.find(c => c.id && [now.caught, now.techId].includes(c.id))
  if (!now || (!about && !now.k)) return list
  return [{ ...(about || { kind: 'now', why: `${cap(place(now.k))}. ${recordLine(spotRecord(now.k))}`, tips: [] }), title: now.text, label: 'What you’re working on', now: true }, ...list.filter(c => c !== about)]
}
// The kinds you can make the one thing. A pattern or a cheer isn't something to bring to class.
const WORKABLE = ['fix', 'sharpen', 'build', 'steal']

// One at a time, on arrows. With too little logged it says so, and the counts below stand on their own.
function coachCard() {
  const list = moveTally().rounds < ENOUGH ? coaching() : cards(), i = Math.min(UI.coachAt || 0, list.length - 1), c = list[i]
  if (!c) return moveTally().rounds < ENOUGH ? '' : '<section class="panel coach-card"><p class="w-lbl">Work on this</p><p class="small">Nothing stands out yet. When the same move keeps landing, on you or for you, it shows up here with the counts behind it.</p></section>'
  const arrow = (d, label, on) => `<button class="icon-btn" data-act="coach-step" data-d="${d}" aria-label="${label}" ${on ? '' : 'disabled'}>${d < 0 ? '‹' : '›'}</button>`
  return `<section class="panel coach-card k-${c.kind}" aria-labelledby="coach-h"><div class="history-head"><p class="w-lbl">${esc(c.label)}</p>${list.length > 1 ? `<span class="res-step">${arrow(-1, 'Previous', i > 0)}<span class="small muted">${i + 1} of ${list.length}</span>${arrow(1, 'Next', i < list.length - 1)}</span>` : ''}</div>
    <h2 id="coach-h">${esc(c.title)}</h2><p class="small">${esc(c.why)}</p>
    ${c.tips.length ? `<dl class="coach-tips">${c.tips.map(t => `<dt>${esc(t.by)}</dt><dd>${esc(t.text)}${t.lesson ? ' ' + lessonLink(t.lesson) : t.url ? ` <a href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">${esc(t.title || 'Watch')} <span aria-hidden="true">↗</span></a>` : ''}</dd>`).join('')}</dl>` : ''}
    <div class="row-actions">${!c.now && WORKABLE.includes(c.kind) ? `<button class="btn sm" data-act="work-on" data-text="${esc(c.title)}" data-k="${esc(c.at || '')}" data-cause="${esc(c.kind === 'fix' ? c.cause : '')}" data-tech="${esc(c.kind === 'fix' ? c.answer : c.id)}" data-caught="${esc(c.kind === 'fix' ? c.id : '')}">Work on this</button>` : ''}${c.id ? `<button class="btn sm ghost" data-act="st-move" data-id="${esc(c.id)}">Open the move</button>` : !c.cause ? '' : `<button class="btn sm ghost" data-act="fix" data-reason="${esc(c.cause)}">How to fix it</button>`}</div></section>`
}

export const actions = {
  'coach-step': el => { UI.coachAt = Math.max(0, (UI.coachAt || 0) + +el.dataset.d) },
  'moves-list': el => { UI.moveList = el.dataset.k },
  'moves-all': el => { UI.movesAll = !!el.dataset.v },
}
