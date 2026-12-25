// The modes on screen: the way in, the card that leads Home, the plan in Compete, and the picker for which of the
// four you go into before a competition. The rules are in js/samurai.js.
import { S, saveSettings } from '../store.js'
import { UI } from '../ui.js'
import { $, esc, fmtDate, fmtDateLong, isoDate, plural, today, toast, weekStart } from '../util.js'
import { currentRank } from '../model.js'
import { nextPlan, todaysFocus } from '../loop.js'
import { suggestion } from '../today.js'
import { MATCH_MINUTES, MODES, aGame, modeKey, modeName, nextCompetition, pickMode, runUp, samurai, startOf, stretches, wearing } from '../samurai.js'
import { activeInjuries, soreSpot } from '../body.js'
import { bjjCard, hurtLine } from './today.js'
import { coachTip } from './classnotes.js'
import { mask } from './masks.js'

const countdown = c => c.days ? `<b>${c.days}</b><span>${c.days === 1 ? 'day' : 'days'} to<br>${esc(c.t.name)}</span>` : `<b>Go</b><span>Today is<br>${esc(c.t.name)}</span>`

// Six weeks as six marks, under the names of the stretches they belong to.
function track(c) {
  let week = 0
  return `<div class="sam-track" role="img" aria-label="Week ${c.week} of 6: ${c.phase.name}">${stretches().map(p => `<span class="${p.id === c.phase.id ? 'on' : ''}" style="flex:${p.weeks}"><span>${Array.from({ length: p.weeks }, () => `<i class="${++week <= c.week ? 'on' : ''}"></i>`).join('')}</span>${p.name}</span>`).join('')}</div>`
}

// What this stretch is for, or your injury first while you have one.
const phaseLine = c => { const [hurt] = activeInjuries(); return hurt ? `Your ${soreSpot(hurt)} isn’t marked healed, so leave the hard rounds until it is.` : c.phase.line }

// Leads Home during the mode, in place of the usual card about your next class.
export function samuraiCard() {
  const c = samurai(), s = suggestion(), plan = nextPlan(), idea = plan ? { ...plan, why: 'You planned this one' } : todaysFocus()[0]
  const openers = aGame(c.t).filter(g => g.fit)
  return `<section class="today samurai ${s.kind}" aria-labelledby="sam-h">
    <div class="sam-head">${mask(wearing())}<div><h2 class="w-lbl" id="sam-h">${modeName()}</h2><p class="sam-days">${countdown(c)}</p></div></div>
    ${track(c)}
    ${c.days ? `<p class="small"><b>${c.phase.name}.</b> ${esc(phaseLine(c))}</p>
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
  return bjjCard(`<div class="sam-head">${mask(wearing())}<div><p class="w-lbl">Ashigaru Mode</p><p class="sam-days"><b>${n}</b><span>of ${plural(target, 'class', 'classes')}<br>this week</span></p></div></div>
    <div class="sam-track" aria-hidden="true">${Array.from({ length: Math.max(target, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>
    ${t && !runUp() ? `<p class="small muted sam-next">${modeName()} starts ${fmtDate(startOf(t))}, for ${esc(t.name)}.</p>` : ''}`)
}

// Shogun, Hex, Titan or Regen. Nothing about the six weeks changes but the look and the words.
export const modePicker = () => `<div class="modes" role="radiogroup" aria-label="Mode before a competition">${Object.entries(MODES).map(([key, m]) => `<button type="button" role="radio" aria-checked="${key === modeKey()}" data-act="sam-mode" data-mode="${key}" data-palette="${key}" ${S.settings.finish === 'matte' ? 'data-finish="matte"' : ''}>${mask(key)}<span>${m.name}</span></button>`).join('')}</div>`

// In Compete, under the countdown: when the mode starts, or where you are in it and what this stretch is for.
export function campPanel(t) {
  const c = runUp()
  if (c?.t.id !== t.id) return `<p class="small muted sam-later">${modeName()} starts ${fmtDateLong(startOf(t))}, six weeks out.</p>${t.id === nextCompetition()?.id ? modePicker() : ''}`
  if (c.off) return `<div class="callout sam-later"><p>You’re inside six weeks, with ${modeName()} off for this one.</p><div class="row-actions"><button class="btn sm" data-act="sam-in">Enter ${modeName()}</button></div></div>`
  return `<div class="sam-plan">${track(c)}
    ${c.days ? `<h3>${c.phase.name}: ${esc(phaseLine(c))}</h3>${activeInjuries().length ? '' : `<ul class="small fix-list">${c.phase.todo.map(x => `<li>${x}</li>`).join('')}${c.phase.id === 'test' ? `<li>Your match is usually ${plural(MATCH_MINUTES[currentRank().belt], 'minute')}. Check your event.</li>` : ''}</ul>`}
    <p class="small muted">General competition habits, not checked by a coach. If yours says otherwise, go with your coach.</p>` : ''}
    ${modePicker()}<button class="link small" data-act="sam-out">Leave ${modeName()} for this one</button></div>`
}

// The way in, the whole screen, once. Closing it any other way counts as going in. With `modes` you can pick another
// one there, and the screen changes with it.
function wayIn(palette, title, lines, no, answer, modes = '') {
  const d = document.body.appendChild(document.createElement('dialog'))
  let yes = true
  d.id = 'way-in'
  d.dataset.palette = palette
  if (S.settings.finish === 'matte') d.dataset.finish = 'matte'
  d.setAttribute('aria-labelledby', 'way-h')
  d.innerHTML = `<div class="way">${mask(palette)}<h1 id="way-h">${title}</h1>${lines}${modes}<button class="btn" data-in>Go in</button><button class="link" data-out>${no}</button></div>`
  d.querySelector('[data-in]').onclick = () => d.close()
  d.querySelector('[data-out]').onclick = () => { yes = false; d.close() }
  d.querySelector('.modes')?.addEventListener('click', e => {
    const key = e.target.closest('[data-mode]')?.dataset.mode
    if (!key) return
    d.dataset.palette = key
    $('#way-h').textContent = MODES[key].name
    $('.way > .mask', d).outerHTML = mask(key)
    d.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-checked', b.dataset.mode === key))
  })
  d.addEventListener('close', () => { d.remove(); answer(yes) })
  d.showModal()
}

// The mode for a competition asks once for each competition. Ashigaru Mode asks once, when there are classes in the log.
export function greet() {
  const c = samurai()
  if ($('#sheet').open || $('#way-in')) return
  if (c && !c.asked) wayIn(modeKey(), modeName(), `<p class="sam-days">${countdown(c)}</p><p>From now until then, your A-game comes first.</p>`, 'Not for this one', yes => say({ off: !yes }), modePicker())
  else if (!c && S.settings.ashigaru == null && S.session.length) wayIn('ashigaru', 'Ashigaru Mode', `<p>For regular training: show up, drill, repeat. ${modeName()} takes over six weeks before you compete.</p>`, 'Not now', yes => saveSettings({ ashigaru: yes, ...(yes ? { palette: 'ashigaru' } : {}) }))
}

const say = patch => { const c = runUp(); return c && saveSettings({ samurai: { id: c.t.id, ...patch } }) }

export const actions = {
  'sam-mode': el => saveSettings(pickMode(el.dataset.mode)),
  'sam-in': () => { say({}); toast(`${modeName()} is on`) },
  'sam-out': () => { say({ off: true }); toast('Off for this one. Your own theme is back.') },
  'sam-roll': () => { if (!UI.sim) UI.simSetup = null; UI.view = 'sim'; scrollTo(0, 0) },
}
