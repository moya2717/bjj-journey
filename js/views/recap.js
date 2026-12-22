// Year in the dojo on screen: a full page at a time, a tap to turn it, with your fighter in your theme's arena
// underneath. The last page is a picture you can save, and it shows exactly what you'd be sharing.
// The numbers come from js/recap.js.
import { S, save } from '../store.js'
import { $, esc, fmtDate, hrs, parseD, plural, toast, today } from '../util.js'
import { bigTotals, long, onHome, recap, years } from '../recap.js'
import { ARENAS } from '../arenas.js'
import { wearing } from '../samurai.js'
import { fmtDist } from '../load.js'
import { shareFile } from '../backup.js'
import { POSE, between, fighter } from '../fighter.js'
import { myLook, themed } from './fighter.js'

const fullDate = d => parseD(d).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })
const monthName = (i, month = 'long') => new Date(2026, i, 1).toLocaleDateString(undefined, { month })
const and = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`
const spell = totals => and(totals.map(([n, what]) => `${n} ${what}`))
const until = r => r.open ? `So far, through ${fullDate(r.to)}` : `${fullDate(`${r.year}-01-01`)} to ${fullDate(r.to)}`

// ---------- The ways in ----------

export function recapCard() {
  const year = onHome()
  if (!year) return ''
  const r = recap(year)
  return `<section class="recap-card"><button data-act="recap" data-year="${year}"><b class="big">${year}</b><span><span class="w-lbl">Year in the dojo</span>${esc(plural(r.days, 'day'))} trained${r.open ? ' so far' : ''}. Take a look back.</span><span aria-hidden="true">›</span></button>
    <button class="icon-btn" data-act="recap-away" aria-label="Put the recap away">×</button></section>`
}

// ---------- The pages: a year skips the ones it has nothing for ----------

const page = (label, big, text, pose, more = '', size = '') => ({ pose, html: `<p class="w-lbl">${label}</p><h1 tabindex="-1" class="${size}">${big}</h1>${text.filter(Boolean).map(t => `<p>${t}</p>`).join('')}${more}` })
const figure = (n, what) => `${n}<small>${esc(what)}</small>`
// Only said when this kind of training starts in a later month of your log than everything else.
const since = (what, began, r) => began && began.slice(0, 7) !== r.began.slice(0, 7) ? `${what} show up in your log from ${fullDate(began)}.` : ''

const PAGES = [
  r => page('Year in the dojo', r.year, [`${until(r)}.${r.open ? ' It keeps counting until the year is over.' : ''}`, r.began && `Your log starts on ${fullDate(r.began)}, so this does too.`], 'bow',
    `${years().length > 1 ? `<div class="rc-years" role="group" aria-label="Year">${years().map(y => `<button data-year="${y}" aria-pressed="${y === r.year}">${y}</button>`).join('')}</div>` : ''}<p class="rc-hint">Tap to turn the page</p>`, 'year'),
  r => r.mat && page('On the mat', figure(r.mat.classes, r.mat.classes === 1 ? 'class' : 'classes'), [
    [r.mat.minutes && `${hrs(r.mat.minutes)} hours`, r.mat.rounds && `${r.mat.rounds.toLocaleString()} rounds`].filter(Boolean).join(' and ') + (r.mat.minutes || r.mat.rounds ? '.' : ''),
    r.mat.busiest >= 0 && `${monthName(r.mat.busiest)} was your busiest month, with ${r.mat.top}.`, since('Classes', r.mat.began, r)], 'ready', monthBars(r.mat)),
  r => r.moves && page(r.moves.landed ? 'Your best move' : 'The move you drilled most', esc(r.moves.top[0].tech.name), [
    r.moves.landed ? `You landed it ${times(r.moves.top[0].n)}.` : `It came up in ${plural(r.moves.top[0].n, 'class', 'classes')}.`,
    r.moves.top[1] && `After that: ${r.moves.top.slice(1).map(m => `${esc(m.tech.name)} (${m.n})`).join(' and ')}.`,
    r.moves.different > 3 && `${r.moves.different} different moves ${r.moves.landed ? 'landed' : 'drilled'} in all.`], 'shoot', '', 'long'),
  r => r.miles && page('On the road', figure(long(r.miles.dist), r.miles.unitName), [
    `${plural(r.miles.n, 'run')}. The longest was ${fmtDist(r.miles.longest.dist)} ${r.miles.unitName}, on ${fullDate(r.miles.longest.date)}.`,
    r.miles.halves > 1 && `End to end, that’s ${r.miles.halves} half marathons.`, since('Runs', r.miles.began, r)], 'run'),
  r => r.week && page('Your biggest week', figure(hrs(r.week.minutes), 'hours'), [`${fmtDate(r.week.from)} to ${fmtDate(r.week.to)}: ${spell(r.week.totals)}.`], 'win'),
  r => r.big.length && page('Big days', r.big.length === 1 ? 'One to remember' : 'Days to remember', [], 'win',
    `<ul class="rc-days">${r.big.slice(-6).map(b => `<li><span>${fmtDate(b.date)}</span><b>${esc(b.name)}</b>${b.note ? `<span class="${b.medal ? `medal ${esc(b.medal.toLowerCase())}` : ''}">${esc(b.note)}</span>` : ''}</li>`).join('')}</ul>${r.big.length > 6 ? `<p>And ${r.big.length - 6} earlier.</p>` : ''}`, 'long'),
  r => ({ last: true, html: `<h1 class="sr" tabindex="-1">Your ${r.year}</h1><img class="rc-picture" alt="${esc(`Your ${r.year}: ${facts(r).map(f => f.join(' ')).join(', ')}.`)}">
    <div class="rc-ends"><button class="btn" data-save disabled>Save the picture</button><button class="btn ghost" data-close>Done</button></div><p class="small">It has no names on it. Nobody sees it unless you share it.</p>` }),
]
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`

function monthBars({ months, top }) {
  const said = months.map((n, i) => n == null ? '' : `${monthName(i)} ${n}`).filter(Boolean).join(', ')
  return `<div class="rc-months" role="img" aria-label="Classes a month: ${said}">${months.map((n, i) => `<span data-m="${monthName(i, 'narrow')}" class="${n == null ? 'off' : n === top ? 'peak' : ''}"><i style="height:${n ? Math.max(6, n / top * 100) : 0}%"></i></span>`).join('')}</div>`
}

// ---------- Turning pages ----------

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function openRecap(year) {
  const r = recap(year), pages = PAGES.map(p => p(r)).filter(Boolean), d = document.body.appendChild(document.createElement('dialog'))
  let at = 0, file = null
  d.id = 'recap'
  d.setAttribute('aria-label', `Year in the dojo, ${year}`)
  d.innerHTML = `<div class="rc"><div class="rc-bars" aria-hidden="true">${'<i></i>'.repeat(pages.length)}</div>
    <div class="rc-page"></div><canvas class="rc-stage" aria-hidden="true"></canvas>
    <button class="sr back">Page before</button><button class="sr next">Next page</button><button class="icon-btn rc-close" data-close aria-label="Close">×</button></div>`
  const stage = arena($('.rc-stage', d))
  const turn = by => {
    if (!pages[at + by]) return
    const p = pages[at += by]
    d.classList.toggle('last', !!p.last)
    d.querySelectorAll('.rc-bars i').forEach((bar, i) => bar.classList.toggle('on', i <= at))
    $('.back', d).disabled = !at
    $('.next', d).disabled = !!p.last
    $('.rc-page', d).innerHTML = p.html
    $('.rc-page', d).scrollTop = 0
    if (p.last) showPicture()
    else stage.pose(p.pose)
    if (by) $('.rc-page h1', d).focus({ preventScroll: true })
  }
  // Drawn before you ask for it, because an iPhone only shares in answer to a tap.
  async function showPicture() {
    try { file ||= await picture(r) } catch { file = null }
    if (!pages[at].last || !d.open) return
    if (!file) { $('[data-save]', d).textContent = 'No picture this time'; return }
    d.src ||= URL.createObjectURL(file)
    $('.rc-picture', d).src = d.src
    $('[data-save]', d).disabled = false
  }
  // The left third goes back and the rest goes on, except on a button. Swiping still scrolls a long page.
  d.addEventListener('click', async e => {
    const el = e.target.closest('button'), box = d.firstChild.getBoundingClientRect()
    if (!el) turn(e.clientX < box.left + box.width / 3 ? -1 : 1)
    else if (el.matches('.next')) turn(1)
    else if (el.matches('.back')) turn(-1)
    else if (el.matches('[data-close]')) d.close()
    else if (el.dataset.year) { d.close(); openRecap(el.dataset.year) }
    else if (el.matches('[data-save]')) try { await shareFile(file, `My ${r.year}`) } catch { el.textContent = 'Try once more' }
  })
  d.addEventListener('keydown', e => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); turn(by) } })
  d.addEventListener('close', () => { if (d.src) URL.revokeObjectURL(d.src); d.remove() })
  turn(0)
  d.showModal()
  stage.start()
}

// ---------- The arena under the pages ----------

const W = 360, H = 230, TOP = 150 // the size an arena is drawn at, and where its mat begins
const stride = [
  '192,55 187,80 176,122  176,100 192,112  204,98 220,88  204,142 198,172  162,158 140,178',
  '192,55 187,80 176,122  204,98 220,88  176,100 192,112  164,158 142,178  204,142 196,172',
].map(p => p.split(/[\s,]+/).map(Number))

// One frame: the wall and crowd of your theme, its mat, and your fighter on it.
function paint(c, look, p, now = 0, cheer = 0) {
  const place = ARENAS[wearing()]
  c.save()
  c.beginPath(); c.rect(0, 0, W, H); c.clip()
  place.wall(c, now, cheer)
  c.fillStyle = place.mat; c.fillRect(0, TOP, W, H - TOP)
  c.strokeStyle = place.seam; c.lineWidth = 1.6; c.beginPath()
  for (let i = -5; i <= 5; i++) { c.moveTo(180 + i * 62, TOP); c.lineTo(180 + i * 100, H + 20) }
  c.moveTo(0, 172); c.lineTo(W, 172); c.stroke()
  c.fillStyle = place.edge; c.fillRect(0, TOP - 5, W, 5)
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(180, 199, 42, 6, 0, 0, 7); c.fill()
  fighter(c, look, { p, mood: { happy: true } })
  c.restore()
}

function arena(canvas) {
  const c = canvas.getContext('2d'), look = myLook(undefined, true)
  let from = POSE.stand, to = POSE.stand, name = '', turned = 0, now = 0
  const pose = t => {
    if (name === 'run') return calm() ? stride[0] : between(stride[0], stride[1], (1 - Math.cos(t / 115)) / 2).map((v, i) => i % 2 ? v - Math.abs(Math.sin(t / 115)) * 4 : v)
    const k = calm() ? 1 : Math.min(1, (t - turned) / 420), p = between(from, to, k * k * (3 - 2 * k))
    return calm() ? p : p.map((v, i) => i % 2 && i < 14 ? v + Math.sin(t / 620) * 0.9 : v)
  }
  const draw = t => {
    const wide = Math.round(canvas.clientWidth * Math.min(3, devicePixelRatio || 1))
    if (!wide) return
    if (canvas.width !== wide) { canvas.width = wide; canvas.height = Math.round(wide * H / W) }
    c.setTransform(wide / W, 0, 0, wide / W, 0, 0)
    paint(c, look, pose(t), calm() ? 0 : t, calm() ? 0 : Math.max(0, 1 - (t - turned) / 1500))
  }
  return {
    pose(next) { from = name === 'run' ? stride[0] : to; to = POSE[next] || POSE.stand; name = next; turned = now; if (calm()) draw(0) },
    start() {
      if (calm()) return draw(0)
      turned = performance.now()
      requestAnimationFrame(function frame(t) { if (!canvas.isConnected) return; now = t; draw(t); requestAnimationFrame(frame) })
    },
  }
}

// ---------- The picture ----------

const facts = r => [[r.days.toLocaleString(), r.days === 1 ? 'day trained' : 'days trained'], ...(r.minutes ? [[hrs(r.minutes), 'hours']] : []), ...r.totals, ...bigTotals(r)]

async function picture(r) {
  const place = ARENAS[wearing()], canvas = document.createElement('canvas'), c = canvas.getContext('2d'), wide = 1080, high = 1350, edge = 64
  const display = `${place.font}, Archivo, sans-serif`, plain = 'Archivo, "Helvetica Neue", Arial, sans-serif', [paper, ink, muted, mat] = ['--paper', '--ink', '--muted', '--mat'].map(themed)
  await Promise.all([`90px ${place.font}`, '700 34px Archivo', '850 34px Archivo'].map(f => document.fonts.load(f)))
  canvas.width = wide; canvas.height = high
  const put = (text, x, y, font, color, room = wide - 2 * edge) => { c.font = font; c.fillStyle = color; c.fillText(text, x, y, room) }
  c.fillStyle = paper; c.fillRect(0, 0, wide, high)
  c.save(); c.translate(0, high - 3 * H + 60); c.scale(3, 3); c.beginPath(); c.rect(0, 27, W, H); c.clip(); paint(c, myLook(undefined, true), POSE.win, 0, 1); c.restore()
  put('Year in the dojo', edge, 104, `700 38px ${plain}`, muted)
  put(r.year, edge - 4, 290, `400 210px ${display}`, mat)
  put(until(r), edge, 350, `600 34px ${plain}`, muted)
  // Three across, in as many rows as the year needs. Arcade's pixel 5 reads as an S, so its counts are in plain type.
  const list = facts(r).slice(0, 9), row = Math.min(130, 348 / Math.ceil(list.length / 3)), across = (wide - 2 * edge) / 3
  list.forEach(([n, what], i) => {
    const x = edge + i % 3 * across, y = 366 + Math.floor(i / 3) * row
    put(String(n), x, y + row * .62, `${wearing() === 'arcade' ? 850 : 400} ${Math.round(row * .56)}px ${wearing() === 'arcade' ? plain : display}`, ink, across - 24)
    put(what, x, y + row * .93, `650 ${Math.round(Math.min(32, row * .27))}px ${plain}`, muted, across - 24)
  })
  const blob = await new Promise(done => canvas.toBlob(done, 'image/png'))
  canvas.width = canvas.height = 0 // hands the memory back at once, which iPhones need
  if (!blob) throw new Error('No memory left for the picture')
  return new File([blob], `my-${r.year}-in-the-dojo.png`, { type: 'image/png' })
}

export const actions = {
  'recap': el => { openRecap(el.dataset.year); return false },
  'recap-away': () => { save({ ...S.settings, recapAway: today().slice(0, 7) }); toast('Put away. It’s under You, in Records.') },
}
