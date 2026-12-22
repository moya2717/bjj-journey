// One fighter, drawn on a canvas from eleven points. This is what you and your partners look like everywhere.
// A body is a flat list of points: head, shoulders, hips, near elbow and hand, far elbow and hand, near
// knee and foot, far knee and foot. side is the way the face looks (see poses.js).
// A look is colors: { skin, hair, gi, trim, belt, bulk } and, if they have them, pants (no-gi), beard, band, bun, stripe.

export const INK = '#160B1D' // the outline
export const STANDING = '181,54 180,78 178,122  196,98 200,121  164,99 168,122  190,158 188,194  166,158 160,194'.split(/[\s,]+/).map(Number)

let ctx
export const brush = c => ctx = c

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x)), mix = (a, b, t) => a + (b - a) * t
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(clamp(parseInt(hex.slice(i, i + 2), 16) * k, 0, 255)).toString(16).padStart(2, '0')).join('')

function line(points, width, color, rim) {
  const path = () => { ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke() }
  ctx.lineCap = ctx.lineJoin = 'round'
  if (rim) { ctx.strokeStyle = rim; ctx.lineWidth = width + 3.4; path() }
  ctx.strokeStyle = color; ctx.lineWidth = width; path()
}
function dot(x, y, r, color, rim) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7)
  if (rim) { ctx.strokeStyle = rim; ctx.lineWidth = 3.4; ctx.stroke() }
  ctx.fillStyle = color; ctx.fill()
}

const at = (p, i) => [p[i * 2], p[i * 2 + 1]]
// Spots on the torso: how far up from the hips, and how far out toward the front.
function along(p, look, side) {
  const sh = at(p, 1), hip = at(p, 2), len = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]) || 1, w = 23 * look.bulk
  const up = [(sh[0] - hip[0]) / len, (sh[1] - hip[1]) / len], front = [-up[1] * side, up[0] * side]
  return { sh, hip, w, spot: (u, out) => [hip[0] + up[0] * len * u + front[0] * out, hip[1] + up[1] * len * u + front[1] * out] }
}

const part = {
  leg(p, look, i, k) {
    const hip = at(p, 2), knee = at(p, i), foot = at(p, i + 1), w = 14 * look.bulk
    const heel = [mix(knee[0], foot[0], 0.8), mix(knee[1], foot[1], 0.8)]
    line([heel, foot], 9, shade(look.skin, k), INK)
    line([hip, knee, heel], w, shade(look.pants || look.gi, k), INK)
  },
  arm(p, look, i, k) {
    const sh = at(p, 1), elbow = at(p, i), hand = at(p, i + 1), w = 11 * look.bulk
    const cuff = [mix(elbow[0], hand[0], 0.6), mix(elbow[1], hand[1], 0.6)]
    line([cuff, hand], 7.5, shade(look.skin, k), INK)
    line([sh, elbow, cuff], w, shade(look.gi, k), INK)
    dot(...hand, 5, shade(look.skin, k))
  },
  torso(p, look, side) {
    const { sh, hip, spot, w } = along(p, look, side)
    line([sh, hip], w, look.gi, INK)
    line(look.pants ? [spot(0.74, -w * 0.4), spot(0.74, w * 0.4)] : [spot(1.12, w * 0.16), spot(0.62, w * 0.42), spot(0.2, w * 0.3)], 3, look.trim) // lapel, or the stripe on a rash guard
  },
  belt(p, look, side) {
    const { spot, w } = along(p, look, side)
    line([spot(0.24, w * 0.4), spot(-0.06, w * 0.7)], 3.6, look.belt, INK)
    line([spot(0.24, w * 0.4), spot(-0.1, w * 0.36)], 3.6, look.belt, INK)
    line([spot(0.24, -w * 0.46), spot(0.24, w * 0.46)], 6, look.belt, INK)
  },
  head(p, look, side, o) {
    const [x, y] = at(p, 0), sh = at(p, 1), len = Math.hypot(x - sh[0], y - sh[1]) || 1
    const up = [(x - sh[0]) / len, (y - sh[1]) / len], front = [-up[1] * side, up[0] * side], r = 12.5
    const spot = (u, f) => [x + up[0] * u + front[0] * f, y + up[1] * u + front[1] * f]
    line([sh, [x, y]], 9, shade(look.skin, 0.86), INK)
    if (look.bun) dot(...spot(9, -11), 5.5, look.hair, INK)
    dot(x, y, r, look.skin, INK)
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r + 0.4, 0, 7); ctx.clip()
    if (look.beard) dot(...spot(-10, 7), 8.5, look.beard)
    if (look.hair && !look.stripe) { dot(...spot(10, -4), 11, look.hair); dot(...spot(2, -12), 8.5, look.hair) }
    if (look.stripe) dot(...spot(13, -1), 7.5, look.hair)
    ctx.restore()
    if (look.band) line([spot(4, -11.5), spot(4, 11.5)], 4, look.band)
    const eye = spot(0.5, 6.5), out = o?.tired
    if (out) line([spot(1, 4), spot(0, 8.5)], 1.8, INK)
    else dot(...eye, 1.9, INK)
    line([spot(-6, 4.5), spot(o?.happy ? -4.6 : -6, 9)], 1.7, INK)
  },
}

export const far = (p, look) => { part.leg(p, look, 9, 0.74); part.arm(p, look, 5, 0.74) }
export const body = (p, look, side, mood) => { part.torso(p, look, side); part.head(p, look, side, mood) }
export function near(p, look, side, only) {
  if (only !== 'arm') { part.leg(p, look, 7, 1); part.belt(p, look, side) }
  if (only !== 'leg') part.arm(p, look, 3, 1)
}

// A single figure, standing unless told otherwise.
export function fighter(c, look, { p = STANDING, side = 1, mood } = {}) {
  brush(c); far(p, look); body(p, look, side, mood); near(p, look, side)
}
