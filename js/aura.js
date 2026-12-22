// The energy around your fighter: one drawing that grows with your form (power.js). A ring on the ground comes first,
// then sparks, flames that curl around you, ribbons of wind, stones lifting off the floor and a brushed circle.
// It's drawn on the same canvas as the fighter, feet at (x, y), and stands about 150 tall. `back` goes behind
// the fighter and `front` over them. `a` and `b` are the theme's two colors, and `k` from 0 to 1 is how lit up it is.
const TAU = Math.PI * 2, wave = (t, ms, at = 0) => Math.sin(t / ms * TAU + at)

// Flames as crescents: where each starts, how tall it is, and how far out. They come in pairs, one a side.
const FLAMES = [[40, 2, 58, 13], [47, -44, 62, 15], [40, -92, 54, 15], [26, -132, 42, 13], [60, -18, 74, 17], [62, -74, 66, 17]]
function flame(c, x, y, tall, wide, side, sway) {
  const p = (dx, dy) => [x + side * dx, y + dy]
  c.beginPath()
  c.moveTo(...p(-4, 0))
  c.bezierCurveTo(...p(wide * 1.5, -tall * .24), ...p(wide * 1.5 + sway, -tall * .68), ...p(wide * .3 + sway, -tall))
  c.bezierCurveTo(...p(wide * .6 + sway * .5, -tall * .6), ...p(wide * .2, -tall * .3), ...p(-4, 0))
  c.fill()
}
const ring = (c, x, y, rx, ry, width, from = 0, to = TAU) => { c.lineWidth = width; c.beginPath(); c.ellipse(x, y, rx, ry, 0, from, to); c.stroke() }

export function back(c, { x = 180, y = 196, form = 0, a, b, now = 0, k = 1 }) {
  c.save()
  c.lineCap = c.lineJoin = 'round'
  const show = (alpha, color) => { c.globalAlpha = Math.min(1, alpha * k); c.fillStyle = c.strokeStyle = color }
  if (form >= 5) { // focus lines
    show(.2, b)
    for (let i = 0; i < 22; i++) { const at = i * TAU / 22 + i * 7 % 5 / 30, near = 98 + i * 31 % 26 + wave(now, 700, i) * 4, far = 150 + i * 17 % 22; c.lineWidth = 1.2 + i % 3 * .7; c.beginPath(); c.moveTo(x + Math.cos(at) * near, y - 72 + Math.sin(at) * near); c.lineTo(x + Math.cos(at) * far, y - 72 + Math.sin(at) * far); c.stroke() }
  }
  if (form >= 7) { // a circle in one brush stroke, thick to dry
    show(.5, a); c.lineCap = 'butt'
    for (let i = 0; i < 40; i++) ring(c, x, y - 78, 80, 80, 7 - i * .14, i * .15 - 1.2 + now / 9000, i * .15 - 1.03 + now / 9000)
  }
  if (form >= 9) { show(.4, b); for (let i = 0; i < 40; i++) ring(c, x, y - 78, 93, 93, 4 - i * .08, 2 - i * .15 - now / 7000, 2.17 - i * .15 - now / 7000) }
  c.lineCap = 'round'
  if (form >= 2) FLAMES.slice(0, Math.min(6, form < 4 ? form : form - 1)).forEach(([out, up, tall, wide], i) => {
    const big = 1 + wave(now, 900 + i * 130, i * 1.7) * .07
    ;[1, -1].forEach(side => { show(i > 3 ? .34 : .5, i % 2 ? b : a); flame(c, x + side * out, y + up, tall * big, wide, side, wave(now, 1100, i + side) * 4) })
  })
  if (form >= 3) { show(.55, b); for (let i = 0; i < Math.min(3, form - 2); i++) ring(c, x, y - 34 - i * 40, 50 - i * 5, 11, 2.6, Math.PI + .3 + wave(now, 2600, i) * .3, TAU - .3 + wave(now, 2600, i) * .3) }
  show(.75, a); ring(c, x, y, 40 + form * 2.4 + wave(now, 1800) * 2, 7 + form * .5, 2.4)
  if (form >= 4) { show(.4, b); ring(c, x, y, 54 + form * 2.4 - wave(now, 1800) * 2, 10 + form * .5, 1.6) }
  if (form >= 6) for (let i = 0; i < form; i++) { // stones
    const at = i * 2.4, sx = x + Math.cos(at) * (46 + i * 13 % 26), sy = y - 4 - i * 19 % 40 - Math.abs(wave(now, 2400, i)) * 9, r = 2.4 + i * 5 % 3
    show(.9, '#4A3A36'); c.beginPath(); c.moveTo(sx - r, sy); c.lineTo(sx - r * .3, sy - r); c.lineTo(sx + r, sy - r * .5); c.lineTo(sx + r * .6, sy + r * .8); c.closePath(); c.fill()
  }
  c.restore()
}

export function front(c, { x = 180, y = 196, form = 0, a, b, now = 0, k = 1 }) {
  c.save()
  c.lineCap = 'round'
  if (form >= 1) for (let i = 0; i < 4 + form * 2; i++) { // sparks, rising and going out
    const life = (now / (1700 + i * 41 % 700) + i * .37) % 1, side = i % 2 ? 1 : -1, sx = x + side * (24 + i * 23 % 40) + wave(now, 1500, i) * 3, sy = y - life * (70 + form * 8), r = 2.6 * (1 - life * .6)
    c.globalAlpha = Math.min(1, (1 - life) * 1.3) * k; c.fillStyle = i % 3 ? a : b
    c.beginPath(); c.moveTo(sx, sy - r * 1.8); c.lineTo(sx + r, sy); c.lineTo(sx, sy + r * 1.8); c.lineTo(sx - r, sy); c.fill()
  }
  if (form >= 3) { c.strokeStyle = b; c.globalAlpha = .6 * k; for (let i = 0; i < Math.min(3, form - 2); i++) { const at = .5 + wave(now, 2600, i) * .3; ring(c, x, y - 34 - i * 40, 50 - i * 5, 11, 2.6, at, at + 1.1) } }
  c.restore()
}
