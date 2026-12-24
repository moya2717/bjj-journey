// Your fighter in their room. The room is an SVG that follows the theme, with every piece you've earned
// (gear.js) in its place and tappable. The fighter is drawn over it on a canvas, by the same code as in
// Live roll (fighter.js), so it's the same person in both.
import { S, saveSettings } from '../store.js'
import { UI } from '../ui.js'
import { BELT_LOOK } from '../vocab.js'
import { $, esc, plural, toast } from '../util.js'
import { currentRank, nogi, rankName } from '../model.js'
import { bjjLevel } from '../skills.js'
import { openSheet, radioChips } from '../sheet.js'
import { bibs, closest, comps, earned, gear } from '../gear.js'
import { suggestion } from '../today.js'
import { POSE, between, fighter } from '../fighter.js'
import { wearing } from '../samurai.js'
import { power } from '../power.js'
import * as aura from '../aura.js'
import { powerButton, powerLine } from './power.js'

const W = 360, H = 290, GOLD = '#F5B301'
const AXIS_COLORS = ['#FF5DA2', '#22D3EE', '#FBBF24', '#A3E635', '#C084FC', '#FB7185']
export const patchColor = i => AXIS_COLORS[i]

// ---------- Titles ----------

// Each belt band has its own. A black belt's track starts over at Lv 1.
const TITLES = [[1, 'Fresh on the mat'], [6, 'Shrimp in training'], [12, 'Frame builder'], [21, 'Mat rat'], [31, 'Technician'], [41, 'Problem solver'], [51, 'Game builder'], [61, 'Professor in the making'], [71, 'Grinder of grinders']]
const BLACK_TITLES = [[1, 'Black belt'], [11, 'Professor'], [31, 'Master of the mat']]
export const titleOf = L => (L.black ? BLACK_TITLES : TITLES).filter(([l]) => L.level >= l).pop()[1]

// ---------- Your look: free to change, and nothing to do with what you've earned ----------

export const SKINS = ['#F3D3B3', '#E8B48A', '#C68E5E', '#A9714B', '#7A4A2E', '#4E2F1F'], HAIRS = ['#17100C', '#2A1D15', '#6B4226', '#C9A24B', '#B5532A', '#C9CCD3'], GIS = ['#F4F3EE', '#2F5FC4', '#33343D']
const CUTS = { Short: {}, Strip: { stripe: true }, Bun: { bun: true }, Shaved: { hair: '' } }
const KITS = ['Match my theme', 'Just my look']
const STARTER = { skin: SKINS[2], hair: HAIRS[1], gi: GIS[0], cut: 'Short', beard: 'No beard', kit: KITS[0] }

// What each fighter theme adds to the look you picked. `room` is for standing around in: it comes off to roll.
const KIT = {
  grime: { trim: '#F9C80E', band: '#F9C80E', room: { head: { kind: 'kabuto', bowl: '#2A261C', trim: '#F9C80E' } } },
  ashigaru: { trim: '#FF8C7C', band: '#FF8C7C', room: { head: { kind: 'jingasa', bowl: '#3A3D43', trim: '#FF8C7C' } } },
  arcade: { trim: '#2F66E2', wraps: '#4FE0FF', head: { kind: 'shades', bowl: '#14122E', trim: '#4FE0FF' } },
  inferno: { trim: '#C2400F', wraps: '#8E1A0B', head: { kind: 'horns', bowl: '#34201A', trim: '#FF7A33' } },
  ki: { trim: '#2C62D6', wraps: '#F4F3EE', band: '#FFB23A', rash: { gi: '#24439A', trim: '#FFB23A' }, head: { kind: 'knot', bowl: '#C24A06', trim: '#FFB23A' } },
  contender: { trim: '#2A55C4', wraps: '#F4EFE0', room: { gloves: '#C81F26', towel: '#F4EFE0' } },
  hex: { trim: '#7B4FC0', wraps: '#C3A2FF', band: '#7B4FC0', spell: '#5CF29A', rash: { gi: '#33265C', trim: '#5CF29A' }, room: { head: { kind: 'orbit', bowl: '#5CF29A', trim: '#C3A2FF' } } },
  titan: { trim: '#C01E28', wraps: '#F4EFE9', band: '#C01E28', rash: { gi: '#414750', trim: '#E2424A' }, room: { head: { kind: 'kettlebell', bowl: '#8C95A3', trim: '#C01E28' } } },
  regen: { trim: '#E0307C', wraps: '#F6EFE2', band: '#6FE6E0', rash: { gi: '#1B5F69', trim: '#FF85B8' }, room: { head: { kind: 'gills', bowl: '#FF85B8', trim: '#A81457' } } },
}
const kitNow = f => f.kit === KITS[1] ? {} : KIT[wearing()]

// A theme color as #RRGGBB, which is what the drawing works with.
export function themed(token) {
  const probe = document.body.appendChild(document.createElement('i'))
  probe.style.color = `var(${token})`
  const rgb = getComputedStyle(probe).color.match(/\d+/g) || [200, 40, 140]
  probe.remove()
  return '#' + rgb.slice(0, 3).map(n => (+n).toString(16).padStart(2, '0')).join('')
}

// The part of a look you pick that shows on the body.
export const features = f => ({ skin: f.skin, hair: f.hair, ...CUTS[f.cut], beard: f.beard === 'Beard' ? f.hair : '' })

// `on` is for a fight card: the belt you had that day, and gi or no-gi as the event was.
export function myLook(pick = S.settings.fighter, inRoom = false, on = {}) {
  const f = { ...STARTER, ...pick }, { band, room, rash, ...extra } = kitNow(f), rank = on.rank || currentRank(), belt = BELT_LOOK[rank.belt] || BELT_LOOK.White, L = bjjLevel(), level = L.black ? 100 : L.level, g = gear()
  const kit = (on.nogi ?? nogi()) ? { gi: themed('--neon'), trim: themed('--neon-2'), pants: '#2B2630', ...rash } : { gi: f.gi, trim: extra.trim || (f.gi === GIS[0] ? '#CFCBBE' : '#15151B') }
  return { ...features(f), ...extra, ...kit, ...(inRoom ? room : {}), bulk: 1,
    belt: belt.belt, bar: belt.bar, tape: Math.min(4, rank.stripes), band: band || (level >= 75 ? GOLD : level >= 10 ? themed('--neon-2') : ''),
    patches: AXIS_COLORS.map((color, i) => g['patch' + i].got ? { color, level: g['patch' + i].got } : null) }
}

// ---------- The room ----------

// Better gear, better colors: your theme, then a stripe, then two colors, then gold.
const metal = (got, plain = 'var(--st-ink)') => got > 3 ? GOLD : got > 2 ? 'var(--st-glow)' : plain
const flag = (i, n, x = 14 + i * 28.4) => `<path d="M${x} ${17 + sag(x)}h21l-10.5 19z" fill="${i % 3 === 2 ? 'var(--st-ink)' : i % 3 ? 'var(--st-glow)' : 'var(--neon-2)'}"/>`
const sag = x => 10 * Math.sin(x / W * Math.PI)
const RIBBON = { Gold: '#F5B301', Silver: '#D5DBE3', Bronze: '#D08A4E' }
const shoe = (x, got) => `<path d="M${x} 257v-13q5 4 9 0l12 8q6 1 6 5z" fill="${got > 3 ? GOLD : got > 2 ? 'var(--neon-2)' : 'var(--st-ink)'}"/>${got > 1 ? `<path d="M${x + 11} 249l-4 6M${x + 15} 251l-4 5" stroke="var(--st-glow)" stroke-width="2"/>` : ''}<path d="M${x - 1} 258.500h29" stroke="${got > 2 ? 'var(--st-glow)' : 'var(--st-muted)'}" stroke-width="3" stroke-linecap="round"/>`

// Where each piece sits ([x, y, width, height] is its tap target) and how it looks after `got` steps.
const ROOM = [
  { box: [0, 208, W, 82], draw: () => `<path d="M34 214H326L${W} ${H}H0z" fill="color-mix(in srgb,var(--st-glow) 42%,var(--st-sky))"/><path d="M118 214L76 ${H}M242 214l42 ${H - 214}M20 243h320" stroke="var(--st-sky)" stroke-opacity=".45" stroke-width="1.5"/>` },
  { box: [108, 26, 44, 54], draw: () => '<path d="M130 0v44" stroke="var(--st-muted)" stroke-width="1.5"/><circle cx="130" cy="62" r="30" fill="#FFD98A" opacity=".16"/><path d="M116 62q0-18 14-18t14 18z" fill="#FFC857"/><path d="M124 62h12q-1 6-6 6t-6-6z" fill="#FFF3D0"/>' },
  { box: [288, 200, 48, 62], draw: () => '<path d="M311 238q-22-6-22-26 18 2 22 20 1-26 18-30 5 22-14 34" fill="#4DB585"/><path d="M311 238q-4-20 0-38 8 18 2 38" fill="#7BD3A8"/><path d="M299 236h25l-3 24h-19z" fill="#C9784E"/>' },
  { box: [262, 92, 44, 44], draw: () => '<circle cx="284" cy="114" r="17" fill="var(--st-ink)"/><circle cx="284" cy="114" r="13.5" fill="var(--st-sky)"/><path d="M284 114v-9M284 114l6 4" stroke="var(--st-glow)" stroke-width="2.5" stroke-linecap="round"/><path d="M280 94h8" stroke="var(--st-ink)" stroke-width="4" stroke-linecap="round"/>' },
  { box: [228, 46, 92, 42], draw: () => '<g class="neon-sign"><rect x="233" y="53" width="82" height="28" rx="9" fill="none" stroke="var(--st-glow)" stroke-width="2.5"/><text x="274" y="73" text-anchor="middle" fill="var(--st-glow)">roll slow</text></g>' },
  { box: [314, 82, 42, 112], draw: () => '<path d="M335 40v52" stroke="var(--st-muted)" stroke-width="2" stroke-dasharray="3 2"/><rect x="321" y="92" width="28" height="92" rx="12" fill="#B3363C"/><path d="M321 116h28M321 160h28" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>' },
  { box: [152, 46, 84, 60], draw: () => `<rect x="150" y="44" width="92" height="82" rx="8" fill="var(--st-ink)"/><rect x="155" y="49" width="82" height="72" rx="5" fill="#8FC7F2"/><path d="M155 108l22-32 14 18 12-14 34 34v2q0 5-5 5h-72q-5 0-5-5z" fill="#5C7FA8"/><path d="M177 76l-8 12 7-2 5 4 5-2zM203 80l-6 7 5 1 5 3 4-2z" fill="#fff"/><path d="M196 49v72" stroke="var(--st-ink)" stroke-width="4"/>` },
]
const PLACES = {
  weeks: { box: [4, 4, 352, 40], draw: g => `<path d="M0 17Q${W / 2} 37 ${W} 17" fill="none" stroke="var(--st-muted)" stroke-width="1.5"/>${Array.from({ length: g.got }, (_, i) => flag(i)).join('')}` },
  medals: { box: [10, 52, 96, 58], draw: () => `<path d="M14 58h88" stroke="var(--st-muted)" stroke-width="4" stroke-linecap="round"/>${comps().slice(-5).map((t, i) => `<path d="M${16 + i * 18} 58h9v24h-9z" fill="${i % 2 ? 'var(--neon-2)' : 'var(--st-glow)'}"/><circle cx="${20.5 + i * 18}" cy="90" r="8" fill="${RIBBON[t.place] || 'var(--st-0)'}" stroke="var(--st-sky)" stroke-width="1.5"/>`).join('')}` },
  bibs: { box: [252, 140, 62, 50], draw: () => bibs().slice(-2).map((r, i) => `<g transform="translate(${256 + i * 14} ${144 + i * 8}) rotate(${i ? 5 : -4})"><rect width="40" height="30" rx="3" fill="#FDFDFD"/><path d="M0 3q0-3 3-3h34q3 0 3 3v4H0z" fill="var(--neon-2)"/><text class="bib" x="20" y="23" text-anchor="middle">${{ 'Half marathon': '13.1', Marathon: '26.2', '10K': '10K', '5K': '5K' }[r.distance] || 'RACE'}</text></g>`).join('') },
  books: { box: [10, 122, 96, 48], draw: g => `${Array.from({ length: g.got }, (_, i) => { const h = 22 + (i * 7) % 12; return `<rect x="${16 + i * 7}" y="${160 - h}" width="6" height="${h}" rx="1" fill="${['var(--st-glow)', '#22D3EE', 'var(--st-ink)', '#FBBF24', 'var(--neon-2)'][i % 5]}"/>` }).join('')}<path d="M12 162h92" stroke="#A9714B" stroke-width="5" stroke-linecap="round"/>` },
  skis: { box: [106, 122, 34, 122], draw: g => `<g stroke-linecap="round" fill="none"><path d="M116 238l10-104q1-7 6-8M125 239l7-102q1-7 6-8" stroke="${metal(g.got)}" stroke-width="5"/>${g.got > 1 ? '<path d="M121.5 180l1.5-16M129 181l1-16" stroke="var(--neon-2)" stroke-width="5"/>' : ''}</g>` },
  shoes: { box: [12, 232, 52, 36], draw: g => shoe(18, g.got) + shoe(32, g.got) },
  bell: { box: [68, 220, 44, 46], draw: g => { const r = 10 + g.got * 1.5; return `<g transform="translate(89 ${258 - r})"><path d="M${-r * .55} ${-r * .5}q0-${r * 1.15} ${r * .55}-${r * 1.15}t${r * .55} ${r * 1.15}" fill="none" stroke="${metal(g.got, 'var(--st-muted)')}" stroke-width="4.5"/><circle r="${r}" fill="${metal(g.got, 'var(--st-muted)')}"/><circle r="${r * .45}" fill="var(--st-sky)" opacity=".55"/></g>` } },
}

// What's painted on the wall in each fighter theme, behind everything you've earned.
const WALLS = {
  grime: '<g fill="var(--st-glow)" opacity=".3"><circle cx="186" cy="118" r="74"/><path d="M140 170h6v26a3 3 0 0 1-6 0zM164 180h6v20a3 3 0 0 1-6 0zM196 182h6v14a3 3 0 0 1-6 0zM222 172h6v30a3 3 0 0 1-6 0z"/></g>',
  ashigaru: '<g opacity=".55"><path d="M146 30v178M226 30v178" stroke="var(--st-sky)" stroke-width="3"/><path d="M148 36h28v120h-28z" fill="#C9574B"/><path d="M228 36h28v120h-28z" fill="#D9B34E"/><path d="M155 52h14M155 62h14M235 52h14M235 62h14" stroke="var(--st-sky)" stroke-width="6"/></g>',
  arcade: '<g opacity=".7"><circle cx="186" cy="124" r="62" fill="#FF7A5C"/><path d="M120 118h132v5H120zM120 134h132v7H120zM120 152h132v9H120zM120 172h132v12H120z" fill="var(--st-sky-2)"/><path d="M0 208v-44h30v-20h24v34h22v-24h26v30h20v24zM360 208v-58h-28v26h-22v-40h-26v52h-20v20z" fill="var(--st-sky)"/></g>',
  inferno: '<path d="M0 0h360v14l-18 20-14-22-20 34-16-34-22 18-18-20-24 40-18-38-20 20-22-22-20 32-18-30-22 44-16-44-20 22-20-24-14 14z" fill="var(--st-sky)"/><path d="M0 208v-26q14 6 18-22 10 16 16 26 10-24 8-44 20 22 20 46 14-8 14-24 14 14 16 44zM360 208v-34q-12 8-16-18-12 16-14 28-12-18-10-40-22 22-22 42-12-6-14-20-14 16-14 42z" fill="#E8501C" opacity=".55"/>',
  ki: '<path d="M0 0h360v208H0z" fill="#2F6FD6" opacity=".34"/><g stroke="#fff" stroke-opacity=".16" stroke-width="2">' + Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (i + .5) / 17; return `<path d="M${Math.round(186 - Math.cos(a) * 96)} ${Math.round(190 - Math.sin(a) * 96)}L${Math.round(186 - Math.cos(a) * 300)} ${Math.round(190 - Math.sin(a) * 300)}"/>` }).join('') + '</g><path d="M0 150l26-6 12-24h44l10 22 40 22 54 6 62-10 20-32h40l12 26 40 6v48H0z" fill="#8A5A5E" opacity=".75"/><path d="M0 182l60-8 80 8 90-6 70 6 60-10v36H0z" fill="#6E3F2C" opacity=".9"/>',
  contender: '<path d="M150 0h72l84 208H66z" fill="#FFE0A0" opacity=".16"/><g opacity=".9"><path d="M0 136h360" stroke="#C81F26" stroke-width="5"/><path d="M0 154h360M0 172h360" stroke="#F4EFE0" stroke-width="5"/><path d="M0 190h360" stroke="#2A55C4" stroke-width="5"/><path d="M142 130h8v66h-8zM214 130h8v66h-8z" fill="#F4EFE0" opacity=".5"/></g>',
  hex: '<g opacity=".85"><circle cx="186" cy="112" r="82" fill="#0F4430"/><circle cx="186" cy="112" r="82" fill="none" stroke="#5CF29A" stroke-width="3"/><circle cx="186" cy="112" r="72" fill="none" stroke="#C3A2FF" stroke-width="1.5"/><path d="' + Array.from({ length: 8 }, (_, i) => { const a = i * 3 * Math.PI * 2 / 7 - Math.PI / 2; return `${i ? 'L' : 'M'}${(186 + Math.cos(a) * 72).toFixed(1)} ${(112 + Math.sin(a) * 72).toFixed(1)}` }).join('') + '" fill="none" stroke="#5CF29A" stroke-width="1.5" opacity=".8"/></g><g opacity=".7"><path d="M0 0h10v208H0zM350 0h10v208h-10z" fill="#3A281C"/><path d="M0 104h70v5H0zM0 188h70v5H0zM300 104h60v5h-60z" fill="#3A281C"/></g>',
  titan: '<g opacity=".8"><circle cx="186" cy="116" r="80" fill="#8E1B1C"/><circle cx="186" cy="116" r="72" fill="none" stroke="#D9382F" stroke-width="6"/><circle cx="186" cy="116" r="50" fill="none" stroke="#D9382F" stroke-width="2"/></g><path d="M0 208V96l26 22 18 44 30 12 8 34zM360 208V88l-24 20-14 46-32 16-8 38z" fill="#3A1012" opacity=".85"/><g opacity=".9"><path d="M20 100h332" stroke="#8C95A3" stroke-width="5"/><path d="M26 66h10v68H26zM336 66h10v68h-10z" fill="#1B1516"/><path d="M40 74h9v52h-9zM323 74h9v52h-9z" fill="#C01E28"/></g>',
  regen: '<g opacity=".9"><path d="M96 0h40L84 208H20zM212 0h30l58 208h-52z" fill="#9FF3EC" opacity=".12"/><circle cx="186" cy="112" r="70" fill="#0C5560"/><circle cx="186" cy="112" r="70" fill="none" stroke="#6FE6E0" stroke-width="7"/><path d="M121 128q16-12 32 0t32 0 32 0 34 0a70 70 0 0 1-130 0z" fill="#1C8A90"/><g fill="none" stroke="#C9FFFA" stroke-width="2"><circle cx="150" cy="90" r="6"/><circle cx="164" cy="72" r="4"/><circle cx="222" cy="96" r="7"/><circle cx="214" cy="74" r="3"/></g></g><g opacity=".85" stroke-linecap="round" stroke-width="9" fill="none"><path d="M26 208v-46M26 182l-14-18M26 176l16-20M42 156v-14M12 164v-14" stroke="#FF85B8"/><path d="M334 208v-60M334 180l-16-16M334 170l15-18M318 164v-16" stroke="#E0307C"/></g>',
}

const piece = (k, i, label, [x, y, w, h], art, ghost) => {
  const on = UI.gear === k + '.' + i
  return `<g class="piece ${on ? 'on' : ''} ${ghost ? 'ghost' : ''}" data-act="gear" data-k="${k}.${i}" role="button" tabindex="0" aria-label="${esc(label)}">${art}<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/>${ghost ? `<text x="${x + w / 2}" y="${y + h / 2 + 6}" text-anchor="middle">+</text>` : ''}</g>`
}

function room() {
  const g = gear(), light = bjjLevel().black ? '#FF5A5F' : 'var(--st-glow)'
  // The window hangs furthest back, so it's drawn first; the mat goes under everything on the floor.
  const things = [6, 0, 1, 2, 3, 4, 5].filter(i => i < g.room.got).map(i => piece('room', i, g.room.thing(i), ROOM[i].box, ROOM[i].draw()))
  const rest = Object.entries(PLACES).filter(([k]) => g[k].got).map(([k, p]) => piece(k, g[k].got - 1, `${g[k].name}, ${plural(g[k].n, g[k].one, g[k].many)}`, p.box, p.draw(g[k])))
  // An outline marks where the next new thing goes, once you're on your way to it.
  const next = closest().find(x => x.k === 'room' || (PLACES[x.k] && !x.got)), spot = next && (next.k === 'room' ? ROOM[next.got] : PLACES[next.k])
  return `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Your room. Tap a piece to see how you earned it.">
    <defs><radialGradient id="spot"><stop offset="0" stop-color="${light}" stop-opacity=".4"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="color-mix(in srgb,var(--st-glow) 17%,var(--st-sky-2))"/><rect y="208" width="${W}" height="${H - 208}" fill="color-mix(in srgb,var(--st-glow) 7%,var(--st-sky))"/>
    <g pointer-events="none">${WALLS[wearing()] || ''}</g>${things.join('')}<ellipse class="aura" cx="186" cy="160" rx="120" ry="124" fill="url(#spot)" pointer-events="none"/>
    ${rest.join('')}${spot ? piece(next.k, next.got, `Next: ${next.thing(next.got)}`, spot.box, '', true) : ''}
    <ellipse cx="184" cy="265" rx="44" ry="6" fill="#000" opacity=".35"/></svg>`
}

// ---------- What you tapped, or the newest thing you earned ----------

const stepsLeft = g => g.next ? `${plural(g.left, `more ${g.one}`, `more ${g.many}`)} for ${g.thing(g.got)}` : ''

function caption() {
  const [k, at] = (UI.gear || '').split('.'), last = earned()[0], g = gear()[k], i = +at
  const say = (label, title, text) => `<p class="w-lbl">${esc(label)}</p><h2>${esc(title)}</h2><p class="small">${esc(text)}</p>`
  if (g && i >= g.got) return say('Next up', cap(g.thing(i)), `${stepsLeft(g)}. ${g.how}`)
  if (g) return say(`Earned ${when(g.dates[g.steps[i] - 1])}`, cap(g.thing(i)), `${g.k === 'medals' || g.k === 'bibs' ? '' : `${cap(plural(g.steps[i], g.one, g.many))}. `}${g.how}${g.next ? ` You’re at ${g.n}, and ${g.k === 'room' ? 'the next piece comes' : 'it grows again'} at ${g.next}.` : ''}`)
  if (last) return say(`Newest, ${when(last.date)}`, cap(last.thing), 'Tap anything in the room to see how you earned it.')
  return say('An empty room', 'It fills up as you train', 'Log a class and the mat rolls out. Nothing here is ever taken away.')
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1)
const when = d => { const [y, m, day] = d.split('-').map(Number), now = new Date(); return new Date(y, m - 1, day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(y === now.getFullYear() ? {} : { year: 'numeric' }) }) }

// On a day the app says to rest, your fighter does too.
const resting = () => suggestion().kind === 'rest'

export function fighterCard() {
  const rank = currentRank(), P = S.profile
  return `<section class="room-card" aria-labelledby="fighter-h">
    <div class="scene">${room()}<canvas id="fighter" aria-hidden="true"></canvas>
      <button class="fighter-tap" data-act="fighter-move" aria-label="Your fighter, ${esc(rankName(rank).toLowerCase())}. Tap to see a move."></button></div>
    <div class="room-cap" aria-live="polite">${caption()}</div>
    <div class="room-id"><div><h1 id="fighter-h">${esc(P.name || 'Your fighter')}</h1><p>${esc(rankName(rank))} · ${esc(titleOf(bjjLevel()))}</p></div>
      ${powerButton()}</div>
    ${powerLine()}
    <button class="card-link look" data-act="fighter-look">Change your look</button>
  </section>`
}

// ---------- The fighter moves ----------

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const MOVES = [[['bow', 420], ['bow', 260], ['stand', 380]], [['ready', 260], ['shoot', 200], ['shoot', 420], ['stand', 460]], [['ready', 260], ['win', 260], ['win', 620], ['stand', 380]]]
let turn = 0

// Fits the fighter to a canvas: `box` is the part of the drawing to show, [x, y, width].
export function draw(canvas, p, look, [x, y, w] = [32, -20, W / 1.2], mood, glow) {
  const wide = canvas.clientWidth * Math.min(3, devicePixelRatio || 1), high = wide * canvas.clientHeight / canvas.clientWidth, k = wide / w, ctx = canvas.getContext('2d')
  if (canvas.width !== Math.round(wide)) { canvas.width = Math.round(wide); canvas.height = Math.round(high) }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(k, 0, 0, k, -x * k, -y * k)
  if (glow) aura.back(ctx, glow)
  fighter(ctx, look, { p, mood })
  if (glow) aura.front(ctx, glow)
}

// Breathing lifts the shoulders, head and arms a touch and leaves the hips and feet planted.
const breathe = (p, t) => p.map((v, i) => i % 2 && (i < 4 || (i > 5 && i < 14)) ? v + Math.sin(t / 620) * 0.9 : v)

// Your energy: the form you're in (power.js) in your theme's colors, which stay the same in light and dark.
const SECOND = { ashigaru: '#F3CF62', grime: '#E9DFC0', arcade: '#4FE0FF', inferno: '#FFC552', ki: '#86B8FF', contender: '#FF4E48', hex: '#C3A2FF', titan: '#C8D0DB', regen: '#6FE6E0' }
export const glow = (form = power().form.i) => ({ form, a: themed('--st-glow'), b: SECOND[wearing()], k: 1 })

export function mountFighter(root) {
  const canvas = root.querySelector('#fighter')
  if (canvas) animate(canvas, { look: myLook(undefined, true), home: resting() ? 'rest' : 'stand', glow: { ...glow(), k: .8 } })
}

// Keeps a figure breathing on a canvas until it leaves the screen, and waits while the app is in the background.
// canvas.play() runs one of their moves, or the poses you give it. glow.now, if there is one, hears each frame.
export function animate(canvas, { look, home = 'stand', box, glow, mood = { happy: true } }) {
  let pose = POSE[home], queue = [], from = pose, start = 0
  const paint = (p, t) => draw(canvas, p, look, box, mood, glow && { ...glow, now: t })
  if (calm()) { canvas.play = () => {}; requestAnimationFrame(() => paint(pose, 0)); return }
  canvas.play = moves => { if (moves || !queue.length) { queue = (moves || MOVES[turn++ % MOVES.length]).map(([k, ms]) => [POSE[k === 'stand' ? home : k], ms]); from = pose; start = 0 } }
  requestAnimationFrame(function frame(t) {
    if (!canvas.isConnected) return
    glow?.now?.(t)
    if (queue.length) {
      start ||= t
      const [to, ms] = queue[0], x = Math.min(1, (t - start) / ms)
      pose = between(from, to, x * x * (3 - 2 * x))
      if (x === 1) { from = to; queue.shift(); start = 0 }
    }
    paint(breathe(pose, t), t)
    requestAnimationFrame(frame)
  })
}

// The choices every look has. `extra` goes before the gi, and gis can be left out.
export function lookFields(f, { skins = SKINS, gis = GIS, extra = '' } = {}) {
  const colors = (name, legend, list) => `<fieldset><legend>${legend}</legend><div class="swatches">${list.map((c, i) => `<label><input type="radio" name="${name}" value="${c}" ${c === f[name] ? 'checked' : ''} aria-label="${legend} ${i + 1}"><span style="background:${c}"></span></label>`).join('')}</div></fieldset>`
  return `${colors('skin', 'Skin', skins)}${colors('hair', 'Hair', HAIRS)}
    <fieldset><legend>Cut</legend>${radioChips('cut', Object.keys(CUTS), f.cut)}</fieldset>
    <fieldset><legend>Beard</legend>${radioChips('beard', ['No beard', 'Beard'], f.beard)}</fieldset>
    ${extra}${gis ? colors('gi', 'Gi', gis) : ''}`
}

function lookSheet() {
  const f = { ...STARTER, ...S.settings.fighter }
  openSheet('Change your fighter’s look', `<canvas class="look-preview" aria-hidden="true"></canvas>
    ${lookFields(f, { gis: nogi() ? null : GIS, extra: `<fieldset><legend>Theme gear</legend>${radioChips('kit', KITS, f.kit)}</fieldset>
    ${nogi() ? '<p class="hint">You log no-gi most, so your fighter wears a rash guard in your theme’s color.</p>' : ''}` })}`, {
    submitLabel: 'Save look',
    onMount: form => {
      const show = () => draw($('.look-preview', form), POSE.stand, myLook(Object.fromEntries(new FormData(form)), true), [43, 18, 270], { happy: true })
      form.addEventListener('change', show)
      requestAnimationFrame(show)
    },
    onSubmit: fd => { saveSettings({ fighter: { ...f, ...Object.fromEntries(fd) } }); toast('Look saved') },
  })
}

export const actions = {
  'gear': el => { UI.gear = UI.gear === el.dataset.k ? '' : el.dataset.k },
  'fighter-move': () => { $('#fighter')?.play(); return false },
  'fighter-look': () => { lookSheet(); return false },
}
