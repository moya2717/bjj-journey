// Learn → Focus: the one thing you're working on, the position you're staying with, and ways to practice it.
import { S, saveSettings } from '../store.js'
import { UI } from '../ui.js'
import { $, esc, fmtDate, pct, plural, toast, today } from '../util.js'
import { field, openSheet, radioChips, selectEl } from '../sheet.js'
import { seqById } from '../model.js'
import { WEEKS, focusBlock, focusChoices, focusName, focusProgress, isHere, weekLine } from '../focus.js'
import { PHASES } from '../gameplan.js'
import { GAME_MAPS } from '../maps.js'
import { OBJECTIVES } from '../objectives.js'
import { thisWeek } from '../scenarios.js'
import { figure, tile } from './hub.js'
import { posMap } from './posmap.js'
import { bring, ideas, letGo, noteShown, workOn } from '../bring.js'
import { coachTip } from './classnotes.js'

export function view() {
  const b = focusBlock()
  if (!b) return `<div class="page-head"><div><h1>Focus</h1><p class="lede">Pick one position and stay with it for a few weeks. What you work on, your drills, what you study and the question after class all follow it.</p></div></div>
    ${one()}
    ${choices('Good places to start')}
    ${practice('Or just practice')}`
  return `<div class="page-head"><div><p class="w-lbl">${weekLine(b)}</p><h1>${esc(b.name)}</h1></div>
      <div class="head-actions"><button class="btn sm ghost" data-act="focus-edit" data-k="${esc(b.k)}">Change</button></div></div>
    ${b.over ? finished(b) : `<div class="focus-weeks" aria-hidden="true">${Array.from({ length: b.weeks }, (_, i) => `<i class="${i < b.week ? 'on' : ''}"></i>`).join('')}</div>`}
    ${one()}
    ${posMap(b.k)}
    ${practice('Practice it')}
    ${b.over ? '' : progress(b)}`
}

// Picking something here counts as seeing it on Home.
export const mount = () => noteShown()

// The one thing, as on Home, and what else could take its place with a tap.
function one() {
  const now = bring(), others = ideas().slice(1, 4)
  if (!now) return ''
  return `<section class="focus"><h2>What you’re working on</h2>
    <div class="callout"><p><strong>${esc(now.text)}</strong></p><p class="small muted">${esc(now.why)}</p>${coachTip(now)}
      <div class="row-actions">${now.seqId ? `<button class="btn sm ghost" data-act="open-seq" data-id="${esc(now.seqId)}">Open</button>` : ''}${logGame(now)}${now.picked ? `<button class="btn sm ghost" data-act="let-go" data-text="${esc(now.text)}">Let it go</button>` : ''}</div></div>
    ${others.length ? `<h3>Or work on this instead</h3><ul class="list">${others.map(f => `<li class="focus-item"><span><b>${esc(f.text)}</b><span class="small muted">${esc(f.picked ? 'You picked this too, so it’s waiting' : f.why)}</span></span>
      <span class="row-actions">${logGame(f)}<button class="btn sm" data-act="work-on" data-text="${esc(f.text)}">Work on this</button></span></li>`).join('')}</ul>` : ''}</section>`
}
const logGame = f => f.game ? `<button class="btn sm ghost" data-act="new-round" data-game="${esc(f.game.game)}" data-side="${esc(f.game.side)}" data-position="${esc(f.game.position)}">Log it</button>` : ''

const practice = title => `<h2 class="section-title">${title}</h2>
    <div class="dojo-tiles">
      ${tile('', 'Study', thisWeek().left.length, 'to think through', { view: 'study' })}
      <button class="dojo-tile" data-act="focus-roll"><span class="w-lbl">Live roll</span><span class="dojo-big">›</span><span class="dojo-small">practice here</span></button>
      <button class="dojo-tile" data-act="focus-quiz"><span class="w-lbl">Quiz</span><span class="dojo-big">?</span><span class="dojo-small">test yourself</span></button>
    </div>`

function progress(b) {
  const p = focusProgress(b)
  return `<section class="panel"><h2>Since ${fmtDate(b.from)}</h2><div class="figures tight">
    ${figure(`${p.solid}<small>/${b.goals.length}</small>`, 'objectives you can do against a resisting partner')}
    ${figure(p.classes, p.classes === 1 ? 'class' : 'classes')}
    ${p.rolls ? figure(pct(p.now), `of ${plural(p.rolls, 'roll')} from here went your way${p.was == null ? '' : `, ${pct(p.was)} before`}`) : ''}
    ${p.tries ? figure(`${p.wins}<small>/${p.tries}</small>`, 'goes you scored in rounds') : ''}
  </div></section>`
}

const finished = b => `<div class="callout"><p><strong>That’s ${plural(b.weeks, 'week')} on ${esc(b.name.toLowerCase())}.</strong> Stay another week, or pick what’s next.</p>
    <div class="row-actions"><button class="btn sm" data-act="focus-extend">One more week</button></div></div>${progress(b)}${choices('What’s next')}`

function choices(title) {
  const past = (S.settings.focusLog || []).slice(-4).reverse()
  return `<h2 class="section-title">${title}</h2><div class="stack focus-choices">
    ${focusChoices().map(c => `<button class="dojo-row" data-act="focus-edit" data-k="${esc(c.k)}"><span><b>${esc(focusName(c.k))}</b><span class="small muted">${esc(c.why)}</span></span><span aria-hidden="true">›</span></button>`).join('')}
    <button class="btn ghost" data-act="focus-edit">Choose another position</button></div>
    ${past.length ? `<p class="small muted">Before this: ${past.map(p => `${esc(p.text || focusName(p.k))} (${fmtDate(p.from)} to ${fmtDate(p.to)})`).join(', ')}</p>` : ''}`
}

// Where what you're working on happens, else your position.
const here = () => OBJECTIVES[bring()?.k] ? bring().k : S.settings.focus?.k

const positions = PHASES.filter(p => p.id !== 'subs').flatMap(p => p.keys).filter(k => OBJECTIVES[k])

function focusForm(k) {
  const now = S.settings.focus
  openSheet('Your focus', `
    ${field('Position', selectEl('k', positions.map(value => ({ value, label: focusName(value) })), k || now?.k || focusChoices()[0]?.k))}
    <fieldset><legend>How many weeks?</legend>${radioChips('weeks', WEEKS, now && k === now.k && WEEKS.includes(String(now.weeks)) ? String(now.weeks) : '3')}</fieldset>
    <p class="hint">You can change it any time. What you’ve logged and rated stays.</p>
    ${now?.k ? '<div><button type="button" class="link small" data-act="focus-clear">Go without a position for now</button></div>' : ''}`, {
    submitLabel: 'Start',
    onSubmit: fd => {
      const pick = fd.get('k'), weeks = +fd.get('weeks') || 3, same = pick === now?.k && !focusBlock()?.over
      saveSettings(same ? { focus: { ...now, weeks } } : moveOn({ k: pick, from: today(), weeks, at: Date.now() }))
      toast(same ? 'Focus updated' : `${focusName(pick)} for ${plural(weeks, 'week')}`)
      UI.view = 'focus'
      scrollTo(0, 0)
    },
  })
}

// Moving on: the old position goes in the log, and so do picks that were its objectives. Anything else you picked waits.
function moveOn(next) {
  const { k, from, picks = [] } = S.settings.focus || {}
  return { focus: { ...next, picks: picks.filter(p => !p.goalId) }, ...(k ? { focusLog: [...(S.settings.focusLog || []), { k, from, to: today() }] } : {}) }
}

export const actions = {
  'work-on': el => { saveSettings(workOn(ideas().find(f => f.text === el.dataset.text) || { text: el.dataset.text, techId: el.dataset.tech, caught: el.dataset.caught, k: el.dataset.k, cause: el.dataset.cause })); toast('It’s what you’re working on now'); UI.coachAt = UI.studyAt = 0; scrollTo(0, 0) },
  'let-go': el => { saveSettings(letGo(el.dataset.text)) },
  'focus-edit': el => { focusForm(el.dataset.k); return false },
  'focus-extend': () => { saveSettings({ focus: { ...S.settings.focus, weeks: Math.round(focusBlock().days / 7) + 1 } }); toast('One more week') },
  'focus-clear': () => { $('#sheet [data-close]').click(); saveSettings(moveOn({})) },
  // Live roll starts from what you're working on, unless you're in the middle of one.
  'focus-roll': () => { const k = here(); if (k && !UI.sim) UI.simSetup = { start: k, partner: 'even' }; UI.view = 'sim'; scrollTo(0, 0) },
  // Quiz on your own sequence from here, else a ready-made map from here, else everything.
  'focus-quiz': () => {
    const k = here(), seq = seqById(bring()?.seqId) || k && S.seq.find(isHere(k)), map = k && GAME_MAPS.find(isHere(k))
    UI.quiz = { phase: 'setup', topic: seq ? 'seq:' + seq.id : map ? 'map:' + map.id : 'all', length: 10 }
    UI.view = 'sequences'
    scrollTo(0, 0)
  },
}
