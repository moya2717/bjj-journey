// Samurai Mode on screen: the way in, the card that leads Home, and the plan in Compete. The rules are in js/samurai.js.
import { S, save } from '../store.js'
import { UI } from '../ui.js'
import { $, cap, esc, fmtDateLong, plural, toast } from '../util.js'
import { currentRank } from '../model.js'
import { nextPlan, todaysFocus } from '../loop.js'
import { suggestion } from '../today.js'
import { MATCH_MINUTES, PHASES, aGame, runUp, samurai, startOf } from '../samurai.js'
import { hurtLine } from './today.js'

// The mask, half of it, cut like a stencil. The other half is the same paths mirrored.
const HALF = 'M108 61C134 60 158 42 164 6C178 44 158 80 110 80ZM102 20C108 20 114 21 119 24L117 52C112 55 107 57 102 57.5ZM124 26C134 31 141 38 146 47C138 51 130 52 122 50ZM100 86C124 86 146 91 166 105L158 114C140 101 122 97 100 97ZM156 76L196 96L190 112L160 97ZM165 108L191 118L183 135L161 124ZM162 131L183 141L172 158L156 146ZM112 110L146 104L140 116L120 119ZM100 105L106 108L110 126L100 134ZM116 126L148 114L150 134L139 150C133 143 125 138 114 136ZM103 139C118 139 130 146 138 160C126 153 114 151 103 151ZM103 156L110 156L109 164L103 164ZM114 157L121 159L117 167L113 165ZM103 169L122 171L112 187L103 194Z'
export const mask = () => `<svg class="mask" viewBox="0 0 200 200" aria-hidden="true"><path d="${HALF}"/><path d="${HALF}" transform="matrix(-1 0 0 1 200 0)"/></svg>`

const countdown = c => c.days ? `<b>${c.days}</b><span>${c.days === 1 ? 'day' : 'days'} to<br>${esc(c.t.name)}</span>` : `<b>Go</b><span>Today is<br>${esc(c.t.name)}</span>`

// Six weeks as six marks, under the names of the stretches they belong to.
function track(c) {
  let week = 0
  return `<div class="sam-track" role="img" aria-label="Week ${c.week} of 6: ${c.phase.name}">${PHASES.map(p => `<span class="${p === c.phase ? 'on' : ''}" style="flex:${p.weeks}"><span>${Array.from({ length: p.weeks }, () => `<i class="${++week <= c.week ? 'on' : ''}"></i>`).join('')}</span>${p.name}</span>`).join('')}</div>`
}

// Leads Home during the mode, in place of the usual card about your next class.
export function samuraiCard() {
  const c = samurai(), s = suggestion(), plan = nextPlan(), idea = plan ? { text: plan.text, why: 'You planned this one' } : todaysFocus()[0]
  const openers = aGame(c.t).filter(g => g.seq)
  return `<section class="today samurai ${s.kind}" aria-labelledby="sam-h">
    <div class="sam-head">${mask()}<div><h2 class="w-lbl" id="sam-h">Samurai Mode</h2><p class="sam-days">${countdown(c)}</p></div></div>
    ${track(c)}
    ${c.days ? `<p class="small"><b>${c.phase.name}.</b> ${c.phase.line}</p>
      ${idea ? `<div class="sam-bring"><p class="w-lbl">Bring to your next class</p><h3>${esc(idea.text)}</h3><p class="small muted">${esc(idea.why)}</p></div>` : ''}
      <p class="today-try ${s.kind}"><b>${esc(s.title)}.</b> ${esc(s.why)}</p>`
      : `<p><b>The training is done.</b> Trust your A-game.</p>${openers.length ? `<ul class="sam-openers">${openers.map(g => `<li><span class="w-lbl">${g.label}</span> ${esc(g.seq.name)}</li>`).join('')}</ul>` : ''}`}
    ${hurtLine()}
    <div class="row-actions"><button class="btn" data-act="sam-roll">${c.days ? 'Roll a match' : 'One roll to warm up'}</button><button class="btn ghost" data-act="tab" data-view="compete">Your plan</button></div>
  </section>`
}

// In Compete, under the countdown: when the mode starts, or where you are in it and what this stretch is for.
export function campPanel(t) {
  const c = runUp()
  if (c?.t.id !== t.id) return `<p class="small muted sam-later">Samurai Mode starts ${fmtDateLong(startOf(t))}, six weeks out.</p>`
  if (c.off) return `<div class="callout sam-later"><p>You’re inside six weeks, with Samurai Mode off for this one.</p><div class="row-actions"><button class="btn sm" data-act="sam-in">Enter Samurai Mode</button></div></div>`
  return `<div class="sam-plan">${track(c)}
    ${c.days ? `<h3>${c.phase.name}: ${esc(cap(c.phase.line))}</h3><ul class="small fix-list">${c.phase.todo.map(x => `<li>${x}</li>`).join('')}${c.phase.id === 'test' ? `<li>Your match is usually ${plural(MATCH_MINUTES[currentRank().belt], 'minute')}. Check your event.</li>` : ''}</ul>
    <p class="small muted">General competition habits, not checked by a coach. If yours says otherwise, go with your coach.</p>` : ''}
    <button class="link small" data-act="sam-out">Leave Samurai Mode for this one</button></div>`
}

// The way in, shown once for each competition. Closing it any other way counts as going in.
export function greet() {
  const c = samurai()
  if (!c || c.asked || $('#sheet').open || $('#way-in')) return
  const d = document.body.appendChild(document.createElement('dialog'))
  d.id = 'way-in'
  d.setAttribute('aria-labelledby', 'way-h')
  d.innerHTML = `<div class="way">${mask()}<h1 id="way-h">Samurai Mode</h1><p class="sam-days">${countdown(c)}</p>
    <p>From now until then, your A-game comes first.</p>
    <button class="btn" data-in>Go in</button><button class="link" data-out>Not for this one</button></div>`
  let off = false
  d.querySelector('[data-in]').onclick = () => d.close()
  d.querySelector('[data-out]').onclick = () => { off = true; d.close() }
  d.addEventListener('close', () => { d.remove(); say({ off }) })
  d.showModal()
}

const say = patch => { const c = runUp(); return c && save({ ...S.settings, samurai: { id: c.t.id, ...patch } }) }

export const actions = {
  'sam-in': () => { say({}); toast('Samurai Mode is on') },
  'sam-out': () => { say({ off: true }); toast('Off for this one. Your own theme is back.') },
  'sam-roll': () => { if (!UI.sim) UI.simSetup = null; UI.view = 'sim'; scrollTo(0, 0) },
}
