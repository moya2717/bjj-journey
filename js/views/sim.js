// Live roll: pick a partner, then play twelve turns on the mat.
import { S, save, saveSettings } from '../store.js'
import { UI } from '../ui.js'
import { $, $$, cap, esc, newId, plural, posRole, toast, today, uniq } from '../util.js'
import { currentRank, masteryOf, masteryPips, sizeLabel, techById } from '../model.js'
import { videoSearch } from '../catalog.js'
import { BELT_LOOK } from '../vocab.js'
import { bring } from '../bring.js'
import { focusName } from '../focus.js'
import { OBJECTIVES } from '../objectives.js'
import { LADDER, PRACTICE, isOpen, nextUp } from '../ladder.js'
import { knownOf, sparring, sparringId, sparringWith } from '../sparring.js'
import { allLines, pickLine } from '../lines.js'
import { CONTROL, MENU, PARTNERS, STARTS, TURNS, controlOf, describe, lastRoll, lineStep, myGame, newRoll, play, tapFor } from '../sim.js'
import { tapInTime } from '../tap.js'
import * as stage from '../stage.js'
import { openSheet } from '../sheet.js'
import { POSE, fighter } from '../fighter.js'
import { GIS, HAIRS, SKINS, features } from '../look.js'
import { draw, glow, lookFields, myLook } from './fighter.js'
import { aGame, samurai, wearing } from '../samurai.js'
import { ARENAS } from '../arenas.js'
import { power } from '../power.js'

const beaten = () => S.settings.simBeaten || []
const usualStart = () => samurai() ? 'match' : 'new'
const usualPartner = () => (nextUp(beaten()) || LADDER.at(-1)).id
const startsWith = p => !!p.real && Object.keys(p.spots).length > 0
const foeOf = id => PARTNERS[id] || sparringWith(id)
function setupNow() {
  const c = UI.simSetup ||= { start: usualStart(), partner: usualPartner() }
  c.partner = foeOf(c.partner)?.id || usualPartner() // a deleted partner leaves, and a new profile keeps their place
  if (c.start === 'theirs' && !startsWith(foeOf(c.partner))) c.start = usualStart()
  return c
}
// A real partner starts where your rolls with them do.
function choose(id) {
  const c = setupNow(), p = foeOf(id)
  c.partner = p.id
  if (startsWith(p)) c.start = 'theirs'
  else if (c.start === 'theirs') c.start = usualStart()
}
// Tapping in time is on unless you turn it off, or your phone asks for less motion.
const timed = () => S.settings.simTap ?? !matchMedia('(prefers-reduced-motion: reduce)').matches
const recordWith = p => { const all = (S.settings.simLog || []).filter(r => (p.ids || [p.id]).includes(r.who)); return [all.filter(r => r.result === 'win').length, all.filter(r => r.result === 'loss').length] }

// The sequence the next roll is built around. A new one each time, or one from the start you picked.
const flags = () => S.settings.simFlags || []
const keyOf = k => k === 'last' ? lastRoll()?.start : k === 'match' ? 'Standing|Neutral' : STARTS[k] ? `${STARTS[k].pos}|${STARTS[k].role}` : MENU[k] ? k : ''
function upNext() {
  const c = setupNow(), p = foeOf(c.partner), on = c.start === 'theirs' ? c.partner : c.start
  if (UI.simLine?.for !== on) {
    const start = c.start === 'theirs' ? spotWith(p) : keyOf(c.start)
    // Close to a competition it's your A-game, or a sequence from standing until you have one.
    const known = { seen: S.settings.simSeen, out: flags().map(f => f.id) }, game = c.start === 'match' && samurai() && aGame(samurai().t).map(g => g.seq?.id)
    const line = c.start === 'open' ? null : (game && pickLine({ ...known, from: game })) || pickLine({ ...known, start })
    UI.simLine = { for: on, line, start: line?.start || start }
  }
  return UI.simLine
}
// One of the spots your rolls with them start from, the usual ones most often.
function spotWith(p) {
  const all = Object.entries(p.spots).flatMap(([k, n]) => Array(n).fill(k))
  return all[Math.floor(Math.random() * all.length)] || ''
}
const placeOf = k => { const [pos, role] = k.split('|'); return where({ pos, role }) }

export function view() {
  const g = UI.sim
  return `${g ? '' : '<div class="page-head"><h1>Live roll</h1></div>'}
    <section class="panel sim">${!g ? lobby() : g.over ? results(g) : turn(g)}</section>`
}

const mat = (label, inside = '') => `<div class="stage"><canvas role="img" aria-label="${esc(label)}"></canvas>${inside}</div>`

// ---------- Before the roll ----------

function lobby() {
  const c = setupNow(), p = foeOf(c.partner), rung = LADDER.indexOf(p), next = nextUp(beaten()), [won, lost] = recordWith(p)
  c.personal ??= Object.keys(myGame().mine).length > 0
  const { line, start } = upNext()
  return `${mat(`You and ${p.name}, about to roll`, p.says ? `<p class="stage-says">${esc(p.says.hi)}</p>` : '')}
    <div class="vs"><p class="small muted">${p.real ? 'Your training partner' : rung < 0 ? 'Practice partner' : `Partner ${rung + 1} of ${LADDER.length}${beaten().includes(p.id) ? ', beaten' : ''}`}${won + lost ? ` · you’re ${won}–${lost}${p.real ? ' in the game' : ''}` : ''}</p>
      <h2>${esc(p.name)}</h2>${p.style ? `<p>${esc(p.style)}. <span class="muted">${esc(p.tip)}</span></p>` : ''}${p.real ? whoIs(p) : ''}${faceOff(p)}</div>
    <button class="btn go" data-act="sim-go">Slap hands and roll</button>
    ${p.real ? `<div class="row-actions"><button class="btn sm ghost" data-act="goto" data-view="rolls" data-anchor="opp:${esc(p.key)}">Your log with them</button>${p.profile ? '<button class="btn sm ghost" data-act="sim-look">Change their look</button>' : `<button class="btn sm ghost" data-act="partner-edit" data-name="${esc(p.name)}">Make a profile</button>`}</div>` : ''}
    ${partners(c)}
    ${line ? `<div class="line-card"><p class="small muted">${c.start === 'match' && line.mine ? 'Your A-game' : 'This roll'} · ${esc(placeOf(line.start))}</p><h3>${esc(line.name)}</h3>
      <ol>${line.steps.map(x => `<li class="${x.who}">${x.who === 'me' ? esc(techById(x.id).name) : esc(x.label)}</li>`).join('')}</ol>
      <button class="link" data-act="sim-another">Give me another</button></div>`
      : `<p class="small muted" style="margin-top:12px">${c.start === 'open' ? 'An open roll, with no sequence.' : `No sequence starts from ${start ? esc(placeOf(start)) : 'there'} yet, so this one is an open roll.`}</p>`}
    <h3>The ladder</h3>
    <div class="ladder" role="group" aria-label="The ladder">${LADDER.map(x => face(x, c.partner === x.id)).join('')}</div>
    <p class="small muted">${next ? `Beat ${esc(next.name)} to ${LADDER.at(-1) === next ? 'clear the ladder' : 'open the next one'}.` : 'You’ve cleared the ladder. Everyone’s open for a rematch.'}</p>
    <button class="link sim-more" data-act="sim-more" aria-expanded="${!!UI.simMore}">${UI.simMore ? 'Hide the setup' : 'Change the setup'}</button>
    ${UI.simMore ? setup(c) : ''}`
}

// Your power against theirs. Theirs is only how hard they are for you, put as a number, and neither changes your odds.
function faceOff(p) {
  const mine = power().total, theirs = Math.round(mine * (1 - 3 * p.you) / 100) * 100
  return theirs ? `<div class="face-off" title="Theirs is how hard they are for you"><span><small>Your power</small><b class="big">${mine.toLocaleString()}</b></span><i aria-hidden="true">VS</i><span><small>${esc(named(p) ? p.name.replace('The ', '') : 'Them')}</small><b class="big">${theirs.toLocaleString()}</b></span></div>` : ''
}

// The people you've logged. Whoever you rolled with last comes first, so someone new does too.
function partners(c) {
  const all = sparring(), shown = UI.more.sparring || 6
  return `<h3>Your training partners</h3>${all.length ? `<div class="ladder" role="group" aria-label="Your training partners">${all.slice(0, shown).map(p => face(p, c.partner === p.id)).join('')}</div>${all.length > shown ? `<button class="btn ghost show-more" data-act="show-more" data-k="sparring" data-n="6">Show ${Math.min(6, all.length - shown)} more</button>` : ''}`
    : '<p class="small muted">Put a name on a roll and that person shows up here, with the game you’ve seen from them.</p><div class="row-actions"><button class="btn sm ghost" data-act="new-roll">Log a roll</button></div>'}`
}

// Who they are and how they play, all of it from your log, and how much there is to go on.
const SIZED = { Lighter: 'lighter than you', Similar: 'about your size', Heavier: 'heavier than you' }
const most = count => Object.entries(count).sort((a, b) => b[1] - a[1]).map(([id, n]) => [techById(id), n]).filter(([t]) => t).slice(0, 3).map(([t, n]) => esc(t.name.toLowerCase()) + (n > 1 ? ` (${n})` : '')).join(', ')
function whoIs(p) {
  const bits = [p.belt && `${p.belt} belt`, SIZED[p.size], ...p.styles.map(s => s.toLowerCase())].filter(Boolean).join(', ')
  const missed = Object.fromEntries(Object.entries(p.missed).filter(([id]) => !p.landed[id]))
  const facts = [['Has caught you with', most(p.goesFor)], ['You’ve stopped', most(p.stopped)], ['You’ve landed', most(p.landed)], ['Hasn’t worked yet', most(missed)]].filter(f => f[1])
  return `${bits ? `<p>${esc(cap(bits))}.</p>` : ''}
    ${facts.length ? `<ul class="foe-facts">${facts.map(([label, moves]) => `<li><b>${label}:</b> ${moves}</li>`).join('')}</ul>` : ''}
    <p class="small muted">${esc(knownOf(p))}</p>`
}

function face(p, on) {
  const open = isOpen(p.id, beaten()), won = beaten().includes(p.id)
  return `<button class="face ${on ? 'on' : ''} ${open ? '' : 'locked'}" data-act="sim-partner" data-k="${esc(p.id)}" aria-pressed="${on}" ${open ? '' : 'disabled'}>
    <canvas width="112" height="112" data-face="${esc(p.id)}" aria-hidden="true"></canvas><span>${open ? esc(p.name.replace('The ', '')) : 'Locked'}</span>${won ? '<i class="won" aria-label="Beaten">✓</i>' : ''}</button>`
}

const startName = k => k === 'theirs' ? `Where your rolls with ${foeOf(UI.simSetup.partner).name} start` : k === 'new' ? 'Somewhere new each time' : k === 'match' ? 'Your A-game' : k === 'open' ? 'Anywhere, with no sequence' : STARTS[k]?.label || (OBJECTIVES[k] ? focusName(k) : posRole(...k.split('|')))

function setup(c) {
  const my = myGame(), last = lastRoll(), logged = Object.keys(my.mine).length > 0, caught = Object.keys(my.caught).length > 0, focus = OBJECTIVES[bring()?.k] ? bring().k : S.settings.focus?.k
  const pick = (act, k, label, on) => `<button class="choice ${on ? 'on' : ''}" data-act="${act}" data-k="${esc(k)}" aria-pressed="${on}">${label}</button>`
  const p = foeOf(c.partner), starts = uniq([...(startsWith(p) ? ['theirs'] : []), ...(samurai() ? ['match'] : []), 'new', ...(focus ? [focus] : []), ...my.starts, ...(last ? ['last'] : []), ...Object.keys(STARTS), 'open'])
  const flagged = flags().map(f => ({ ...f, line: allLines().find(l => l.id === f.id) })).filter(f => f.line)
  return `<div class="sim-setup">
    <p class="field-label">Where it starts</p>
    <div class="choice-grid">${starts.map(k => pick('sim-start', k, k === 'last' ? `Recreate my last roll: ${posRole(last.roll.position, last.roll.role)}${last.roll.level && last.roll.level !== 'Unknown' ? `, ${esc(last.roll.level.toLowerCase())} belt` : ''}${last.roll.size ? `, ${esc(sizeLabel(last.roll.size))}` : ''}` : esc(startName(k)), c.start === k)).join('')}</div>
    <p class="field-label">Practice partners</p>
    <div class="choice-grid">${PRACTICE.map(p => pick('sim-partner', p.id, esc(p.name), c.partner === p.id)).join('')}</div>
    <p class="field-label">How you play</p>
    <div class="choice-grid">${pick('sim-timing', '', 'Tap in time to finish and escape', timed())}${logged ? pick('sim-toggle', 'personal', 'Use the moves I log', !!c.personal) : ''}${caught && !p.real ? pick('sim-toggle', 'rehearse', 'Rehearse my problem spots', !!c.rehearse) : ''}</div>
    <ul class="small muted fix-list">
      <li>Your power comes from your log. Theirs is how hard they are for you, put as a number. Neither one changes your odds: the moves you’ve drilled do.</li>
      <li>${TURNS} turns. Points follow IBJJF scoring and count once you stabilize; near misses earn advantages. A submission ends it.</li>
      <li>Control decides how hard a finish is. With almost none, the green is a sliver and the marker flies. Each control move you land first makes it wider and slower, and with a lot it takes one tap less.</li>
      <li>Moves you’ve drilled land more often and get a little more green. So does the right answer to what they just did.</li>
      <li>Some options are moves for the other person, like a sweep when you’re on top. Spot them, or pay for it.</li>
      ${caught && !p.real ? '<li>Rehearsing, your partner goes for what has caught you from each spot.</li>' : ''}
    </ul>
    ${p.real ? `<p class="field-label">How ${esc(p.name)} plays</p>
    <p class="small muted">From your log and nothing else. They go for what has caught you, from the spots it happened. What you’ve landed on them lands more, what they’ve stopped lands less, and your results set how hard they are. In a sequence, they react to its own steps the way it’s written.</p>` : ''}
    <p class="field-label">About the sequences</p>
    <p class="small muted">Standard, widely taught sequences, plus the ones you’ve built. No coach has checked them yet. If yours teaches a step differently, tap Looks wrong on it after a roll and that sequence stops coming up.</p>
    ${flagged.length ? `<ul class="list">${flagged.map(f => `<li><p>${esc(f.line.name)}: <span class="muted">${esc(f.step)}</span></p><div class="row-actions"><button class="btn sm ghost" data-act="sim-unflag" data-id="${esc(f.id)}">Put it back</button></div></li>`).join('')}</ul>` : ''}</div>`
}

// ---------- During the roll ----------

const named = p => p.says || p.real
const board = g => `<div class="hud">
    <div><span>You</span><b data-hud="me">${g.me}</b><small data-hud="advMe">${advs(g.advMe)}</small></div>
    <p><span data-hud="turn">Turn ${Math.min(g.turn, TURNS)} of ${TURNS}</span></p>
    <div class="them"><span>${esc(named(g.foe) ? g.foe.name.replace('The ', '') : 'Them')}</span><b data-hud="them">${g.them}</b><small data-hud="advThem">${advs(g.advThem)}</small></div>
  </div>`
const advs = n => n ? plural(n, 'adv', 'adv') : ''
const where = g => g.pos + (g.role === 'Neutral' ? '' : g.role === 'Top' ? ', on top' : ', underneath')

const CHANCES = ['long shot', 'hard', 'fair', 'good', 'strong']
const KIND = { Submission: 'sub', Escape: 'def', Retention: 'def', Control: 'ctl', Transition: 'ctl' }
function card(g, o, i) {
  const t = techById(o.id), m = masteryOf(t).level, finish = t.type === 'Submission' && !o.defend
  return `<button class="move ${KIND[t.type] || 'go'} ${o.defend ? 'defend' : ''} ${UI.simHint === g.turn && o.step >= 0 ? 'hinted' : ''}" data-act="sim-move" data-i="${i}">
    ${o.answer && !(o.step >= 0) ? '<span class="tag good">Your answer</span>' : o.defend ? '<span class="tag">Defend</span>' : o.mine ? '<span class="tag">Your move</span>' : ''}
    <strong>${esc(t.name)}</strong>
    <span class="small muted">${esc(t.type)}${finish && !g.threat ? `, ${CHANCES[controlOf(g)]}` : ''} ${m ? masteryPips(m) : ''}</span></button>`
}

function turn(g) {
  const ask = g.threat ? `They’re attacking with the ${esc(techById(g.threat.id).name.toLowerCase())}. Defend it or risk the tap.`
    : g.pending?.line ? `${esc(g.pending.label)} What’s your answer?`
    : g.pending ? `They react: ${esc(g.pending.label.toLowerCase())}. What’s your answer?` : g.log.length ? 'What do you do?' : 'What do you do? Now and then one of these doesn’t fit.'
  const control = controlOf(g), step = lineStep(g), mine = g.line?.steps.filter(x => x.who === 'me').length
  return `${mat(describe(g), board(g))}
    <p class="sim-where"><span data-where>${esc(where(g))}</span><span class="control" role="img" aria-label="Control: ${CONTROL[control].toLowerCase()}"><small>Control</small>${[1, 2, 3, 4].map(i => `<i class="${i <= control ? 'on' : ''}"></i>`).join('')}</span></p>
    <p class="sim-caption" role="status" data-caption>${esc(g.log[0]?.text || `${describe(g)}. Twelve turns.`)}</p>
    ${lesson(g.log[0]?.lesson)}
    <p class="${g.threat ? 'sim-react danger' : g.pending ? 'sim-react' : 'field-label'}" data-ask>${ask}</p>
    <div class="moves" data-moves>${g.options.map((o, i) => card(g, o, i)).join('')}</div>
    <div class="row-actions sim-foot"><button class="btn sm ghost" data-act="sim-quit">Stop</button>
      ${g.line ? `<span class="small muted">${esc(g.line.name)}: ${g.line.hit.length} of ${mine}</span>` : ''}
      ${step && !g.threat ? `<button class="link" data-act="sim-hint">Hint</button>` : ''}</div>`
}

// Why the step you found works, or what the sequence had there.
const lesson = l => !l || !l.ok && !l.cue ? '' : `<p class="sim-why ${l.ok ? 'ok' : ''}">${l.ok ? `<b>Why it works:</b> ${esc(l.why || 'It’s the next step in your sequence.')}` : `<b>The answer there: ${esc(techById(l.id).name.toLowerCase())}.</b> ${esc(l.why)}`}</p>`

// ---------- The figures ----------

const beltOf = name => (BELT_LOOK[name] || BELT_LOOK[currentRank().belt] || BELT_LOOK.White).belt
// A real partner is drawn plain until you say what they look like. Only their size and belt come from your log.
// Their name picks the gi, so they don't all look alike.
const PLAIN = { skin: '#C9C2B8', hair: HAIRS[1], cut: 'Shaved', beard: 'No beard' }
const PLAIN_GIS = ['#8A93A3', '#7C9A8E', '#A88F6C', '#8F7FA3', '#A37C7C']
const plainFor = p => ({ ...PLAIN, gi: PLAIN_GIS[[...p.name].reduce((n, c) => n + c.charCodeAt(0), 0) % PLAIN_GIS.length] })
function realLook(p, pick = p.profile?.look) {
  const f = { ...plainFor(p), ...pick }
  return { ...features(f), gi: f.gi, trim: f.gi === GIS[0] ? '#CFCBBE' : '#3A404C', belt: p.belt ? beltOf(p.belt) : '#5F6878', bulk: { Lighter: 0.9, Heavier: 1.16 }[p.size] || 1 }
}
const lookOf = p => p.real ? realLook(p) : { ...p.look, belt: beltOf(p.belt) }

function lookSheet(p) {
  const plain = plainFor(p), f = { ...plain, ...p.profile.look }
  openSheet(`${p.name}’s look`, `<canvas class="look-preview" aria-hidden="true"></canvas>${lookFields(f, { skins: [PLAIN.skin, ...SKINS], gis: [plain.gi, ...GIS] })}`, {
    submitLabel: 'Save look',
    onMount: form => {
      const show = () => draw($('.look-preview', form), POSE.stand, realLook(p, Object.fromEntries(new FormData(form))), [43, 18, 270], { happy: true })
      form.addEventListener('change', show)
      requestAnimationFrame(show)
    },
    onSubmit: fd => { save({ ...p.profile, look: Object.fromEntries(fd) }); toast('Look saved') },
  })
}

let onMat = null // what the figures were last told to show
export function mount(app) {
  const canvas = $('.stage canvas', app), g = UI.sim
  $$('[data-face]', app).forEach(c => {
    const ctx = c.getContext('2d'), p = foeOf(c.dataset.face), shadow = '#6E6575'
    const look = isOpen(p.id, beaten()) ? lookOf(p) : { bulk: p.look.bulk, bun: p.look.bun, ...Object.fromEntries(['gi', 'trim', 'skin', 'belt', 'hair'].map(k => [k, shadow])) }
    ctx.setTransform(2.7, 0, 0, 2.7, -429, -86)
    fighter(ctx, look, { mood: { happy: true } }) // someone you haven't met yet is only an outline
  })
  if (!canvas) return
  stage.mount(canvas, [myLook(), lookOf(g?.foe || foeOf(setupNow().partner))], ARENAS[wearing()], glow())
  const [pos, role] = (!g && upNext().start || 'Standing|Neutral').split('|'), show = g || `lobby ${pos} ${role}`
  if (onMat !== show) {
    onMat = show
    stage.closeUp(!!g?.threat)
    stage.pose(g?.over ? stage.restScene(g.over.result) : g?.threat ? stage.finishScene(techById(g.threat.id).name, g, false) : g || { pos, role }, 0)
  }
}

const put = (name, text) => { const el = $(`[data-${name}]`); if (el) el.textContent = text }
const score = b => ['me', 'them'].forEach(k => {
  const el = $(`[data-hud="${k}"]`)
  if (el && el.textContent !== String(b[k])) { el.textContent = b[k]; el.classList.add('up') }
  const adv = $(`[data-hud="${k === 'me' ? 'advMe' : 'advThem'}"]`)
  if (adv) adv.textContent = advs(b[k === 'me' ? 'advMe' : 'advThem'])
})
const GOLD = ['#FFD84D', '#FFFFFF', '#FF9CA6', '#7DE0C3']

// Plays out one turn on the mat, a beat at a time: what you tried, what came of it, what they did about it.
async function act(g, beats) {
  for (const b of beats) {
    if (UI.sim !== g || !$('.stage')) return
    put('caption', b.text)
    if (!['finish', 'tapped', 'escape', 'hold', 'adv', 'slip'].includes(b.kind)) await stage.push(b.mine)
    const settle = ms => { put('where', where(b)); return stage.pose(b, ms) }
    if (b.kind === 'land') {
      stage.closeUp(false)
      await settle(620)
      stage.hit(b.pts ? 1 : 0.5)
      stage.say(b.pts ? `+${b.pts}` : b.mine ? 'Yes!' : 'Careful', b.mine, { size: b.pts ? 40 : 24, color: b.mine ? '#FFD84D' : '#FF9CA6' })
      if (b.pts && b.mine) { stage.burst(GOLD); stage.cheer() }
    } else if (b.kind === 'slip') { stage.closeUp(false); await settle(480); stage.say('Scramble!', b.mine, { color: '#FFFFFF' }) }
    else if (b.kind === 'adv') stage.say('So close', true, { color: '#FFD84D' })
    else if (b.kind === 'block') { stage.hit(0.7); stage.say('Blocked', false); stage.closeUp(false); await settle(300) }
    else if (b.kind === 'control') stage.say(b.mine ? 'Tight' : 'Pressure', b.mine)
    else if (b.kind === 'react') stage.say('They react!', false, { color: '#FFFFFF' })
    else if (b.kind === 'decoy') stage.say('Not your move', true, { color: '#FF9CA6', size: 22 })
    else if (b.kind === 'escape') { stage.closeUp(false); stage.push(true, 16); await settle(420); stage.say('Escaped!', true, { color: '#7DE0C3' }); stage.cheer(0.6) }
    else if (b.kind === 'threat') { stage.closeUp(true); await stage.pose(stage.finishScene(b.move, b, false), 480); stage.hit(1); stage.say('Danger!', false, { size: 30 }) }
    else if (b.kind === 'finish' || b.kind === 'tapped') {
      stage.closeUp(true)
      await stage.pose(stage.finishScene(b.move, b, b.kind === 'finish'), 420)
      for (const word of ['Tap', 'Tap tap']) { stage.hit(0.8); stage.say(word, b.kind !== 'finish', { size: 32, ms: 520, color: '#FFFFFF' }); await stage.wait(360) }
      if (b.kind === 'finish') { stage.burst(GOLD, 60); stage.cheer(2) }
      await stage.wait(500)
    }
    score(b)
    await stage.wait(b === beats.at(-1) ? 260 : 620)
  }
}

// Asks for the taps a finish or a defense needs. 'hit' only when every one of them lands.
async function takeTaps(g, tap, t) {
  const { sweep } = g.foe, box = $('[data-moves]')
  put('ask', '')
  if (tap.kind === 'finish') { stage.closeUp(true); put('caption', `You go for the ${t.name.toLowerCase()}.`); await stage.push(true); await stage.pose(stage.finishScene(t.name, g, true), 420) }
  for (const [i, zone] of tap.zones.entries()) {
    const last = i === tap.zones.length - 1
    const result = await tapInTime(box, { zone, sweep: sweep * tap.pace * 0.94 ** i, button: tap.kind === 'defend' ? 'Escape!' : last ? 'Finish!' : 'Squeeze!',
      label: tap.kind === 'defend' ? 'Tap in the green to get out' : `${i + 1} of ${tap.zones.length}. ${['Almost no control, so it’s tiny', 'Not much control', 'Some control', 'Good control', 'Full control'][tap.control]}` })
    if (result === 'luck') return null
    if (result !== 'hit') return result && (result === 'close' && last ? 'close' : 'miss')
    stage.hit(0.8)
    if (!last) { stage.say(i ? 'Tighter!' : 'Got it!', true, { ms: 600 }); await stage.wait(420) }
  }
  return 'hit'
}

// ---------- After the roll ----------

function results(g) {
  const p = g.foe, won = g.over.result === 'win', next = nextUp(beaten()), first = won && g.firstWin
  const failed = uniq(g.log.filter(e => !e.worked).map(e => e.id)).map(techById).filter(Boolean)
  const worked = uniq(g.log.filter(e => e.worked).map(e => e.id)).map(techById).filter(Boolean)
  const line = p.says && (won ? p.says.lose : g.over.result === 'loss' ? p.says.win : '')
  return `${mat({ win: 'You won', loss: 'You lost', draw: 'A draw' }[g.over.result], board(g) + (line ? `<p class="stage-says ${won ? '' : 'left'}">${esc(line)}</p>` : ''))}
    <div class="vs"><div><h2 class="verdict ${won ? 'up' : g.over.result === 'loss' ? 'down' : 'flat'}">${{ win: 'You win', loss: `${esc(named(p) ? p.name : 'They')} ${named(p) ? 'wins' : 'win'}`, draw: 'Draw' }[g.over.result]}</h2>
      <p>${esc(g.over.how.replace(/\.$/, ''))}.${first ? next ? ` <strong>${esc(next.name)} is up next.</strong>` : ' <strong>That’s the whole ladder, and the Cleared the Bracket achievement.</strong>' : ''}</p></div></div>
    <div class="row-actions sim-again">${first && next ? `<button class="btn go" data-act="sim-next">Roll with ${esc(next.name)}</button><button class="btn ghost" data-act="sim-go">Rematch</button>` : '<button class="btn go" data-act="sim-go">Rematch</button>'}
      <button class="btn ghost" data-act="sim-quit">Pick a partner</button></div>
    ${p.real ? `<div class="line-card"><p class="small">That was the game’s ${esc(p.name)}, so it stays out of your real record. ${esc(knownOf(p))}</p><button class="link" data-act="new-roll" data-partner="${esc(p.name)}">Log a real roll with ${esc(p.name)}</button></div>` : ''}
    ${sequence(g)}
    ${chains(g)}
    ${worked.length ? `<h3>What worked</h3><div class="tags">${worked.map(t => `<span class="tag good">${esc(t.name)}</span>`).join('')}</div>` : ''}
    ${failed.length ? `<h3>Worth studying</h3><ul class="list">${failed.slice(0, 4).map(t => `<li><p>${esc(t.name)} <span class="small muted">${esc(t.position)} · ${esc(t.type)}</span></p>
      <div class="row-actions"><a class="btn sm ghost" href="${esc(t.link || videoSearch(t.name))}" target="_blank" rel="noopener noreferrer">Find videos</a><button class="btn sm ghost" data-act="edit-tech" data-id="${esc(t.id)}">My notes</button></div></li>`).join('')}</ul>` : ''}
    <h3>How it went</h3><ol class="sim-log">${[...g.log].reverse().map(e => `<li class="${e.worked ? 'worked' : ''}"><span class="small muted">Turn ${e.turn}</span> ${esc(e.text)}</li>`).join('')}</ol>`
}

// The sequence again, step by step, with the steps you found ticked and the reason for each.
function sequence(g) {
  const l = g.line
  if (!l) return ''
  const total = l.steps.filter(x => x.who === 'me').length, off = flags().some(f => f.id === l.id)
  return `<h3>${esc(l.name)}: ${g.line.hit.length} of ${total} steps</h3>
    <ol class="line-steps">${l.steps.map((x, i) => x.who === 'them' ? `<li class="them">${esc(x.label)}</li>`
      : `<li class="me ${l.hit.includes(i) ? 'hit' : ''}"><strong>${esc(techById(x.id).name)}</strong>${l.hit.includes(i) ? ' <span class="tag good">Found it</span>' : ''}
        ${x.why ? `<p>${esc(x.why)}</p>` : ''}${l.mine || off ? '' : `<button class="link small" data-act="sim-flag" data-i="${i}">Looks wrong</button>`}</li>`).join('')}</ol>
    ${off ? '<p class="small muted">Taken out. It won’t come up again unless you put it back under Change the setup.</p>'
      : l.mine ? '' : `<div class="row-actions">${UI.simSaved?.line ? `<button class="btn sm ghost" data-act="open-seq" data-id="${esc(UI.simSaved.line)}">Open in Sequences</button>` : '<button class="btn sm ghost" data-act="sim-keep">Save to my sequences</button>'}</div>`}`
}

// The chains that worked, offered as sequences to drill before your next session.
const stepName = s => s.who === 'me' ? techById(s.techId).name : `“${cap(s.label)}”`
export const homeFor = c => S.seq.find(s => s.position === c.from.pos && s.role === c.from.role && s.nodes.some(n => !n.parentId && n.techId === c.steps[0].techId))

function chains(g) {
  if (!g.chains?.length) return ''
  const saved = UI.simSaved ||= {}
  return `<h3 style="margin-top:14px">Chains worth saving</h3><p class="small muted">These moves worked back to back. Save them as a sequence and drill them before your next session.</p>
    <ul class="list">${g.chains.map((c, i) => {
      const home = homeFor(c)
      return `<li><p><strong>${posRole(c.from.pos, c.from.role)}:</strong> ${esc(c.steps.map(stepName).join(' → '))}${c.finish ? ' → tap' : ''}
        <span class="small muted">${c.finish ? 'Ends in a submission' : `+${c.pts}`}</span></p>
        <div class="row-actions">${saved[i] ? `<button class="btn sm ghost" data-act="open-seq" data-id="${esc(saved[i])}">Open in Sequences</button>`
          : home ? `<button class="btn sm" data-act="sim-save-chain" data-i="${i}" data-into="${esc(home.id)}">Add to ${esc(home.name)}</button>`
          : `<button class="btn sm" data-act="sim-save-chain" data-i="${i}">Save as sequence</button>`}</div></li>`
    }).join('')}</ul>`
}

// Saves a chain as a new sequence, or as a branch of one that already starts with its first move.
// The roll log's chain builder saves its chains through here too.
export function saveChain(c, intoId, note = `From live roll on ${today()}`, name = '') {
  const nodes = c.steps.map(s => ({ id: newId('n'), parentId: null, who: s.who, label: s.who === 'me' ? techById(s.techId).name : cap(s.label), techId: s.techId || '', note: s.note || '' }))
  const home = S.seq.find(s => s.id === intoId)
  let parentId = null, i = 0
  if (home) for (; i < nodes.length; i++) {
    const same = home.nodes.find(n => n.parentId === parentId && n.who === nodes[i].who && (nodes[i].techId ? n.techId === nodes[i].techId : n.label.toLowerCase() === nodes[i].label.toLowerCase()))
    if (!same) break
    parentId = same.id
  }
  const fresh = nodes.slice(i)
  fresh.forEach((n, k) => { n.parentId = k ? fresh[k - 1].id : parentId })
  if (fresh[0]) fresh[0].note ||= note
  if (home) {
    if (fresh.length) save({ ...home, nodes: [...home.nodes, ...fresh] })
    toast(fresh.length ? `Added to ${home.name}. Find it in Learn → My game.` : `${home.name} already has this chain.`)
    return home.id
  }
  const moves = c.steps.filter(s => s.who === 'me').map(s => techById(s.techId).name.toLowerCase())
  const rec = { id: newId('seq'), kind: 'seq', name: name || `${c.from.pos}: ${moves[0]} to ${moves[moves.length - 1]}`, position: c.from.pos, role: c.from.role, notes: note, nodes }
  save(rec)
  toast('Saved. Find it in Learn → My game.')
  return rec.id
}

// Writes the result down, and opens the next partner the first time you beat one.
function record(g) {
  const { result, how } = g.over, first = result === 'win' && LADDER.some(p => p.id === g.partner) && !beaten().includes(g.partner)
  g.firstWin = first
  return saveSettings({ ...(first ? { simBeaten: [...beaten(), g.partner] } : {}),
    simLog: [...(S.settings.simLog || []), { date: today(), result, how, me: g.me, them: g.them, who: g.partner }].slice(-500) })
}

const begin = () => {
  const c = setupNow()
  const { line, start } = upNext()
  UI.sim = newRoll(start, foeOf(c.partner), { personal: !!c.personal, rehearse: !!c.rehearse, line })
  UI.simSaved = {}
  UI.simLine = null
  if (line) saveSettings({ simSeen: [...(S.settings.simSeen || []).filter(id => id !== line.id), line.id].slice(-200) })
  scrollTo(0, 0)
}

const realLast = () => { const r = lastRoll()?.roll; return r && sparringWith(sparringId(r))?.id }
let busy = false
export const actions = {
  'sim-save-chain': el => { (UI.simSaved ||= {})[el.dataset.i] = saveChain(UI.sim.chains[+el.dataset.i], el.dataset.into) },
  'sim-another': () => { // skipped counts as seen, so it doesn't come straight back
    const { line } = UI.simLine
    saveSettings({ simSeen: [...(S.settings.simSeen || []).filter(id => id !== line.id), line.id].slice(-200) })
    UI.simLine = null
  },
  'sim-hint': () => { UI.simHint = UI.sim.turn },
  'sim-flag': el => {
    const l = UI.sim.line, step = techById(l.steps[+el.dataset.i].id).name
    saveSettings({ simFlags: [...flags().filter(f => f.id !== l.id), { id: l.id, step, date: today() }] })
    toast('Taken out. Ask your coach how they’d do it.')
  },
  'sim-unflag': el => { saveSettings({ simFlags: flags().filter(f => f.id !== el.dataset.id) }) },
  'sim-keep': () => {
    const l = UI.sim.line
    UI.simSaved.line = saveChain({ from: l.steps.find(x => x.at).at, steps: l.steps.map(x => x.who === 'me' ? { who: 'me', techId: x.id, note: x.why } : { who: 'them', label: x.label }) }, null, 'From live roll', l.name)
  },
  'sim-more': () => { UI.simMore = !UI.simMore },
  'sim-start': el => { UI.simSetup.start = el.dataset.k; if (el.dataset.k === 'last') UI.simSetup.partner = realLast() || lastRoll()?.partner || UI.simSetup.partner },
  'sim-toggle': el => { UI.simSetup[el.dataset.k] = !UI.simSetup[el.dataset.k] },
  'sim-timing': () => { saveSettings({ simTap: !timed() }) },
  'sim-partner': el => choose(el.dataset.k),
  'sim-look': () => { lookSheet(foeOf(setupNow().partner)); return false },
  'sim-go': begin,
  'sim-next': () => { choose(nextUp(beaten()).id); begin() },
  'sim-quit': () => { UI.simHint = 0; const p = nextUp(beaten()); if (UI.sim?.over && UI.sim.firstWin && p) choose(p.id); UI.sim = null; busy = false },
  // One turn: your taps if the move asks for them, then the rules, then the figures act it out.
  'sim-move': async el => {
    const g = UI.sim, i = +el.dataset.i
    if (busy || !g || g.over) return false
    busy = true
    $('[data-moves]').classList.add('wait')
    el.classList.add('picked')
    try {
      const tap = timed() ? tapFor(g, i) : null, timing = tap ? await takeTaps(g, tap, techById(g.options[i].id)) : null
      if (UI.sim !== g || UI.view !== 'sim' || timing === undefined) { onMat = null; return UI.view === 'sim' ? undefined : false }
      play(g, i, timing)
      await act(g, g.log[0].beats)
      if (g.over) { onMat = null; record(g).catch(() => {}) }
      else if (!g.threat) stage.closeUp(false)
      if (UI.view !== 'sim') return false
    } finally { if (UI.sim === g) busy = false }
  },
}
