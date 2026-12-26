// Fight cards: a poster for each tournament in Compete. Before the day it announces you; afterward the matches you
// logged fill it in, wins and losses in the same size and the same ink. It's worked out from the tournament each
// time, so nothing new is stored. The wall behind you is the arena from Live roll (arenas.js), in your theme.
import { ARENAS } from './arenas.js'
import { POSE, fighter } from './fighter.js'
import { currentRank, nogi, recordOf, techById } from './model.js'
import { RANKS } from './vocab.js'
import { parseD, plural } from './util.js'

export const CARD = { w: 360, h: 540 }
const ROWS = 6 // matches that fit; the rest are counted

// ---------- What it says ----------

const how = m => {
  const move = m.method === 'Submission' && techById(m.techId)?.name, points = m.mine || m.theirs ? `${+m.mine || 0}–${+m.theirs || 0}` : ''
  return [move || m.method, points].filter(Boolean).join(' ')
}

export function bill(t) {
  const matches = t.matches || [], { wins, losses } = recordOf(t), draws = matches.filter(m => m.result === 'Draw').length
  const medal = t.place && t.place !== 'No medal' ? t.place : '', division = t.division || ''
  // The belt you wrote in the division wins over the one your belt history gives for that day.
  const rank = currentRank(t.date), wrote = RANKS.find(b => new RegExp(`\\b${b}\\b`, 'i').test(division))
  return {
    name: t.name, date: t.date, division, medal,
    rank: wrote && wrote !== rank.belt ? { belt: wrote, stripes: 0 } : rank,
    nogi: /no.?gi/i.test(division) || (!/\bgi\b/i.test(division) && nogi()),
    matches: matches.slice(0, matches.length > ROWS ? ROWS - 1 : ROWS).map(m => ({ result: m.result, how: how(m), opponent: m.opponent || '' })),
    more: matches.length > ROWS ? matches.length - ROWS + 1 : 0,
    fought: matches.length || wins + losses,
    record: [[wins, 'win'], [losses, 'loss', 'losses'], [draws, 'draw']].filter(([n]) => n).map(([n, ...words]) => plural(n, ...words)).join(', '),
    won: !!medal || wins > losses,
    done: !!(matches.length || wins + losses || medal),
  }
}

// ---------- How it looks ----------

const BODY = "Archivo, 'Helvetica Neue', Arial, sans-serif", RIBBON = { Gold: '#F5B301', Silver: '#D5DBE3', Bronze: '#D08A4E' }
const art = {}
let ctx, look // the canvas being drawn, and the theme's colors

// Everything a card is drawn with, so the first one doesn't come out in the wrong lettering.
export const cardReady = theme => Promise.all([
  ...[`30px ${ARENAS[theme].font}`, '800 20px Archivo', '600 12px Archivo'].map(f => document.fonts.load(f)),
  ...['brush', 'worn', 'grain'].map(k => art[k]?.promise || (art[k] = { promise: new Promise(done => { const img = new Image(); img.onload = () => { art[k].img = img; done() }; img.onerror = done; img.src = `img/${k}.png` }) }).promise),
])

// The posters use the colors that stay the same in light and dark, as a printed poster would.
const colors = () => { const css = getComputedStyle(document.documentElement); return Object.fromEntries(Object.entries({ paint: '--paint', onPaint: '--paint-ink', dark: '--chrome', ink: '--st-ink', soft: '--st-muted' }).map(([k, v]) => [k, css.getPropertyValue(v).trim()])) }

const box = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h) }
const shape = (color, points) => { ctx.fillStyle = color; ctx.beginPath(); points.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.fill() }
const ticket = (color, x, y, w, h, bite = 7) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.arc(x + w, y + h / 2, bite, -Math.PI / 2, Math.PI / 2, true); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.arc(x, y + h / 2, bite, Math.PI / 2, -Math.PI / 2, true); ctx.fill() }
function fade(from, to, y, h) { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, from); g.addColorStop(1, to); box(g, 0, y, CARD.w, h) }
function put(text, x, y, font, color, { align = 'center', width = CARD.w - 40 } = {}) { ctx.font = font; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(text, x, y, width) }

// A texture from img/ in one color. They're masks, so the color goes in where the picture is.
function stamp(name, color, x, y, w, h, tile = 0) {
  const img = art[name]?.img, c = document.createElement('canvas'), k = ctx.getTransform().a
  c.width = Math.ceil(w * k); c.height = Math.ceil(h * k)
  const o = c.getContext('2d')
  if (img && tile) for (let ty = 0; ty < h; ty += tile) for (let tx = 0; tx < w; tx += tile) o.drawImage(img, tx * k, ty * k, tile * k, tile * k)
  else if (img) o.drawImage(img, 0, 0, c.width, c.height)
  o.globalCompositeOperation = img ? 'source-in' : 'source-over'
  o.fillStyle = color; o.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(c, x, y, w, h)
}

// Breaks text into lines that fit. A word longer than a line is cut where it must be.
export function wrap(text, width, measure) {
  return String(text).split('\n').flatMap(paragraph => {
    const lines = []
    let line = ''
    paragraph.split(/\s+/).filter(Boolean).forEach(word => {
      if (measure(line ? line + ' ' + word : word) <= width) { line = line ? line + ' ' + word : word; return }
      if (line) lines.push(line)
      line = ''
      for (const c of word) { if (line && measure(line + c) > width) { lines.push(line); line = '' } line += c }
    })
    return [...lines, line]
  })
}

// The biggest size at which the words fit in this space without cutting one.
function fit(text, family, width, height, max) {
  for (let size = max; ; size--) {
    ctx.font = `${size}px ${family}`
    const measure = s => ctx.measureText(s).width, lines = wrap(text, width, measure)
    if (size <= 9 || (lines.length * size * 1.2 <= height && text.split(/\s+/).every(w => measure(w) <= width))) return { size, lines: lines.slice(0, Math.max(1, Math.floor(height / size / 1.2))) }
  }
}

function outlined(text, x, y, font, fill, edge, drop) {
  ctx.lineJoin = 'round'; ctx.font = font; ctx.textAlign = 'center'
  if (drop) { ctx.fillStyle = ctx.strokeStyle = drop; ctx.lineWidth = 5; ctx.strokeText(text, x + 3, y + 4); ctx.fillText(text, x + 3, y + 4) }
  ctx.strokeStyle = edge; ctx.lineWidth = 5; ctx.strokeText(text, x, y)
  ctx.fillStyle = fill; ctx.fillText(text, x, y)
}
const metal = (y, size, ...stops) => { const g = ctx.createLinearGradient(0, y - size * .8, 0, y + size * .1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g }

const bolts = (x, y, w, h, color = '#F6C9C4') => { for (const bx of [x + 7, x + w - 7]) for (const by of [y + 7, y + h - 7]) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(bx, by, 2.2, 0, 7); ctx.fill() } }
// A strip of it, torn at both ends.
function tape(color, x, y, w, h) { const n = 6, right = [], left = []; for (let i = 0; i <= n; i++) { right.push([x + w - i % 2 * 5, y + h * i / n]); left.unshift([x + i % 2 * 5, y + h * i / n]) } shape(color, [...right, ...left]); ctx.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 1; i < 4; i++) ctx.fillRect(x + 5, y + h * i / 4, w - 10, 1) }

// What each theme does to a line of the title, to the band with your name, and to the paper.
const worn = {
  title(text, y, size, font, w) { stamp('brush', look.paint, 180 - w / 2 - 26, y - size * .98, w + 58, size * 1.28); put(text, 180, y, font, look.onPaint) },
  band(y, h) { stamp('worn', look.paint, -4, y, 368, h, 300) },
  paper() { ctx.globalAlpha = .5; stamp('grain', look.dark, 0, 0, CARD.w, CARD.h, 300); ctx.globalAlpha = 1 },
}
const STYLE = {
  grime: worn,
  ashigaru: worn,
  arcade: {
    title: (text, y, size, font) => outlined(text, 180, y, font, metal(y, size, '#FFF08A', look.paint, '#F0A000'), '#12123F', '#C7261B'),
    band(y, h) { box('#12123F', 10, y - 3, 340, h + 6); box(look.paint, 13, y, 334, h); box('rgba(255,255,255,.45)', 13, y, 334, 4); box('rgba(120,50,0,.35)', 13, y + h - 5, 334, 5) },
    paper() { for (let y = 0; y < CARD.h; y += 4) box('rgba(0,0,30,.13)', 0, y, CARD.w, 1) },
  },
  inferno: {
    title: (text, y, size, font) => outlined(text, 180, y, font, metal(y, size, '#FFE9A0', '#FF8A2B', '#E8401C'), '#0E0504'),
    band(y, h) { shape(metal(y + h, h, '#D43A1E', '#7E1509'), [[24, y], [350, y], [350, y + h - 14], [336, y + h], [10, y + h], [10, y + 14]]) },
    onBand: '#FFF1E2',
    paper() { ctx.globalAlpha = .35; stamp('grain', '#000', 0, 0, CARD.w, CARD.h, 300); ctx.globalAlpha = 1 },
  },
  ki: {
    title: (text, y, size, font) => outlined(text, 180, y, font, metal(y, size, '#FFE98A', '#FFA132', '#F2660F'), '#0B1533', '#2C62D6'),
    band(y, h) { shape('#0B1533', [[14, y - 3], [360, y - 3], [346, y + h + 3], [0, y + h + 3]]); shape(metal(y + h, h, '#FFCB57', '#FF8A1F'), [[20, y], [353, y], [341, y + h], [7, y + h]]) },
    onBand: '#101A3A',
    paper() { // focus lines, from the edges in
      ctx.fillStyle = 'rgba(255,255,255,.1)'
      for (let i = 0; i < 64; i++) { const a = i * Math.PI / 32 + i * 7 % 5 / 60, near = 250 + i * 53 % 70; ctx.beginPath(); ctx.moveTo(180 + Math.cos(a) * near, 250 + Math.sin(a) * near); [a - .012, a + .012].forEach(b => ctx.lineTo(180 + Math.cos(b) * 420, 250 + Math.sin(b) * 420)); ctx.fill() }
    },
  },
  contender: {
    title(text, y, size, font, w) { ticket('#0A0D18', 180 - w / 2 - 14, y - size * .9, w + 34, size * 1.2); ticket('#1F47B0', 180 - w / 2 - 17, y - size * .96, w + 34, size * 1.2); put(text, 180, y, font, '#FFFFFF') },
    band(y, h) { box('#B0141D', 0, y, 360, h); box('#F4EFE0', 0, y, 360, 3); box('#F4EFE0', 0, y + h - 3, 360, 3) },
    onBand: '#FFFFFF',
    paper() { [['#C81F26', 0], ['#F4EFE0', 5], ['#2A55C4', 10]].forEach(([c, y]) => { box(c, 0, y, CARD.w, 3); box(c, 0, CARD.h - 3 - y, CARD.w, 3) }) },
  },
  hex: {
    title(text, y, size, font) { ctx.save(); ctx.shadowColor = '#35E07F'; ctx.shadowBlur = 16 * ctx.getTransform().a; outlined(text, 180, y, font, metal(y, size, '#F2FFF7', '#9CFFC4', '#35E07F'), '#04130C'); ctx.restore() },
    band(y, h) { shape(metal(y + h, h, '#9CFFC4', '#24B868'), [[22, y], [338, y], [356, y + h / 2], [338, y + h], [22, y + h], [4, y + h / 2]]); ctx.strokeStyle = '#C3A2FF'; ctx.lineWidth = 2; ctx.beginPath(); [[24, y - 5], [336, y - 5]].forEach(([x, top]) => ctx.lineTo(x, top)); ctx.moveTo(24, y + h + 5); ctx.lineTo(336, y + h + 5); ctx.stroke() },
    onBand: '#04170C',
    paper() { for (let i = 0; i < 46; i++) { const x = i * 83 % 360, y = i * 131 % 540, r = 1 + i % 3; if (x > 70 && x < 290 && y > 40 && y < 480) continue; shape(i % 3 ? 'rgba(141,255,189,.7)' : 'rgba(195,162,255,.8)', [[x, y - r * 2], [x + r * .5, y - r * .5], [x + r * 2, y], [x + r * .5, y + r * .5], [x, y + r * 2], [x - r * .5, y + r * .5], [x - r * 2, y], [x - r * .5, y - r * .5]]) } },
  },
  titan: {
    title(text, y, size, font, w) { const x = 180 - w / 2 - 20, top = y - size * .94, tall = size * 1.18; box('#2A0507', x + 3, top + 5, w + 40, tall); box(metal(y, size, '#D02630', '#96101C'), x, top, w + 40, tall); box('rgba(255,255,255,.3)', x, top, w + 40, 2); bolts(x, top, w + 40, tall); put(text, 180, y, font, '#FFFFFF') },
    band(y, h) { box('#1B1516', 0, y - 3, 360, h + 6); box(metal(y + h, h, '#E4E9F0', '#8C95A3'), 0, y, 360, h); bolts(4, y, 352, h, '#4A525E') },
    onBand: '#1D1516',
    paper() { ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 3; ctx.beginPath(); for (let y = 8; y < CARD.h; y += 20) for (let x = 8; x < CARD.w; x += 20) { const t = (x + y) / 20 % 2 < 1 ? 1 : -1; ctx.moveTo(x - 4, y - 4 * t); ctx.lineTo(x + 4, y + 4 * t) } ctx.stroke() },
  },
  regen: { // written on athletic tape
    title(text, y, size, font, w) { ctx.save(); ctx.translate(180, y - size * .35); ctx.rotate(-.025); tape('#F6EFE2', -w / 2 - 20, -size * .6, w + 40, size * 1.2); put(text, 0, size * .35, font, '#A81457'); ctx.restore() },
    band(y, h) { tape('#6FE6E0', -2, y, 364, h) },
    onBand: '#071518',
    paper() { ctx.strokeStyle = 'rgba(217,255,251,.5)'; ctx.lineWidth = 1.2; for (let i = 0; i < 34; i++) { const x = i * 97 % 360, y = i * 149 % 540; if (x > 60 && x < 300 && y > 40 && y < 480) continue; ctx.beginPath(); ctx.arc(x, y, 2 + i % 5, 0, 7); ctx.stroke() } },
  },
}

// Draws the card to fill the canvas. `who` is you: { name, gym, look }. `names` puts in who you faced.
export function drawCard(canvas, b, theme, who, names = false) {
  const { font } = ARENAS[theme], display = `${font}, ${BODY}`, style = STYLE[theme], k = canvas.width / CARD.w, day = parseD(b.date), belt = `${b.rank.belt} belt`
  const says = options => day.toLocaleDateString(undefined, options), small = `600 12px ${BODY}`
  ctx = canvas.getContext('2d'); look = colors()
  ctx.setTransform(k, 0, 0, k, 0, 0); ctx.textBaseline = 'alphabetic'
  backdrop(ARENAS[theme], b.done ? .8 : 0, k)

  const fullDate = says({ weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  put(b.done ? fullDate : who.gym || 'Brazilian jiu-jitsu', 180, 34, small, look.ink)
  const { size, lines } = fit(b.name.toLocaleUpperCase(), display, 290, 118, 54), step = size * 1.2
  lines.forEach((line, i) => { ctx.font = `${size}px ${display}`; style.title(line, 46 + size * .86 + i * step, size, `${size}px ${display}`, Math.min(300, ctx.measureText(line).width)) })

  // You, big, in front of your own name.
  const pose = POSE[b.won ? 'win' : 'ready'], scale = Math.min(1.7, (352 - lines.length * step) / (230 - pose[1])), floor = 394
  ctx.setTransform(k * scale, 0, 0, k * scale, k * (180 - 180 * scale), k * (floor - 194 * scale))
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(180, 194, 46, 7, 0, 0, 7); ctx.fill()
  fighter(ctx, who.look, { p: pose, mood: { happy: b.done } })
  ctx.setTransform(k, 0, 0, k, 0, 0)

  if (b.fought || b.medal) seal(b)
  style.band(370, 44)
  const mine = fit((who.name || belt).toLocaleUpperCase(), display, 306, 40, 32)
  put(mine.lines[0], 180, 392 + mine.size * .36, `${mine.size}px ${display}`, style.onBand || look.onPaint, { width: 310 })
  put(b.division || (who.name ? belt : ''), 180, 432, small, look.ink)
  if (b.done) results(b, names, display)
  else { put(says({ month: 'long', day: 'numeric' }).toLocaleUpperCase(), 180, 488, `46px ${display}`, look.paint); put(fullDate, 180, 518, small, look.ink) }
  style.paper()
}

function backdrop(arena, cheer, k) {
  const s = 2.05, x = 180 - 180 * s, y = -30
  ctx.setTransform(k * s, 0, 0, k * s, k * x, k * y)
  ctx.save(); arena.wall(ctx, 4200, cheer); ctx.restore()
  ctx.fillStyle = arena.mat; ctx.fillRect(0, 150, 360, 200)
  ctx.strokeStyle = arena.seam; ctx.lineWidth = 1.2; ctx.beginPath()
  for (let i = -4; i <= 4; i++) { ctx.moveTo(180 + i * 62, 150); ctx.lineTo(180 + i * 100, 250) }
  ctx.moveTo(0, 172); ctx.lineTo(360, 172); ctx.stroke()
  ctx.fillStyle = arena.edge; ctx.fillRect(0, 145, 360, 5)
  ctx.setTransform(k, 0, 0, k, 0, 0)
  fade(look.dark, look.dark + '00', 0, 90)
  fade(look.dark + '00', look.dark, 310, 90); box(look.dark, 0, 400, CARD.w, CARD.h - 400)
}

// A medal if you took one home. If not, how many times you stepped on the mat.
function seal({ medal, fought }) {
  ctx.save(); ctx.translate(300, 206); ctx.rotate(.14)
  const color = RIBBON[medal] || look.paint, ink = medal ? '#1B1408' : look.onPaint
  if (medal) { shape('#B0101C', [[-20, -8], [-4, -8], [-14, 62], [-22, 54], [-34, 56]]); shape('#D81E2A', [[4, -8], [20, -8], [34, 56], [22, 54], [14, 62]]) }
  ctx.fillStyle = look.dark; ctx.beginPath(); ctx.arc(0, 0, 38, 0, 7); ctx.fill()
  ctx.fillStyle = color; ctx.beginPath()
  for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24, r = i % 2 ? 32 : 35.5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
  ctx.fill()
  ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(0, 0, 27.5, 0, 7); ctx.stroke()
  if (medal) put(medal.toLocaleUpperCase(), 0, 5, `800 14px ${BODY}`, ink, { width: 48 })
  else { put(String(fought), 0, 6, `800 28px ${BODY}`, ink, { width: 40 }); put(fought === 1 ? 'match' : 'matches', 0, 17, `700 9.5px ${BODY}`, ink) }
  ctx.restore()
}

// One row a match, as wide as the longest and centered.
function results(b, names, display) {
  if (!b.matches.length) return put(b.record, 180, 494, `34px ${display}`, look.paint)
  const rows = [...b.matches.map(m => [m.result, m.how + (names && m.opponent ? ` vs ${m.opponent}` : '')]), ...(b.more ? [['', `and ${b.more} more`]] : [])]
  const h = Math.min(24, 80 / rows.length), size = Math.min(14, h * .8), tag = size * 3.6, font = `650 ${size}px ${BODY}`
  ctx.font = font
  const wide = Math.min(312, tag + 9 + Math.max(...rows.map(([, text]) => ctx.measureText(text).width))), x = 180 - wide / 2
  rows.forEach(([result, text], i) => {
    const y = 482 - rows.length * h / 2 + i * h, foot = y + h / 2 + size * .36
    if (result) {
      ctx.lineWidth = 1.2; ctx.strokeStyle = look.paint; ctx.strokeRect(x, y + 1, tag, h - 2)
      if (result === 'Win') box(look.paint, x, y + 1, tag, h - 2)
      put(result.toUpperCase(), x + tag / 2, foot, `800 ${size * .88}px ${BODY}`, result === 'Win' ? look.onPaint : look.paint, { width: tag - 4 })
    }
    put(text, x + tag + 9, foot, font, result ? look.ink : look.soft, { align: 'left', width: wide - tag - 9 })
  })
}
