// Shared layout for screens that open on a summary, like Profile and Stats: tiles that open sub-screens,
// lists that show the first few with "Show more", and folds that remember whether they're open.
import { UI } from '../ui.js'
import { esc } from '../util.js'

export const subOf = view => UI.sub[view] || ''

// A tile: a label, one key number, a short line and an optional sparkline. It opens a sub-screen
// of this screen, or with `view` one of another screen. A tap on the sparkline reads out a bar
// instead, so those tiles show a › for the part that opens.
export const tile = (sub, label, big, small, { view = '', spark = '', cls = '' } = {}) =>
  `<button class="dojo-tile ${cls}" data-act="${view ? 'goto' : 'open-sub'}" ${view ? `data-view="${view}" data-anchor="${sub}"` : `data-sub="${sub}"`}>
    ${spark ? '<span class="tile-go" aria-hidden="true">›</span>' : ''}<span class="w-lbl">${label}</span><span class="dojo-big">${big}</span>${spark}<span class="dojo-small">${small}</span></button>`

export const subHead = (label, back, to = '') => `<div class="sub-head"><button class="btn sm ghost" data-act="open-sub" data-sub="${to}">‹ ${esc(back)}</button><h1>${esc(label)}</h1></div>`

// The first n items, and a button for the next n.
export const moreButton = (key, total, n) => {
  const left = total - (UI.more[key] || n)
  return left > 0 ? `<button class="btn ghost show-more" data-act="show-more" data-k="${key}" data-n="${n}">Show ${Math.min(n, left)} more${left > n ? ` <span class="muted">of ${left}</span>` : ''}</button>` : ''
}
export const more = (key, items, n, render) => items.slice(0, UI.more[key] || n).map(render).join('') + moreButton(key, items.length, n)

// One big number with what it counts under it.
export const figure = (big, lbl) => `<div class="figure"><div class="big">${big}</div><div class="lbl">${lbl}</div></div>`

// Folds stay open or closed the way you left them, on this device.
const KEY = 'bjj-folds'
let folds = {}
try { folds = JSON.parse(localStorage.getItem(KEY)) || {} } catch {}
export const isOpen = (key, open = false) => folds[key] ?? open
export const fold = (key, summary, body, open = false) =>
  `<details class="fold" data-fold="${esc(key)}" ${isOpen(key, open) ? 'open' : ''}><summary>${summary}<span aria-hidden="true">›</span></summary>${body}</details>`

// A link to another site, and a fold of videos: [{ title, url }].
export const out = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} <span aria-hidden="true">↗</span></a>`
export const videoList = (videos, key) => videos?.length ? fold(key, `<b>Videos</b><span class="small muted">${videos.length}</span>`, `<ul class="lesson-videos">${videos.map(v => `<li>${out(v.url, esc(v.title))}</li>`).join('')}</ul>`) : ''

document.addEventListener('toggle', e => {
  const d = e.target
  if (!d.dataset?.fold) return
  folds[d.dataset.fold] = d.open
  try { localStorage.setItem(KEY, JSON.stringify(folds)) } catch {}
}, true)

export const actions = {
  'open-sub': el => { UI.sub[UI.view] = el.dataset.sub; scrollTo(0, 0) },
  'show-more': el => { UI.more[el.dataset.k] = (UI.more[el.dataset.k] || +el.dataset.n) + +el.dataset.n },
}
