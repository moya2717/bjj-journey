// The mat: two figures on a canvas that move from position to position, with the score popping as it lands.
// It knows nothing about the rules. The Live roll view tells it who is where and what just happened, and it
// draws that. Under "reduce motion" nothing drifts, shakes or flies: poses change in one step.

import { INK, brush, far, body, near } from './fighter.js'
import { FINISHES, POSES, REST } from './poses.js'

const W = 360, H = 230, TOP = 46, FLOOR = 200 // TOP: room for the score
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), mix = (a, b, t) => a + (b - a) * t
const ease = t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
const blend = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('')
const wait = ms => new Promise(done => setTimeout(done, ms))

let ctx, tones = {}, cast = [], fx = [], frame = 0, last = 0, t0 = 0
let from, to, move = { t: 1, ms: 1 }, shake = 0, cam = null, close = false, lunge = null, crowd = 0

// ---------- Poses ----------

// A roll's position as [you, them, the order to draw in]. The first body of a pose is whoever is on top,
// except in a leg entanglement, where "Bottom" is the one attacking the legs, as the rules have it.
const mirror = b => ({ p: b.p.map((v, i) => i % 2 ? v : W - v), side: -b.side })
function scene(pose, first) {
  const [a, b] = pose.bodies
  return { you: first ? a : b, them: first ? b : a, first, dir: 1, pos: pose.pos, order: pose.order, lapel: pose.lapel }
}
const flipped = s => ({ ...s, dir: -s.dir, you: mirror(s.you), them: mirror(s.them) })
const travel = (a, b) => a.p.reduce((n, v, i) => n + Math.abs(v - b[i]), 0)


// How to get from here to there. While the same person stays on top, the pair keeps facing the way it was.
// When that changes, either they come to face the other way (one tips backward, the other comes up) or, on
// the ground, they roll over together: whichever moves the bodies least. Nobody slides through anybody.
const ROLLS = s => s.pos !== 'Standing' && s.pos !== 'Leg entanglement'
function route(next) {
  const same = from.dir < 0 ? flipped(next) : next
  const cost = (s, end = p => p) => ['you', 'them'].reduce((n, who) => n + travel(from[who], end(s[who].p)), 0)
  const tip = flipped(same)
  if (from.finish || next.finish) return { s: cost(tip) < cost(same) ? tip : same, roll: false } // into and out of a hold
  if (from.first === next.first) return { s: same, roll: false }
  const over = cost(same, p => turned(p, 180, 160, -Math.PI)) < cost(tip)
  return over && ROLLS(from) && ROLLS(next) ? { s: same, roll: true } : { s: tip, roll: false }
}

const sceneFor = ({ pos, role }) => scene({ ...(POSES[pos] || POSES.Standing), pos }, role !== 'Bottom')
export function finishScene(name, at, mine) {
  const special = FINISHES.find(([re]) => re.test(name))?.[1]
  if (!special) return sceneFor(at)
  return typeof special === 'string' ? sceneFor({ pos: special, role: mine ? 'Bottom' : 'Top' }) : { ...scene(special, mine), finish: true }
}
export function restScene(result) {
  if (result === 'draw') return sceneFor({ pos: 'Standing', role: 'Neutral' })
  return result === 'win' ? { you: REST.win, them: REST.lose, first: true, dir: 1 } : { you: mirror(REST.lose), them: mirror(REST.win), first: false, dir: 1 }
}

const turned = (p, cx, cy, a) => {
  const c = Math.cos(a), s = Math.sin(a), out = []
  for (let i = 0; i < p.length; i += 2) out.push(cx + (p[i] - cx) * c - (p[i + 1] - cy) * s, cy + (p[i] - cx) * s + (p[i + 1] - cy) * c)
  return out
}

// Where both bodies are at time t of the current move.
function bodiesAt(t) {
  const k = ease(clamp(t, 0, 1)), roll = move.roll && k < 1
  const out = ['you', 'them'].map(who => {
    const a = from[who], b = to[who], end = roll ? turned(b.p, 180, 160, -Math.PI) : b.p
    const p = a.p.map((v, i) => mix(v, end[i], k))
    return { p: roll ? turned(p, 180, 160, Math.PI * k) : p, side: mix(a.side, roll ? -b.side : b.side, k) * (roll && k > 0.5 ? -1 : 1) }
  })
  const low = Math.max(...out.flatMap(b => b.p.filter((_, i) => i % 2))), over = roll ? Math.max(0, low - FLOOR + 2) : 0
  if (over) out.forEach(b => { b.p = b.p.map((v, i) => i % 2 ? v - over : v) })
  return out
}

// ---------- Drawing ----------

const ORDERS = 'under far, top far, under body, top body, under near, top near'
function drawPair(bodies, s, mood = {}) {
  const [you, them] = bodies, slot = s.first ? { top: 0, under: 1 } : { top: 1, under: 0 }
  bodies.forEach(b => { // a shadow keeps them on the mat
    const xs = b.p.filter((_, i) => i % 2 === 0), lo = Math.min(...xs), hi = Math.max(...xs)
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse((lo + hi) / 2, FLOOR + 2, (hi - lo) / 2 + 8, 7, 0, 0, 7); ctx.fill()
  })
  ;(s.order || ORDERS).split(', ').forEach(step => {
    const [who, what] = step.split(' '), i = slot[who], { p, side } = [you, them][i], look = cast[i]
    if (!look) return
    if (what === 'far') far(p, look)
    else if (what === 'body') body(p, look, side, mood[i ? 'them' : 'you'])
    else near(p, look, side, what)
  })
  if (s.lapel) { // the lapel that wraps the leg
    const top = [you, them][slot.top].p, under = [you, them][slot.under].p, look = cast[slot.top], way = Math.sign(under[2] - top[2]) || 1
    ctx.beginPath(); ctx.moveTo(top[4] + 6 * way, top[5] - 6)
    ctx.quadraticCurveTo(top[14] + 24 * way, top[15] + 26, under[8], under[9])
    ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = look.trim; ctx.lineWidth = 5; ctx.stroke()
  }
}

// The mat itself, in tatami panels.
function drawMat() {
  const top = 150, far = 900
  ctx.fillStyle = tones.mat; ctx.fillRect(-far, top, far * 2, far)
  ctx.strokeStyle = tones.seam; ctx.lineWidth = 1.6; ctx.lineCap = 'butt'
  ctx.beginPath()
  for (let i = -9; i <= 9; i++) { ctx.moveTo(180 + i * 62, top); ctx.lineTo(180 + i * 100, H + 20) }
  ctx.moveTo(-far, 172); ctx.lineTo(far, 172)
  ctx.stroke()
  ctx.fillStyle = tones.edge; ctx.fillRect(-far, top - 5, far * 2, 5)
}

// A row of heads along the wall that jumps when something good happens.
function drawCrowd(now) {
  const wall = ctx.createLinearGradient(0, 0, 0, 160)
  wall.addColorStop(0, tones.wall); wall.addColorStop(1, tones.wallLow)
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgba(255,255,255,.1)'
  for (let i = 0; i < 13; i++) {
    const hop = Math.abs(Math.sin(now / 130 + i * 1.7)) * 9 * crowd, x = 14 + i * 28 + (i * 37 % 11), y = 104 - hop - (i * 53 % 7)
    ctx.beginPath(); ctx.arc(x, y, 7.5, 0, 7); ctx.fill()
    ctx.beginPath(); ctx.ellipse(x, y + 21, 13, 14, 0, Math.PI, 0); ctx.fill()
  }
}

export function draw(now = 0, dt = 0) {
  const { width } = ctx.canvas, scale = width / W, calm = still()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  move.t = Math.min(1, move.t + dt / move.ms)
  shake = Math.max(0, shake - dt / 260); crowd = Math.max(0, crowd - dt / 1500)
  const bodies = bodiesAt(calm ? 1 : move.t)
  const s = move.t < 0.5 && !calm ? from : to

  // Breathing and hand-fighting, so nobody stands frozen. Whoever is on the attack leans in.
  if (!calm) bodies.forEach((b, i) => {
    const sway = Math.sin(now / 520 + i * 2.2), push = lunge?.who === i ? Math.sin(Math.PI * clamp((now - lunge.at) / 420, 0, 1)) * lunge.by : 0
    const other = bodies[1 - i].p, dir = Math.sign(other[2] - b.p[2]) || 1
    b.p = b.p.map((v, j) => {
      const upper = j < 4 ? 1 : j > 5 && j < 14 ? 1.5 : 0
      return v + (j % 2 ? sway * upper * 0.8 : Math.cos(now / 610 + i) * upper * 0.7) + (j % 2 ? 0 : push * dir * (j < 14 ? 1 : 0.35))
    })
  })

  // The camera keeps the pair filling the frame, and moves in when a submission is on.
  const xs = bodies.flatMap(b => b.p.filter((_, i) => i % 2 === 0)), ys = bodies.flatMap(b => b.p.filter((_, i) => i % 2))
  const box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const wide = box[1] - box[0], tall = box[3] - box[2] + 24 // the heads stand a little above their points
  const z = Math.min(1.5, W / (wide + 56), (H - TOP - 22) / tall)
  const zoom = close ? Math.min(z * 1.14, W / (wide + 34), (H - TOP - 22) / tall) : z
  const want = { x: (box[0] + box[1]) / 2, y: box[3] - (H / 2 - 22) / zoom, z: zoom }
  const k = !cam || calm ? 1 : Math.min(1, dt / 220)
  cam = { x: mix(cam?.x ?? 0, want.x, k), y: mix(cam?.y ?? 0, want.y, k), z: mix(cam?.z ?? 1, want.z, k) }
  const jolt = calm ? 0 : shake * 5
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  drawCrowd(now)
  ctx.translate(W / 2 + Math.sin(now / 17) * jolt, H / 2 + Math.cos(now / 13) * jolt)
  ctx.scale(cam.z, cam.z)
  ctx.translate(-cam.x, -cam.y)
  drawMat()
  drawPair(bodies, s, s.mood)
  marker(bodies[0].p)
  drawFx(dt, false)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  drawFx(dt, true)
}

// A small arrow over your head, so you never lose yourself in a scramble.
function marker(p) {
  const x = p[0], y = Math.min(p[1], p[3]) - 21
  ctx.beginPath(); ctx.moveTo(x - 6, y - 7); ctx.lineTo(x + 6, y - 7); ctx.lineTo(x, y); ctx.closePath()
  ctx.fillStyle = '#FFD84D'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill()
}

// Sparks fly where the fighters are; words stay in the frame, clear of the score.
function drawFx(dt, words) {
  fx = fx.filter(f => !!f.text !== words || (f.age += dt / f.ms) < 1)
  fx.filter(f => !!f.text === words).forEach(f => {
    ctx.globalAlpha = Math.min(1, (1 - f.age) * 2.5)
    if (f.text) {
      const pop = still() ? 1 : f.age < 0.12 ? 0.5 + f.age / 0.12 * 0.65 : 1.15 - Math.min(0.15, (f.age - 0.12) * 0.8)
      ctx.save(); ctx.translate(f.x, f.y - (still() ? 0 : f.age * 16)); ctx.scale(pop, pop)
      ctx.font = `900 ${f.size}px Archivo, 'Helvetica Neue', Arial, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'
      ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.strokeText(f.text, 0, 0); ctx.fillStyle = f.color; ctx.fillText(f.text, 0, 0)
      ctx.restore()
    } else {
      f.x += f.vx * dt / 16; f.y += f.vy * dt / 16; f.vy += f.g * dt / 16
      ctx.fillStyle = f.color; ctx.fillRect(f.x - f.r / 2, f.y - f.r / 2, f.r, f.r)
    }
    ctx.globalAlpha = 1
  })
}

// ---------- What the view calls ----------

function tick(now) {
  frame = 0
  if (!ctx?.canvas.isConnected) return
  // Half speed while nothing is happening, to go easy on the battery.
  const idle = move.t >= 1 && !fx.length && !shake && !lunge
  if (!idle || now - last > 30) { draw(now - t0, last ? Math.min(50, now - last) : 16); last = now }
  if (lunge && now - t0 - lunge.at > 420) lunge = null
  if (!still() || !idle) frame = requestAnimationFrame(tick)
}
const wake = () => { if (!frame && ctx) { last = 0; frame = requestAnimationFrame(tick) } }

// Hooks the stage up to the canvas on screen. The view redraws its HTML freely, and the figures carry on.
// hue is the theme's color: the wall and the mat are darker mixes of it, so both fighters stand out.
export function mount(canvas, looks, hue = '#C92A89') {
  const ratio = Math.min(3, devicePixelRatio || 1), width = Math.round((canvas.clientWidth || W) * ratio)
  canvas.width = width; canvas.height = Math.round(width * H / W)
  ctx = brush(canvas.getContext('2d')); cast = looks; t0 ||= performance.now()
  tones = { mat: blend('#1D1128', hue, 0.52), seam: blend('#1D1128', hue, 0.42), edge: blend('#140B1C', hue, 0.14), wall: blend('#180E22', hue, 0.2), wallLow: blend('#1D1128', hue, 0.33) }
  if (to) draw(performance.now() - t0) // never a blank frame after the page redraws
  document.fonts?.ready.then(wake)
  wake()
}

export function pose(where, ms = 520) {
  const next = where.you ? where : sceneFor(where)
  if (!to || ms === 0) { from = to = next; move = { t: 1, ms: 1 } }
  else {
    const now = move.t < 1 ? bodiesAt(move.t) : null // caught mid-move: carry on from here
    from = now ? { ...to, you: now[0], them: now[1], first: move.t < 0.5 ? from.first : to.first, dir: move.t < 0.5 ? from.dir : to.dir } : to
    const way = route(next)
    to = way.s; move = { t: 0, ms, roll: way.roll }
  }
  if (!ms && ctx) { cam = null; fx = []; draw(performance.now() - t0) }
  wake()
  return wait(still() ? 60 : ms)
}
export const closeUp = on => { close = on; wake() }
export const cheer = (n = 1) => { crowd = n; wake() }
export function push(mine, by = 12) {
  lunge = { who: mine ? 0 : 1, at: performance.now() - t0, by }
  wake()
  return wait(still() ? 0 : 300)
}
export function hit(n = 1) { shake = n; wake() }
export function say(text, mine, { color = mine ? '#FFFFFF' : '#FF9CA6', size = 25, ms = 1100 } = {}) {
  // The clearest spot of a few, so the words cover as little of the fighters (faces above all) as they can.
  const half = text.length * size * 0.34 + 8, xs = [W / 2, half, W - half], view = cam || { x: W / 2, y: H / 2, z: 1 }
  const points = [to.you, to.them].flatMap(b => b.p.flatMap((v, i) => i % 2 ? [] : [[W / 2 + (v - view.x) * view.z, H / 2 + (b.p[i + 1] - view.y) * view.z, i ? 1 : 6]]))
  const covered = (x, y) => points.reduce((n, [px, py, w]) => n + (Math.abs(px - x) < half + 10 && py > y - size - 12 && py < y + 14 ? w : 0), 0)
  const [[x, y]] = [80, 104, 172].flatMap(y => xs.map(x => [x, y, covered(x, y)])).sort((a, b) => a[2] - b[2])
  fx = fx.filter(f => !f.text)
  fx.push({ text, x, y, color, size, ms: still() ? ms * 1.6 : ms, age: 0 })
  wake()
}
export function burst(colors, n = 26) {
  if (still()) return
  const x = (to.you.p[2] + to.them.p[2]) / 2, y = (to.you.p[3] + to.them.p[3]) / 2 - 12
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.3, v = 1.5 + Math.random() * 3.6
    fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.8, g: 0.13, r: 3 + Math.random() * 4, color: colors[i % colors.length], ms: 700 + Math.random() * 700, age: 0 })
  }
  wake()
}
export { wait }
