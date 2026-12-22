// How your fighter grows, in four parts: what your last training added, what grows next, your game map with
// the moves behind each side, and the card that shows up after you log something. Nothing here asks for more
// training than your week has room for: past your range, it says to let it wait.
import { S } from '../store.js'
import { UI } from '../ui.js'
import { cap, esc, fmtDate, parseD, plural, today } from '../util.js'
import { MASTERY } from '../model.js'
import { gainsOn, gameMap, pushes } from '../analysis.js'
import { TIERS, bjjLevel, skillTree } from '../skills.js'
import { radar } from '../charts.js'
import { loadPlan } from '../loadplan.js'
import { suggestion } from '../today.js'
import { closest, earned, gear } from '../gear.js'
import { power, powerOn, won } from '../power.js'
import { draw, myLook, patchColor } from './fighter.js'
import { POSE } from '../fighter.js'

const dayName = d => d === today() ? 'today' : parseD(d).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
const gain = (label, from, to) => `<li><span>${esc(label)}</span><b>${from} <i aria-label="to">→</i> ${to}</b></li>`
const badge = f => `<li class="new"><span>${esc(f.name)}</span><b>Achievement</b></li>`
const fresh = text => `<li class="new"><span>${esc(cap(text))}</span><b>New</b></li>`

// ---------- What your last training day added ----------

export function lastGrowth() {
  const day = [...S.session, ...S.activity].map(x => x.date).filter(d => d <= today()).sort().at(-1)
  if (!day) return ''
  const sides = gainsOn(day), things = earned().filter(e => e.date === day), bjj = S.session.some(s => s.date === day)
  // Each kind of day you trained counts one up: class, run, lift, ski.
  const counts = ['room', 'shoes', 'bell', 'skis'].map(k => gear()[k]).filter(g => g.dates.at(-1) === day).map(g => gain(cap(g.many), g.n - 1, g.n))
  const up = powerOn(day), feats = won().filter(f => f.date === day)
  if (!things.length && !sides.length && !counts.length && !up) return ''
  return `<section class="panel grew-panel" aria-labelledby="grew-h"><h2 id="grew-h">What grew ${esc(dayName(day))}</h2>
    <ul class="gains">${feats.map(badge).join('')}${up ? `<li><span>Power</span><b>+${up.toLocaleString()}</b></li>` : ''}${things.map(e => fresh(e.thing)).join('')}${sides.map(s => gain(s.label, s.from, s.to)).join('')}${counts.join('')}</ul>
    ${bjj && !sides.length ? '<p class="small muted">Name the moves you drilled or landed, and your game map grows with them.</p>' : ''}</section>`
}

// ---------- What grows next ----------

const meter = g => `<span class="meter mat"><span style="width:${Math.max(4, (g.n - g.from) / (g.next - g.from) * 100)}%"></span></span>`

export function nextUp() {
  const plan = loadPlan(), full = plan.known && ['over', 'high'].includes(plan.state), rest = suggestion().kind === 'rest'
  return `<section class="panel next-up" aria-labelledby="next-h"><h2 id="next-h">Grows next</h2>
    <ul class="gear-rows">${closest().map(g => row(g, cap(g.thing(g.got)), `${plural(g.left, `more ${g.one}`, `more ${g.many}`)}`)).join('')}</ul>
    <p class="small muted">${full || rest ? 'You’ve done plenty this week, so let these wait. Nothing fades while you rest.' : 'No rush. Nothing fades while you rest.'}</p>
    <button class="card-link" data-act="open-sub" data-sub="gear">Everything you can earn</button></section>`
}
const dot = g => g.axis ? `<i class="patch" style="background:${patchColor(+g.k.slice(5))}"></i>` : ''
const row = (g, title, text) => `<li><span class="gear-name">${dot(g)}${esc(title)}</span><span class="small muted">${esc(text)}</span>${g.next ? meter(g) : ''}</li>`

// Every piece, how far along it is, and what counts.
export function gearList() {
  const all = Object.values(gear()), steps = all.reduce((n, g) => n + g.got, 0)
  const line = g => `<li><span class="gear-name">${dot(g)}${esc(g.name)}</span><span class="small muted">${g.next ? `${g.n} of ${g.next}` : g.n ? `${g.n} in total` : 'not yet'}</span>${g.next ? meter(g) : ''}
    <span class="small">${esc(g.how)}${g.next ? ` Next: ${esc(g.thing(g.got))}.` : ''}</span></li>`
  return `<section class="panel wide"><p><b>${plural(steps, 'thing')}</b> earned so far. It all comes from your log. Days count once, so training twice in a day earns nothing extra, and nothing you’ve earned goes away.</p>
    <ul class="gear-rows full">${all.map(line).join('')}</ul></section>`
}

// ---------- Your game map: tap a side for the moves behind it and what would push it out ----------

const thinnest = axes => [...axes].sort((a, b) => a.v - b.v)[0].label

export function mapPanel() {
  const g = gameMap(), at = UI.axis || (g.empty ? '' : thinnest(g.axes)), a = g.axes.find(x => x.label === at), caught = g.axes.some(x => x.caught)
  return `<section class="panel game-map" aria-labelledby="map-h"><h2 id="map-h">Your game</h2>
    ${radar(g.axes, { then: g.grew, caught, pick: { act: 'axis', at } })}
    <p class="key" aria-hidden="true"><span><i class="rk-now"></i>Now</span>${g.grew ? '<span><i class="rk-then"></i>3 months ago</span>' : ''}${caught ? '<span><i class="rk-caught"></i>Where partners catch you</span>' : ''}</p>
    ${a ? side(a, g.grew) : '<p class="small muted">Log the moves you drill and land, and your map grows. Tap a side to see how to start it.</p>'}</section>`
}

function side(a, grew) {
  const move = (m, text, end) => `<li><button class="move-row-btn" data-act="st-move" data-id="${esc(m.tech.id)}"><span>${esc(m.tech.name)}<span class="small muted">${esc(text)}</span></span>${end}</button></li>`
  const patch = Object.values(gear()).find(g => g.axis === a.label)
  const behind = m => `${MASTERY[m.level]}${m.landed ? `, landed ${plural(m.landed, 'time')}` : ''}`
  return `<div class="side" aria-live="polite">
    <p class="side-head"><b>${esc(a.label)}</b><span class="side-v">${a.v}</span><span class="small muted">${grew && a.v !== a.then ? `${a.then} three months ago` : 'out of 100'}</span></p>
    <h3>What would grow it</h3><ul class="list">${pushes(a).map(p => move(p, p.how, `<b class="to">${a.v} → ${p.to}</b>`)).join('')}</ul>
    ${a.top.length ? `<h3>What’s behind it</h3><ul class="list">${a.top.map(m => move(m, behind(m), '<span aria-hidden="true">›</span>')).join('')}</ul>` : ''}
    <p class="small side-patch">${dot(patch)}${patch.got ? `The ${a.label.toLowerCase()} patch is on your fighter.` : `No ${a.label.toLowerCase()} patch yet.`}${patch.next ? ` ${plural(patch.left, `more ${patch.one}`, `more ${patch.many}`)} drilling or landing one ${patch.got ? 'and it grows' : 'and it’s sewn on'}.` : ''}</p>
    ${a.traps.length ? `<p class="small side-traps">Partners catch you with ${a.traps.map(m => `<b>${esc(m.tech.name.toLowerCase())}</b> (${plural(m.caught, 'time')})`).join(' and ')}.</p>` : ''}</div>`
}

// ---------- The card after you log something ----------

const LOGGED = ['session', 'activity', 'roll', 'round']
const entries = () => S.session.length + S.activity.length
const lastSaved = () => LOGGED.reduce((t, k) => S[k].reduce((m, x) => Math.max(m, x.updatedAt || 0), t), 0)
const snapshot = () => ({ entries: entries(), saved: lastSaved(), n: { BJJ: S.session.length, all: S.activity.length }, steps: Object.fromEntries(Object.entries(gear()).map(([k, g]) => [k, g.got])),
  tiers: Object.fromEntries(skillTree().nodes.map(n => [n.id, n.tier])), sides: gameMap().axes.map(a => [a.label, a.v]), level: bjjLevel().level, power: power().total, won: won() })

function gains(was, now) {
  const lines = now.won.filter(f => !was.won.some(w => w.id === f.id)).map(badge)
  if (now.power > was.power) lines.push(`<li><span>Power</span><b>+${(now.power - was.power).toLocaleString()}</b></li>`)
  Object.entries(now.steps).forEach(([k, got]) => { if (got > was.steps[k]) lines.push(fresh(gear()[k].thing(got - 1))) })
  if (now.level > was.level) lines.push(gain('BJJ level', was.level, now.level))
  now.sides.forEach(([label, v], i) => { if (v > was.sides[i][1]) lines.push(gain(label, was.sides[i][1], v)) })
  Object.keys(now.tiers).filter(id => now.tiers[id] > (was.tiers[id] || 0)).sort((a, b) => now.tiers[b] - now.tiers[a]).slice(0, 2)
    .forEach(id => lines.push(`<li><span>${esc(skillTree().byId[id].t.name)}</span><b>${now.tiers[id] > 1 ? TIERS[now.tiers[id]] : 'New move'}</b></li>`))
  return lines
}

// Compares your fighter before and after a save, and waits for the form to close. A backup or an import
// changes a lot at once, so those only move the starting point.
let was = null, waiting
export function watchGrowth() {
  const now = snapshot()
  if (!was || now.entries > was.entries + 1 || now.saved <= was.saved) { was = now; return }
  clearTimeout(waiting)
  waiting = setTimeout(function show() {
    if (document.querySelector('#sheet').open) { waiting = setTimeout(show, 400); return }
    const now = snapshot(), lines = gains(was, now)
    const title = now.n.BJJ > was.n.BJJ ? `Class ${now.n.BJJ} is in` : now.n.all > was.n.all ? 'That’s in your log' : 'Your fighter grew'
    was = now
    if (!lines.length) {
      if (title === 'Your fighter grew') return
      const g = closest()[0]
      lines.push(`<li><span>Next: ${esc(g.thing(g.got))}</span><b>${esc(plural(g.left, g.one, g.many))} to go</b></li>`)
    }
    showCard(title, lines)
  }, 700)
}

let hiding
function showCard(title, lines) {
  const card = document.querySelector('#grew') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'grew' }))
  card.setAttribute('role', 'status')
  card.innerHTML = `<button class="grew-open" data-act="goto" data-view="athlete" data-anchor=""><canvas aria-hidden="true"></canvas><span class="grew-text"><b>${esc(title)}</b></span></button>
    <ul class="gains">${lines.slice(0, 4).join('')}${lines.length > 4 ? `<li class="muted">and ${lines.length - 4} more</li>` : ''}</ul><button class="icon-btn" data-act="grew-close" aria-label="Close">×</button>`
  card.hidden = false
  draw(card.querySelector('canvas'), POSE.win, myLook(), [130, 22, 100], { happy: true })
  clearTimeout(hiding)
  hiding = setTimeout(() => { card.hidden = true }, 12000)
}
export const hideGrowth = () => { const card = document.querySelector('#grew'); if (card) card.hidden = true }

export const actions = {
  'axis': el => { UI.axis = el.dataset.k },
  'grew-close': () => { hideGrowth(); return false },
}
