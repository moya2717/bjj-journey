// One fighter, drawn on a canvas from eleven points. This is what you and your partners look like everywhere.
// A body is a flat list of points: head, shoulders, hips, near elbow and hand, far elbow and hand, near
// knee and foot, far knee and foot. side is the way the face looks (see poses.js).
// A look is colors: { skin, hair, gi, trim, belt, bulk } and, if they have them, pants (no-gi), beard, band, bun, stripe.
// Up close on your profile it can also carry your rank and what you've earned: bar (the belt's rank bar, a color),
// tape (how many stripes are on it) and patches, six of { color, level 1 to 4 } or null, in the order of PATCH.
// kabuto is the samurai helmet worn in Samurai Mode, and jingasa the foot soldier's hat in Ashigaru Mode, each as
// { bowl, trim }: two colors.

export const INK = '#160B1D', GOLD = '#F5B301' // the outline, and the best things you earn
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

// Where patches are sewn, so the near arm never hides one: two on the back, two on the sleeve, two on the leg.
const PATCH = { back: [0, 1], sleeve: [2, 3], leg: [4, 5] }
function sew(look, [upper, lower], a, b) {
  [[look.patches?.[upper], a], [look.patches?.[lower], b]].forEach(([patch, [x, y]]) => {
    if (!patch) return
    const r = 2.3 + patch.level * 0.4
    if (patch.level > 3) dot(x, y, r + 1.5, GOLD, INK)
    dot(x, y, r, patch.color, patch.level > 3 ? '' : INK)
    if (patch.level > 1) dot(x, y, r * 0.42, '#FFFFFF')
  })
}

const part = {
  leg(p, look, i, k) {
    const hip = at(p, 2), knee = at(p, i), foot = at(p, i + 1), w = 14 * look.bulk
    const heel = [mix(knee[0], foot[0], 0.8), mix(knee[1], foot[1], 0.8)]
    line([heel, foot], 9, shade(look.skin, k), INK)
    line([hip, knee, heel], w, shade(look.pants || look.gi, k), INK)
    if (k === 1) sew(look, PATCH.leg, [mix(hip[0], knee[0], 0.72), mix(hip[1], knee[1], 0.72)], [mix(knee[0], heel[0], 0.55), mix(knee[1], heel[1], 0.55)])
  },
  arm(p, look, i, k) {
    const sh = at(p, 1), elbow = at(p, i), hand = at(p, i + 1), w = 11 * look.bulk
    const cuff = [mix(elbow[0], hand[0], 0.6), mix(elbow[1], hand[1], 0.6)]
    line([cuff, hand], 7.5, shade(look.skin, k), INK)
    line([sh, elbow, cuff], w, shade(look.gi, k), INK)
    if (k === 1) sew(look, PATCH.sleeve, [mix(sh[0], elbow[0], 0.3), mix(sh[1], elbow[1], 0.3)], [mix(elbow[0], cuff[0], 0.25), mix(elbow[1], cuff[1], 0.25)])
    dot(...hand, 5, shade(look.skin, k))
  },
  torso(p, look, side) {
    const { sh, hip, spot, w } = along(p, look, side)
    line([sh, hip], w, look.gi, INK)
    line(look.pants ? [spot(0.74, -w * 0.4), spot(0.74, w * 0.4)] : [spot(1.12, w * 0.16), spot(0.62, w * 0.42), spot(0.2, w * 0.3)], 3, look.trim) // lapel, or the stripe on a rash guard
    sew(look, PATCH.back, spot(0.84, -w * 0.24), spot(0.48, -w * 0.24))
  },
  belt(p, look, side) {
    const { spot, w } = along(p, look, side)
    const knot = spot(0.24, w * 0.4), tail = spot(-0.1, w * 0.74), down = t => [mix(knot[0], tail[0], t), mix(knot[1], tail[1], t)]
    line([knot, tail], look.bar ? 4.6 : 3.6, look.belt, INK)
    if (look.bar) line([down(0.42), down(1)], 4.6, look.bar)
    for (let i = 0; i < (look.tape || 0); i++) { // each stripe lies across the bar
      const [x, y] = down(0.46 + i * 0.17), dx = (tail[1] - knot[1]) * 0.15, dy = (knot[0] - tail[0]) * 0.15
      line([[x - dx, y - dy], [x + dx, y + dy]], 1.1, '#FFFFFF')
    }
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
    if (look.kabuto || look.jingasa) helmet(look.kabuto || look.jingasa, x, y, front, up, !look.kabuto)
    const eye = spot(0.5, 6.5), out = o?.tired
    if (out) line([spot(1, 4), spot(0, 8.5)], 1.8, INK)
    else dot(...eye, 1.9, INK)
    line(o?.happy ? [spot(-4.6, 2.6), spot(-6.4, 5), spot(-6.2, 7.4), spot(-4.2, 9.6)] : [spot(-6, 4.5), spot(-6, 9)], 1.7, INK)
  },
}

// Drawn in the head's own directions, so it turns with it: across is toward the face, up is up.
function helmet({ bowl, trim }, x, y, front, up, hat) {
  const shape = (d, color, width = 1.7) => { const path = new Path2D(d); ctx.fillStyle = color; ctx.fill(path); if (width) { ctx.strokeStyle = INK; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(path) } }
  ctx.save()
  ctx.transform(front[0], front[1], up[0], up[1], x, y)
  if (hat) {
    shape('M-24 2C-12 9-4 17 0 25C4 17 12 9 24 2C10 7-10 7-24 2Z', bowl)
    ctx.strokeStyle = trim; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-19, 4.6); ctx.quadraticCurveTo(0, 9.5, 19, 4.6); ctx.stroke()
    ctx.beginPath(); ctx.arc(3, 13, 2.6, 0, 7); ctx.fillStyle = trim; ctx.fill()
    return ctx.restore()
  }
  shape('M-9 5L-20 1L-26-11L-15-13L-9-8Z', bowl) // the neck guard, in three plates
  ctx.strokeStyle = trim; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-10, 0.5); ctx.lineTo(-21.5, -3); ctx.moveTo(-10, -4); ctx.lineTo(-23.5, -7); ctx.moveTo(-14.5, -12); ctx.lineTo(-25, -10); ctx.stroke()
  shape('M-14.5 4C-17 17-8 22-1 22C8 22 14 15 14 5C5 8-6 8-14.5 4Z', bowl) // the bowl and its ribs
  ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(-1, 21); ctx.lineTo(-2, 7); ctx.moveTo(-9, 18.5); ctx.quadraticCurveTo(-11, 12, -9.5, 6); ctx.moveTo(6.5, 20); ctx.quadraticCurveTo(8, 13, 6.5, 7); ctx.stroke()
  shape('M-14.5 5.5C-5 9.5 6 9 13 6L21 1.500C15 2.500 12 2 11 1.500C4 4.500-6 4.500-14.500 1.500Z', trim) // the brim
  shape('M2 9C10 11 13 20 8 35C19 27 21 11 8 5Z', trim) // the crest, a crescent
  ctx.restore()
}

export const far = (p, look) => { part.leg(p, look, 9, 0.74); part.arm(p, look, 5, 0.74) }
export const body = (p, look, side, mood) => { part.torso(p, look, side); part.head(p, look, side, mood) }
export function near(p, look, side, only) {
  if (only !== 'arm') { part.leg(p, look, 7, 1); part.belt(p, look, side) }
  if (only !== 'leg') part.arm(p, look, 3, 1)
}

// Your fighter's own poses on the profile. The game's are in poses.js.
export const POSE = Object.fromEntries(Object.entries({
  stand: '181,54 180,78 178,122  196,98 200,121  164,99 168,122  190,158 188,194  166,158 160,194',
  bow: '213,82 200,98 174,124  208,124 200,146  198,126 192,148  182,158 180,194  174,158 171,194',
  ready: '200,74 190,96 172,132  208,114 226,102  200,120 220,120  200,156 190,194  160,162 144,194',
  shoot: '232,118 212,128 174,150  232,142 252,152  226,148 246,160  208,162 206,194  164,188 134,194',
  win: '182,54 180,78 178,122  204,64 206,34  156,64 154,34  190,158 188,194  166,158 160,194',
  rest: '172,112 168,136 164,180  192,156 208,170  150,160 142,188  208,166 206,194  196,176 178,194',
}).map(([k, p]) => [k, p.split(/[\s,]+/).map(Number)]))
export const between = (a, b, t) => a.map((v, i) => mix(v, b[i], t))

// A single figure, standing unless told otherwise.
export function fighter(c, look, { p = STANDING, side = 1, mood } = {}) {
  const was = ctx
  brush(c); far(p, look); body(p, look, side, mood); near(p, look, side)
  ctx = was // a figure drawn elsewhere, like a small one on a card, leaves the mat's own drawing alone
}
