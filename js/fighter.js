// One fighter, drawn on a canvas from eleven points. This is what you and your partners look like everywhere.
// A body is a flat list of points: head, shoulders, hips, near elbow and hand, far elbow and hand, near
// knee and foot, far knee and foot. side is the way the face looks (see poses.js).
// A look is colors: { skin, hair, gi, trim, belt, bulk } and, if they have them, pants (no-gi), beard, band, bun, stripe.
// Up close on your profile it can also carry your rank and what you've earned: bar (the belt's rank bar, a color),
// tape (how many stripes are on it) and patches, six of { color, level 1 to 4 } or null, in the order of PATCH.
// What a theme adds to it: head, { kind, bowl, trim } for one of HEADGEAR in two colors; wraps, the color of the
// wrists; towel, the color of a towel around the neck; gloves, the color of boxing gloves; and spell, the color their
// hands glow in.

export const INK = '#160B1D', GOLD = '#F5B301' // the outline, and the best things you earn
const STANDING = '181,54 180,78 178,122  196,98 200,121  164,99 168,122  190,158 188,194  166,158 160,194'.split(/[\s,]+/).map(Number)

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
    if (look.gloves) { // a round mitt, its thumb and a white cuff
      line([[mix(elbow[0], hand[0], 0.62), mix(elbow[1], hand[1], 0.62)], [mix(elbow[0], hand[0], 0.78), mix(elbow[1], hand[1], 0.78)]], 9, shade('#F4EFE0', k), INK)
      dot(...hand, 9, shade(look.gloves, k), INK)
      dot(hand[0] - 3, hand[1] - 3, 2.6, 'rgba(255,255,255,.4)')
      return
    }
    if (look.spell) [[12, '30'], [8.5, '55']].forEach(([r, see]) => dot(...hand, r, look.spell + see))
    dot(...hand, 5, shade(look.skin, k))
    if (look.wraps) line([[mix(elbow[0], hand[0], 0.72), mix(elbow[1], hand[1], 0.72)], [mix(elbow[0], hand[0], 0.84), mix(elbow[1], hand[1], 0.84)]], 6.5, shade(look.wraps, k))
  },
  torso(p, look, side) {
    const { sh, hip, spot, w } = along(p, look, side)
    line([sh, hip], w, look.gi, INK)
    line(look.pants ? [spot(0.74, -w * 0.4), spot(0.74, w * 0.4)] : [spot(1.12, w * 0.16), spot(0.62, w * 0.42), spot(0.2, w * 0.3)], 3, look.trim) // lapel, or the stripe on a rash guard
    if (look.towel) { // around the neck, one end down the front
      line([spot(1, -w * 0.5), spot(1.16, 0), spot(0.98, w * 0.42), spot(0.42, w * 0.46)], 8, look.towel, INK)
      line([spot(0.58, w * 0.45), spot(0.5, w * 0.455)], 8, '#FAFAF7')
    }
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
    const eye = spot(0.5, 6.5), out = o?.tired
    if (out) line([spot(1, 4), spot(0, 8.5)], 1.8, INK)
    else dot(...eye, 1.9, INK)
    if (look.head) wear(look.head, x, y, front, up)
    line(o?.happy ? [spot(-4.6, 2.6), spot(-6.4, 5), spot(-6.2, 7.4), spot(-4.2, 9.6)] : [spot(-6, 4.5), spot(-6, 9)], 1.7, INK)
  },
}

// Drawn in the head's own directions, so it turns with it: across is toward the face, up is up.
function wear({ kind, bowl, trim }, x, y, front, up) {
  const paint = (d, color, rim = 1.7) => { const path = new Path2D(d); ctx.fillStyle = color; ctx.fill(path); if (rim) { ctx.strokeStyle = INK; ctx.lineWidth = rim; ctx.lineJoin = 'round'; ctx.stroke(path) } }
  const stitch = (d, width, color = trim) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(new Path2D(d)) }
  ctx.save()
  ctx.transform(front[0], front[1], up[0], up[1], x, y)
  HEADGEAR[kind](paint, stitch, bowl, trim)
  ctx.restore()
}
const HEADGEAR = {
  // A samurai's helmet: the neck guard in three plates, the bowl and its ribs, the brim and a crescent crest.
  kabuto(paint, stitch, bowl, trim) {
    paint('M-9 5L-20 1L-26-11L-15-13L-9-8Z', bowl)
    stitch('M-10 .5L-21.5-3M-10-4L-23.5-7M-14.5-12L-25-10', 1.5)
    paint('M-14.5 4C-17 17-8 22-1 22C8 22 14 15 14 5C5 8-6 8-14.5 4Z', bowl)
    stitch('M-1 21L-2 7M-9 18.5Q-11 12-9.5 6M6.5 20Q8 13 6.5 7', 1.1)
    paint('M-14.5 5.5C-5 9.5 6 9 13 6L21 1.5C15 2.5 12 2 11 1.5C4 4.5-6 4.5-14.5 1.5Z', trim)
    paint('M2 9C10 11 13 20 8 35C19 27 21 11 8 5Z', trim)
  },
  // A foot soldier's wide hat, with a crest.
  jingasa(paint, stitch, bowl, trim) {
    paint('M-24 2C-12 9-4 17 0 25C4 17 12 9 24 2C10 7-10 7-24 2Z', bowl)
    stitch('M-19 4.6Q0 9.5 19 4.6', 1.8)
    paint('M.4 13a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0Z', trim, 0)
  },
  // Shades, in blocks.
  shades(paint, stitch, bowl, trim) {
    paint('M-14 1H2V4H-14ZM1 5H14V-1H12V-3H4V-1H1Z', bowl, 1.4)
    paint('M4 1H6V3H4ZM6-1H8V1H6Z', trim, 0)
  },
  // A headband tied at the back, its two ends in the wind.
  knot(paint, stitch, bowl, trim) {
    paint('M-11 5C-19 9-24 6-31 11C-27 4-20 3-12 1Z', trim, 1.4)
    paint('M-11 4C-17 1-22-3-30-2C-24-7-16-5-11 1Z', trim, 1.4)
    paint('M-14.5 1.5a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0-5.6 0Z', bowl, 1.2)
  },
  // Two horns, hot at the tips.
  horns(paint, stitch, bowl, trim) {
    paint('M-5 10.5C-7 17-4 24 3 28C.5 22 1 16 3.5 11.5Z', bowl)
    paint('M-4.6 20.5C-3 24-.5 26.5 3 28C1.5 25 .9 22.5 1 20Z', trim, 0)
    paint('M4 11.5C6 17 11 21 18.5 21C14.5 17 12.5 13 11.5 7.5Z', bowl)
    paint('M9.5 18.2C12 20 15 21 18.5 21C16.3 18.8 14.9 16.8 13.8 14.5Z', trim, 0)
  },
  // A ring that floats over their head, with three stars on it.
  orbit(paint, stitch, bowl, trim) {
    const star = (x, y, r, color) => paint(`M${x} ${y + r}L${x + r * .28} ${y + r * .28}L${x + r} ${y}L${x + r * .28} ${y - r * .28}L${x} ${y - r}L${x - r * .28} ${y - r * .28}L${x - r} ${y}L${x - r * .28} ${y + r * .28}Z`, color, 1)
    const ring = 'M-17 21A17 5.5 0 1 0 17 21A17 5.5 0 1 0-17 21Z'
    stitch(ring, 6, bowl + '40'); stitch(ring, 2.2, bowl)
    star(-13, 24.5, 5, trim); star(1, 15.5, 7.5, '#F4FFF8'); star(14.5, 24, 4, trim)
  },
  // Three feathery gills down the back of the head, and a plaster on the brow.
  gills(paint, stitch, bowl, trim) {
    ;['M-7 9C-13 17-21 22-28 22C-26 16-22 13-24 11C-19 11-14 8-10 3Z', 'M-11 4C-19 7-27 6-32 2C-27 0-24-1-27-5C-20-5-15-3-12-3Z', 'M-12-3C-17-5-24-9-26-15C-20-14-17-14-18-18C-13-15-9-11-8-9Z'].forEach(d => paint(d, bowl, 1.4))
    stitch('M-10 7Q-17 15-25 19M-13 1Q-21 3-28 1M-12-5Q-18-8-22-13', 1.3)
    stitch('M2 11L11.5 6.5', 6.6, INK); stitch('M2 11L11.5 6.5', 4.6, '#F6EFE2'); stitch('M5.8 9.2L7.8 8.2', 2.6, '#E3D3B8')
  },
  // An iron cap with a handle, as if you could pick them up and swing them.
  kettlebell(paint, stitch, bowl, trim) {
    stitch('M-6.5 14C-10 24-8 29-2 29H3C9 29 11 24 7.5 14', 7.4, INK); stitch('M-6.5 14C-10 24-8 29-2 29H3C9 29 11 24 7.5 14', 4.2, bowl)
    paint('M-14.5 3C-15 13-8 18 0 18C8 18 14 13 14 4C5 7-5 7-14.5 3Z', bowl)
    paint('M-14.8 2C-5 6 5 6.5 14.3 3L14.5 7C5 10.5-5 10-15 6Z', trim, 1.4)
    stitch('M-9 14Q-4 16.5 2 16', 1.4, 'rgba(255,255,255,.55)')
  },
}

export const far = (p, look) => { part.leg(p, look, 9, 0.74); part.arm(p, look, 5, 0.74) }
export const body = (p, look, side, mood) => { part.torso(p, look, side); part.head(p, look, side, mood) }
export function near(p, look, side, only) {
  if (only !== 'arm') { part.leg(p, look, 7, 1); part.belt(p, look, side) }
  if (only !== 'leg') part.arm(p, look, 3, 1)
}

// Their lapel, pulled around their leg and into the hand of whoever is underneath. `bend` is how far past the knee
// it reaches, across and down.
export function lapel(top, under, color, [across, down]) {
  const way = Math.sign(under[2] - top[2]) || 1, path = () => { ctx.beginPath(); ctx.moveTo(top[4] + 6 * way, top[5] - 6); ctx.quadraticCurveTo(top[14] + across * way, top[15] + down, under[8], under[9]); ctx.stroke() }
  ctx.lineCap = 'round'
  ctx.strokeStyle = INK; ctx.lineWidth = 8; path()
  ctx.strokeStyle = color; ctx.lineWidth = 5; path()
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
