// A lesson's flow chart on screen: one step at a time, with what they might do as the way to the next one, and all of
// its steps under it. It can go into your sequences, where the quiz and the live roll use it.
import { S } from '../store.js'
import { UI } from '../ui.js'
import { esc } from '../util.js'
import { techById } from '../model.js'
import { fold, videoList } from './hub.js'

// Where a step goes, in a line for each thing they might do and one for your own choices.
const arrows = ({ next }) => [...next.filter(a => a.they).map(a => `${esc(a.they)} → ${a.to}`), next.some(a => !a.they) && `Your choice → ${next.filter(a => !a.they).map(a => a.to).join(', ')}`].filter(Boolean).join('<br>')
const nameOf = (steps, n) => `${n}. ${steps[n - 1].title}`

export function chartCard({ id, chart: { title, steps } }) {
  const path = UI.chart?.id === id ? UI.chart.path : [1], n = path.at(-1), s = steps[n - 1], tech = techById(s.techId)
  const seq = S.seq.find(x => x.fromMap === id), go = a => `<button class="res-row" data-act="chart-go" data-id="${esc(id)}" data-to="${a.to}"><span class="res-row-text">${a.they ? `<span class="res-tag">${esc(a.they)}</span>` : ''}<b>${path.includes(a.to) ? 'Back to ' : ''}${esc(nameOf(steps, a.to))}</b></span><span aria-hidden="true">›</span></button>`
  const theirs = s.next.filter(a => a.they), yours = s.next.filter(a => !a.they), group = (label, ways) => ways.length ? `<p class="flow-sub">${label}</p><div class="res-rows">${ways.map(go).join('')}</div>` : ''
  return `<section class="panel chart" aria-labelledby="chart-h"><div class="history-head"><p class="w-lbl">${esc(title)}</p><span class="small muted">Step ${n} of ${steps.length}</span></div>
    <h2 id="chart-h">${esc(nameOf(steps, n))}</h2>
    ${s.tip ? `<p>${esc(s.tip)}</p>` : ''}
    ${group('What do they do?', theirs)}${group(theirs.length ? 'Or you choose' : 'Your next move', yours)}
    ${s.next.length ? '' : '<p class="small muted">That’s the end of this road.</p>'}
    <div class="row-actions">${path.length > 1 ? `<button class="btn sm ghost" data-act="chart-back">‹ Back a step</button><button class="btn sm ghost" data-act="chart-go" data-id="${esc(id)}" data-to="1">Start over</button>` : ''}${tech ? `<button class="btn sm ghost" data-act="lib-open" data-move="${esc(s.techId)}">Open the move</button>` : ''}</div>
    ${videoList(s.videos, `chart:${id}:${n}`)}
    ${fold('chart:' + id, `<b>The whole chart</b><span class="small muted">${steps.length} steps</span>`, `<ol class="chart-steps">${steps.map((x, i) => `<li><button class="link" data-act="chart-go" data-id="${esc(id)}" data-to="${i + 1}">${esc(x.title)}</button>${x.next.length ? `<span class="small muted">${arrows(x)}</span>` : ''}</li>`).join('')}</ol>`)}
    <div class="row-actions">${seq ? `<span class="promoted">In your sequences.</span> <button class="link" data-act="open-seq" data-id="${esc(seq.id)}">Open it</button>` : `<button class="btn sm" data-act="chart-add" data-id="${esc(id)}">Practice it: add to my sequences</button>`}</div></section>`
}

export const actions = {
  // The first step starts a new path; a step from the list opens on its own.
  'chart-go': el => {
    const id = el.dataset.id, to = +el.dataset.to, path = UI.chart?.id === id ? UI.chart.path : [1]
    UI.chart = { id, path: to === 1 ? [1] : [...path, to] }
  },
  'chart-back': () => { UI.chart = { ...UI.chart, path: UI.chart.path.slice(0, -1) } },
}
