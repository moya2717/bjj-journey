// Your moves on screen, at the top of Rolls: one thing to work on, and the four lists it comes from.
import { UI } from '../ui.js'
import { daysAgo, esc, plural } from '../util.js'
import { DAYS, LISTS, coaching, listOf, moveTally } from '../coach.js'
import { more } from './hub.js'
import { lessonLink } from './classnotes.js'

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

// One at a time, on arrows. With too little logged it says so, and the counts below stand on their own.
function coachCard() {
  const list = coaching(), i = Math.min(UI.coachAt || 0, list.length - 1), c = list[i]
  if (!c) return moveTally().rounds < ENOUGH ? '' : '<section class="panel coach-card"><p class="w-lbl">Work on this</p><p class="small">Nothing stands out yet. When the same move keeps landing, on you or for you, it shows up here with the counts behind it.</p></section>'
  const arrow = (d, label, on) => `<button class="icon-btn" data-act="coach-step" data-d="${d}" aria-label="${label}" ${on ? '' : 'disabled'}>${d < 0 ? '‹' : '›'}</button>`
  return `<section class="panel coach-card k-${c.kind}" aria-labelledby="coach-h"><div class="history-head"><p class="w-lbl">${esc(c.label)}</p>${list.length > 1 ? `<span class="res-step">${arrow(-1, 'Previous', i > 0)}<span class="small muted">${i + 1} of ${list.length}</span>${arrow(1, 'Next', i < list.length - 1)}</span>` : ''}</div>
    <h2 id="coach-h">${esc(c.title)}</h2><p class="small">${esc(c.why)}</p>
    <dl class="coach-tips">${c.tips.map(t => `<dt>${esc(t.by)}</dt><dd>${esc(t.text)}${t.lesson ? ' ' + lessonLink(t.lesson) : t.url ? ` <a href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">${esc(t.title || 'Watch')} <span aria-hidden="true">↗</span></a>` : ''}</dd>`).join('')}</dl>
    <div class="row-actions">${c.id ? `<button class="btn sm ghost" data-act="st-move" data-id="${esc(c.id)}">Open the move</button>` : `<button class="btn sm ghost" data-act="fix" data-reason="${esc(c.cause)}">How to fix it</button>`}</div></section>`
}

export const actions = {
  'coach-step': el => { UI.coachAt = Math.max(0, (UI.coachAt || 0) + +el.dataset.d) },
  'moves-list': el => { UI.moveList = el.dataset.k },
  'moves-all': el => { UI.movesAll = !!el.dataset.v },
}
