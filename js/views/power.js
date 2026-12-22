// Your power level on screen: the page behind the number on your fighter's card, the badges, and the moment you
// reach a new form. The rules are in js/power.js and the energy is drawn by js/aura.js.
import { S, save } from '../store.js'
import { UI } from '../ui.js'
import { $, esc, fmtMonthY, parseD, plural } from '../util.js'
import { ARCS, FORMS, SOURCES, feats, power, won } from '../power.js'
import { loadPlan } from '../loadplan.js'
import { suggestion } from '../today.js'
import { animate, calm, glow, myLook } from './fighter.js'

const big = n => n.toLocaleString()
const day = d => parseD(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

// ---------- The badges: a shape for each arc and a drawing of its own for each achievement ----------

const SHAPES = {
  training: 'M32 3l25 14.500v29L32 61 7 46.500v-29z', rest: 'M32 4a28 28 0 1 0 0 56 28 28 0 0 0 0-56z', technique: 'M32 2l30 30-30 30L2 32z',
  spirit: 'M32 2c5 10 25 17 25 36a25 25 0 0 1-50 0C7 27 15 22 18 13c4 3 6 6 7 10 5-5 8-12 7-21z', arena: 'M8 5h48v32c0 12-12 20-24 25C20 57 8 49 8 37z',
}
const ART = {
  first: 'M3 18h18M7 18a5 5 0 0 1 10 0M12 6v3M5 10l2 2M19 10l-2 2', hundred: '100', road: 'M4 9c2 2 4 1 5 0l5 4c3 1 6 1 6 4H4zM11 10.500l-1.500 2M13.500 12.500l-1.500 2', far: 'M6 20c7 0 0-8 6-8s0-8 6-8M4.500 20h3M16.500 4h3',
  heavy: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10', rounds: 'M12 21a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15zM12 10v4l2.500 1.500M10 3h4', three: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM8 19a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM16 19a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', gauge: 'M4 17a8 8 0 0 1 16 0M12 17l8-9M17 5l3 3 1-4',
  recharge: 'M20 14A8 8 0 1 1 10 4a6.500 6.500 0 0 0 10 10z', calm: 'M6 16c2-2 1-9 6-9s4 7 6 9zM10 19a2 2 0 0 0 4 0M12 4v3', tide: 'M3 8c3-3 6 3 9 0s6 3 9 0M3 13c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0', back: 'M5 13a7 7 0 1 0 2-5.500M5 4v5h5',
  pages: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13', library: 'M5 4v16M5 4h4v16H5M9 7h4v13H9M13.500 8l4-1 3 12.500-4 1z', sides: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 3v18M4 7.500l16 9M20 7.500l-16 9', combo: 'M5 5l3 6-3 1 4 7M12 4l3 6-3 1 3 6M18 7l2 5-2 1 2 5',
  signature: 'M3 18c4-9 6-13 8-13s-2 11 1 11 3-6 5-6 1 5 4 4M4 21h15', secret: 'M12 4c5 0 7 3 7 7 0 5-4 9-7 9s-7-4-7-9c0-4 2-7 7-7zM8 11h3M13 11h3M10 16h4', finish: 'M12 2.500l2 6 6-1.500-4 5 4 5-6-1.500-2 6-2-6L4 17l4-5-4-5 6 1.500z',
  miss: 'M20 12a8 8 0 1 1-8-8M16 12a4 4 0 1 1-4-4M14 4h6v6', last: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM8.500 12l2.500 2.500 4.500-5', eight: '8', slip: 'M11 4H5v16h6M10 12h10M16 8l4 4-4 4',
  tape: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4', payback: 'M4 8h15l-4-4M20 16H5l4 4', walkout: 'M5 21V4M5 5h14l-4 4 4 4H5', gun: 'M5 21V4M5 5h14v8H5M9.500 5v8M14.500 5v8M5 9h14',
  both: 'M9 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM15 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z', exam: 'M3 9h18M3 13h18M10 7h4v8h-4zM10 15l-3 6M14 15l3 6', underdog: 'M12 21V8M6 13l6-6 6 6M5 3h14', rival: 'M5 4l14 14M19 4L5 18M3.500 15l5 5M20.500 15l-5 5', bracket: 'M4 4h6v7h5M4 20h6v-9M4 4v0M15 11h5M17.500 8.500l3 2.500-3 2.500',
}
const badge = f => {
  const art = ART[f.id], shape = SHAPES[f.arc]
  return `<svg class="badge ${f.got ? 'got' : ''}" viewBox="0 0 64 64" aria-hidden="true"><path d="${shape}"/><path class="rim" d="${shape}" transform="translate(4.500 4.500) scale(.86)"/>${/^\d+$/.test(art) ? `<text x="32" y="${art.length > 1 ? 39 : 43}" font-size="${art.length > 1 ? 19 : 30}">${art}</text>` : `<g transform="translate(17 ${f.arc === 'spirit' ? 22 : 17}) scale(1.25)"><path class="art" d="${art}"/></g>`}</svg>`
}

// ---------- On your fighter's card ----------

export const powerButton = () => `<button class="room-lv power-lv" data-act="goto" data-view="athlete" data-anchor="power"><b>${big(power().total)}</b><span>power level</span></button>`
export function powerLine() {
  const p = power()
  return `<span class="xpbar" aria-hidden="true"><span style="width:${Math.max(3, Math.round(p.into * 100))}%"></span></span>
    <p class="small muted room-next"><b>${p.form.name}.</b> ${p.next ? `${big(p.left)} to ${p.next.name}.` : 'The highest form there is. The number keeps going.'} ${plural(won().length, 'achievement')} so far.</p>`
}

// ---------- The page ----------

// Never a push to do more: a full week, or a day the app says to rest, gets told so.
function pace(p) {
  const plan = loadPlan(), full = plan.known && ['over', 'high'].includes(plan.state)
  if (full || suggestion().kind === 'rest') return 'You’ve done plenty, so let it wait. Nothing runs down while you rest, and a real day off counts too.'
  return p.next ? 'A steady week with a day off is worth about 600. Nothing runs down while you rest.' : 'Nothing runs down while you rest.'
}

export function powerPage() {
  const p = power(), seen = FORMS[UI.form ?? p.form.i], most = Math.max(1, ...Object.values(p.by)), all = feats(), n = won().length
  const form = f => {
    const got = f.i <= p.form.i, text = got ? p.reached[f.i] ? `Reached ${fmtMonthY(p.reached[f.i])}` : 'Where everyone starts' : f === p.next ? `${big(p.left)} to go` : big(f.at)
    const name = got || f === p.next ? f.name : '? ? ?'
    return `<li class="${got ? 'got' : ''}">${got ? `<button data-act="form-see" data-i="${f.i}" aria-pressed="${f === seen}">` : '<div>'}<i>${f.i + 1}</i><b>${name}</b><span class="small muted">${text}</span>${got ? '</button>' : '</div>'}</li>`
  }
  return `<section class="panel wide power-top" aria-labelledby="power-h"><h2 class="sr" id="power-h">Power level</h2>
      <div class="power-scene"><canvas id="aura" data-form="${seen.i}" role="img" aria-label="Your fighter in ${seen.name} form"></canvas><p>${seen === p.form ? 'Your form now' : 'How it looked'}<b>${seen.name}</b></p></div>
      <p class="power-n"><b class="big">${big(p.total)}</b> <span class="muted">power</span></p>
      <span class="xpbar" aria-hidden="true"><span style="width:${Math.max(3, Math.round(p.into * 100))}%"></span></span>
      <p>${p.next ? `<b>${big(p.left)}</b> more and you reach <b>${p.next.name}</b>.` : 'You’ve reached the highest form. The number keeps going.'}</p><p class="small muted">${pace(p)}</p></section>
    <section class="panel wide titled feats" id="feats" aria-labelledby="feats-h"><h2 id="feats-h">Achievements</h2><p><b>${n} of ${all.length}</b>, all from your log.</p>
      ${Object.entries(ARCS).map(([k, name]) => arc(name, all.filter(f => f.arc === k))).join('')}</section>
    <section class="panel titled" aria-labelledby="from-h"><h2 id="from-h">Where it comes from</h2>
      <ul class="gear-rows full">${Object.entries(SOURCES).map(([k, [name, how]]) => `<li><span class="gear-name">${name}</span><b>${big(p.by[k])}</b><span class="meter mat"><span style="width:${p.by[k] / most * 100}%"></span></span><span class="small muted">${how}</span></li>`).join('')}</ul>
      <p class="small muted">The week before a race or a competition counts in full, trained or rested. Your BJJ level is a different thing: that’s how much jiu-jitsu you know, and it’s on your Skill tree.</p></section>
    <section class="panel titled" aria-labelledby="forms-h"><h2 id="forms-h">Forms</h2><ol class="forms">${FORMS.map(form).join('')}</ol><p class="small muted">Tap one you’ve reached to see it again.</p></section>`
}

function arc(name, list) {
  const open = list.find(f => f.id === UI.feat)
  return `<h3>${name} <span class="muted">${list.filter(f => f.got).length} of ${list.length}</span></h3>
    <div class="badges">${list.map(f => `<button data-act="feat" data-k="${f.id}" aria-expanded="${f === open}" class="${f.got ? 'got' : ''}">${badge(f)}<b>${esc(f.name)}</b><span>${f.got ? f.date ? fmtMonthY(f.date) : 'Done' : `${big(f.n)} of ${big(f.goal)}`}</span></button>`).join('')}</div>
    ${open ? `<div class="feat-more" aria-live="polite"><p><b>${esc(open.name)}.</b> ${esc(open.how)}</p>${open.got ? `<p class="small muted">${open.date ? `Yours since ${day(open.date)}.` : 'Yours.'}</p>` : `<span class="meter mat"><span style="width:${Math.max(3, open.n / open.goal * 100)}%"></span></span><p class="small muted">${big(open.n)} of ${big(open.goal)} so far. No rush, it all stays.</p>`}</div>` : ''}`
}

export function mount(root) {
  const canvas = root.querySelector('#aura')
  if (canvas) animate(canvas, { look: myLook(), box: [55, -4, 250], glow: glow(+canvas.dataset.form) })
}

// ---------- Reaching a new form ----------

// settings.risen is the highest form you've been shown. The first time, everything you'd already logged is counted
// up in front of you, form by form. After that, one screen each time you reach the next one, and never while a form or a
// roll is open.
let waiting
export function greet() {
  clearTimeout(waiting)
  waiting = setTimeout(() => {
    const p = power(), seen = S.settings.risen
    if (p.form.i <= (seen ?? 0) || document.querySelector('dialog[open]') || (UI.sim && !UI.sim.over)) return
    rise(p, seen ?? 0, seen == null && S.session.length + S.activity.length > 20)
  }, 500)
}

function rise(p, from, first) {
  const d = document.body.appendChild(document.createElement('dialog')), earned = won().length
  d.id = 'rise'
  d.setAttribute('aria-labelledby', 'rise-h')
  d.innerHTML = `<div class="rise"><p class="w-lbl">${first ? 'Everything you’ve logged, counted' : 'New form'}</p><canvas aria-hidden="true"></canvas>
    <p class="rise-n"><b class="big">${big(p.total)}</b><span>power level</span></p><h1 id="rise-h" tabindex="-1">${p.form.name}</h1>
    <p>${first ? `You start here, with ${plural(earned, 'achievement')} already yours. Training, real rest, new moves and getting back up all add to it.` : 'All of it earned on the mat, on the road and on your days off.'}</p>
    <button class="btn" data-see>${first ? 'See what you’ve earned' : 'See it'}</button><button class="link" data-close>${first ? 'Later' : 'Back to it'}</button></div>`
  const close = see => { d.returnValue = see ? 'see' : ''; d.close() }
  $('[data-see]', d).onclick = () => close(true)
  $('[data-close]', d).onclick = () => close(false)
  d.addEventListener('close', () => { const see = d.returnValue === 'see'; d.remove(); if (see) { UI.view = 'athlete'; UI.sub.athlete = 'power'; UI.form = null; scrollTo(0, 0) } save({ ...S.settings, risen: p.form.i }) })
  d.showModal()
  $('h1', d).focus({ preventScroll: true })
  climb(d, p, from)
}

// Counts up to where you are, and your fighter lights up through each form on the way.
function climb(d, p, from) {
  const canvas = $('canvas', d), number = $('.rise-n b', d), name = $('h1', d), lit = glow(p.form.i), long = 1100 + 260 * (p.form.i - from), start = performance.now(), low = FORMS[from].at
  if (!calm()) lit.now = t => {
    const x = Math.min(1, Math.max(0, (t - start) / long)), n = Math.round(low + (p.total - low) * x * x * (3 - 2 * x)), at = FORMS.filter(f => f.at <= n).pop()
    if (d.classList.contains('up')) return
    lit.form = at.i; lit.k = .35 + .65 * x
    number.textContent = big(n); if (name.textContent !== at.name) name.textContent = at.name
    if (x === 1) { d.classList.add('up'); canvas.play([['ready', 200], ['win', 240], ['win', 1400], ['stand', 420]]) }
  }
  else d.classList.add('up')
  animate(canvas, { look: myLook(), box: [55, -12, 250], glow: lit })
}

export const actions = {
  'form-see': el => { UI.form = +el.dataset.i },
  'feat': el => { UI.feat = UI.feat === el.dataset.k ? '' : el.dataset.k },
}
