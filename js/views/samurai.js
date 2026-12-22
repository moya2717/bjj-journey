// The two modes on screen: the way in, the card that leads Home, and Shogun Mode's plan in Compete. The rules are in js/samurai.js.
import { S, save } from '../store.js'
import { UI } from '../ui.js'
import { $, cap, esc, fmtDate, fmtDateLong, isoDate, plural, today, toast, weekStart } from '../util.js'
import { currentRank } from '../model.js'
import { nextPlan, todaysFocus } from '../loop.js'
import { suggestion } from '../today.js'
import { MATCH_MINUTES, PHASES, aGame, nextCompetition, runUp, samurai, startOf } from '../samurai.js'
import { bjjCard, hurtLine } from './today.js'
import { coachTip } from './classnotes.js'

// The masks, half of each, cut like a stencil. The other half is the same paths mirrored. A samurai's helmet,
// and the wide hat of an ashigaru, the foot soldier.
const SAMURAI = 'M108 61C134 60 158 42 164 6C178 44 158 80 110 80ZM102 20C108 20 114 21 119 24L117 52C112 55 107 57 102 57.5ZM124 26C134 31 141 38 146 47C138 51 130 52 122 50ZM100 86C124 86 146 91 166 105L158 114C140 101 122 97 100 97ZM156 76L196 96L190 112L160 97ZM165 108L191 118L183 135L161 124ZM162 131L183 141L172 158L156 146ZM112 110L146 104L140 116L120 119ZM100 105L106 108L110 126L100 134ZM116 126L148 114L150 134L139 150C133 143 125 138 114 136ZM103 139C118 139 130 146 138 160C126 153 114 151 103 151ZM103 156L110 156L109 164L103 164ZM114 157L121 159L117 167L113 165ZM103 169L122 171L112 187L103 194Z'
const ASHIGARU = 'M103 18L119 31L133 84C123 81 113 80 103 80ZM125 36L146 54L168 95C160 91 151 88 141 86ZM152 59L197 104C190 101 183 99 176 97ZM100 87C136 87 168 94 199 111L190 119C163 105 132 97 100 97ZM112 109L146 105L139 117L120 120ZM100 103L106 107L110 127L100 134ZM116 127L145 117L145 137L135 152C130 145 122 141 114 139ZM103 145C113 145 123 148 131 154L126 160C119 155 111 153 103 153ZM103 160L122 162L112 180L103 187ZM151 113L160 117C158 143 145 167 122 188L117 181C136 163 149 139 151 113Z'
const mask = half => `<svg class="mask" viewBox="0 0 200 200" aria-hidden="true"><path d="${half}"/><path d="${half}" transform="matrix(-1 0 0 1 200 0)"/></svg>`

const countdown = c => c.days ? `<b>${c.days}</b><span>${c.days === 1 ? 'day' : 'days'} to<br>${esc(c.t.name)}</span>` : `<b>Go</b><span>Today is<br>${esc(c.t.name)}</span>`

// Six weeks as six marks, under the names of the stretches they belong to.
function track(c) {
  let week = 0
  return `<div class="sam-track" role="img" aria-label="Week ${c.week} of 6: ${c.phase.name}">${PHASES.map(p => `<span class="${p === c.phase ? 'on' : ''}" style="flex:${p.weeks}"><span>${Array.from({ length: p.weeks }, () => `<i class="${++week <= c.week ? 'on' : ''}"></i>`).join('')}</span>${p.name}</span>`).join('')}</div>`
}

// Leads Home during the mode, in place of the usual card about your next class.
export function samuraiCard() {
  const c = samurai(), s = suggestion(), plan = nextPlan(), idea = plan ? { ...plan, why: 'You planned this one' } : todaysFocus()[0]
  const openers = aGame(c.t).filter(g => g.seq)
  return `<section class="today samurai ${s.kind}" aria-labelledby="sam-h">
    <div class="sam-head">${mask(SAMURAI)}<div><h2 class="w-lbl" id="sam-h">Shogun Mode</h2><p class="sam-days">${countdown(c)}</p></div></div>
    ${track(c)}
    ${c.days ? `<p class="small"><b>${c.phase.name}.</b> ${c.phase.line}</p>
      ${idea ? `<div class="sam-bring"><p class="w-lbl">Bring to your next class</p><h3>${esc(idea.text)}</h3><p class="small muted">${esc(idea.why)}</p>${coachTip(idea)}</div>` : ''}
      <p class="today-try ${s.kind}"><b>${esc(s.title)}.</b> ${esc(s.why)}</p>`
      : `<p><b>The training is done.</b> Trust your A-game.</p>${openers.length ? `<ul class="sam-openers">${openers.map(g => `<li><span class="w-lbl">${g.label}</span> ${esc(g.seq.name)}</li>`).join('')}</ul>` : ''}`}
    ${hurtLine()}
    <div class="row-actions"><button class="btn" data-act="sam-roll">${c.days ? 'Roll a match' : 'One roll to warm up'}</button><button class="btn ghost" data-act="tab" data-view="compete">Your plan</button></div>
  </section>`
}

// Leads Home the rest of the year: your classes this week as marks, then the usual card for your next class.
export function ashigaruCard() {
  const target = S.settings.weeklyTarget || 3, monday = isoDate(weekStart(new Date())), n = S.session.filter(x => x.date >= monday && x.date <= today()).length, t = nextCompetition()
  return bjjCard(`<div class="sam-head">${mask(ASHIGARU)}<div><p class="w-lbl">Ashigaru Mode</p><p class="sam-days"><b>${n}</b><span>of ${plural(target, 'class', 'classes')}<br>this week</span></p></div></div>
    <div class="sam-track" aria-hidden="true">${Array.from({ length: Math.max(target, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
    ${t && !runUp() ? `<p class="small muted sam-next">Shogun Mode starts ${fmtDate(startOf(t))}, for ${esc(t.name)}.</p>` : ''}`)
}

// In Compete, under the countdown: when the mode starts, or where you are in it and what this stretch is for.
export function campPanel(t) {
  const c = runUp()
  if (c?.t.id !== t.id) return `<p class="small muted sam-later">Shogun Mode starts ${fmtDateLong(startOf(t))}, six weeks out.</p>`
  if (c.off) return `<div class="callout sam-later"><p>You’re inside six weeks, with Shogun Mode off for this one.</p><div class="row-actions"><button class="btn sm" data-act="sam-in">Enter Shogun Mode</button></div></div>`
  return `<div class="sam-plan">${track(c)}
    ${c.days ? `<h3>${c.phase.name}: ${esc(cap(c.phase.line))}</h3><ul class="small fix-list">${c.phase.todo.map(x => `<li>${x}</li>`).join('')}${c.phase.id === 'test' ? `<li>Your match is usually ${plural(MATCH_MINUTES[currentRank().belt], 'minute')}. Check your event.</li>` : ''}</ul>
    <p class="small muted">General competition habits, not checked by a coach. If yours says otherwise, go with your coach.</p>` : ''}
    <button class="link small" data-act="sam-out">Leave Shogun Mode for this one</button></div>`
}

// The way in, the whole screen, once. Closing it any other way counts as going in.
function wayIn(palette, half, title, lines, no, answer) {
  const d = document.body.appendChild(document.createElement('dialog'))
  let yes = true
  d.id = 'way-in'
  d.dataset.palette = palette
  if (S.settings.finish === 'matte') d.dataset.finish = 'matte'
  d.setAttribute('aria-labelledby', 'way-h')
  d.innerHTML = `<div class="way">${mask(half)}<h1 id="way-h">${title}</h1>${lines}<button class="btn" data-in>Go in</button><button class="link" data-out>${no}</button></div>`
  d.querySelector('[data-in]').onclick = () => d.close()
  d.querySelector('[data-out]').onclick = () => { yes = false; d.close() }
  d.addEventListener('close', () => { d.remove(); answer(yes) })
  d.showModal()
}

// Shogun Mode asks once for each competition. Ashigaru Mode asks once, when there are classes in the log.
export function greet() {
  const c = samurai()
  if ($('#sheet').open || $('#way-in')) return
  if (c && !c.asked) wayIn('grime', SAMURAI, 'Shogun Mode', `<p class="sam-days">${countdown(c)}</p><p>From now until then, your A-game comes first.</p>`, 'Not for this one', yes => say({ off: !yes }))
  else if (!c && S.settings.ashigaru == null && S.session.length) wayIn('ashigaru', ASHIGARU, 'Ashigaru Mode', '<p>For regular training: show up, drill, repeat. Shogun Mode takes over six weeks before you compete.</p>', 'Not now', yes => save({ ...S.settings, ashigaru: yes, ...(yes ? { palette: 'ashigaru' } : {}) }))
}

const say = patch => { const c = runUp(); return c && save({ ...S.settings, samurai: { id: c.t.id, ...patch } }) }

export const actions = {
  'sam-in': () => { say({}); toast('Shogun Mode is on') },
  'sam-out': () => { say({ off: true }); toast('Off for this one. Your own theme is back.') },
  'sam-roll': () => { if (!UI.sim) UI.simSetup = null; UI.view = 'sim'; scrollTo(0, 0) },
}
