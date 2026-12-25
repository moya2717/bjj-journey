// A position as a small picture: the figures from Live roll, standing still, with the arrow over you. fighter.js draws
// them the way it does on a canvas, but onto paper that writes SVG, so a picture is an ordinary image in the page.
import { cached } from './store.js'
import { INK, body, brush, far, lapel, near } from './fighter.js'
import { plainLook, rival } from './look.js'
import { ORDER, STILLS } from './poses.js'
import { attackerOf } from './sim.js'

const FLOOR = 208, WIDE = 1.5 // just under their feet, and how much wider than tall a picture is
const n = v => +v.toFixed(1)

// The few canvas calls fighter.js makes, written down as SVG.
function paper() {
  let d = '', out = ''
  const clips = [], add = paint => out += `<path d="${d}" ${paint}${clips.at(-1) ? ` clip-path="url(#${clips.at(-1)})"` : ''}/>`
  return {
    beginPath: () => d = '',
    moveTo: (x, y) => d += `M${n(x)} ${n(y)}`,
    lineTo: (x, y) => d += `L${n(x)} ${n(y)}`,
    quadraticCurveTo: (a, b, x, y) => d += `Q${n(a)} ${n(b)} ${n(x)} ${n(y)}`,
    arc: (x, y, r) => d += `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`,
    stroke() { add(`fill="none" stroke="${this.strokeStyle}" stroke-width="${n(this.lineWidth)}"`) },
    fill() { add(`fill="${this.fillStyle}"`) },
    save: () => clips.push(''),
    clip() { const id = clips[clips.length - 1] = 'c' + out.length; out += `<clipPath id="${id}"><path d="${d}"/></clipPath>` },
    restore: () => clips.pop(),
    toString: () => out,
  }
}

// Whether they're on top of your head, so an arrow over it would land on them.
const buried = (me, them) => [0, 2, 4].some(i => them[i + 1] < me[1] && Math.abs(them[i] - me[0]) < 19)

function picture({ bodies, order = ORDER, lapel: bend }, mine) {
  const ctx = brush(paper()), you = plainLook(), looks = mine ? [rival(you), you] : [you, rival(you)]
  order.split(', ').forEach(step => {
    const [who, what] = step.split(' '), i = who === 'top' ? 0 : 1, { p, side } = bodies[i]
    what === 'far' ? far(p, looks[i]) : what === 'body' ? body(p, looks[i], side) : near(p, looks[i], side, what)
  })
  if (bend) lapel(bodies[0].p, bodies[1].p, looks[0].trim, bend)
  const all = bodies.flatMap(b => b.p), xs = all.filter((_, i) => !(i % 2)), ys = all.filter((_, i) => i % 2)
  const left = Math.min(...xs) - 12, right = Math.max(...xs) + 16, w = Math.max(right - left, (FLOOR - Math.min(...ys) + 40) * WIDE), h = w / WIDE, a = w / 22
  // The arrow comes down on your head, or up from the mat when you're buried.
  const me = bodies[mine].p, up = buried(me, bodies[1 - mine].p), x = me[0], y = up ? FLOOR : Math.min(me[1], me[3]) - 18
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="${n((left + right - w) / 2)} ${n(FLOOR - h + (up ? a * 2 : 0))} ${n(w)} ${n(h)}"><g stroke-linecap="round" stroke-linejoin="round">${ctx}<path d="M${n(x - a)} ${n(y + (up ? a : -a) * 1.4)}h${n(a * 2)}L${n(x)} ${n(y)}Z" fill="#FFD84D" stroke="${INK}" stroke-width="${n(a / 3)}"/></g></svg>`
}

// The picture for 'Mount|Bottom', or for 'Mount' from the side that attacks. Nothing for a place with no pose.
export function still(k, cls = '') {
  const [pos, role = attackerOf(pos)] = k.split('|')
  return !STILLS[pos] ? '' : `<img class="still ${cls}" alt="" src="data:image/svg+xml,${cached('still:' + pos + role, () => encodeURIComponent(picture(STILLS[pos], role === 'Bottom' ? 1 : 0)))}">`
}
