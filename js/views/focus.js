// Learn → Focus: the position you're staying with, what to do there today, and ways to practice it.
import { S, save } from '../store.js'
import { UI } from '../ui.js'
import { $, esc, fmtDate, pct, plural, toast, today } from '../util.js'
import { field, openSheet, radioChips, selectEl } from '../sheet.js'
import { WEEKS, focusBlock, focusChoices, focusName, focusProgress, isHere, weekLine } from '../focus.js'
import { PHASES } from '../gameplan.js'
import { GAME_MAPS } from '../maps.js'
import { OBJECTIVES } from '../objectives.js'
import { thisWeek } from '../scenarios.js'
import { tile } from './hub.js'
import { posMap } from './posmap.js'
import { nextPlan, todaysFocus } from '../loop.js'
import { coachTip } from './classnotes.js'

export function view() {
  const b = focusBlock()
  if (!b) return `<div class="page-head"><div><h1>Focus</h1><p class="lede">Pick one position and stay with it for a few weeks. Your drills, what you study and the question after class all follow it.</p></div></div>
    ${ideas()}
    ${choices('Good places to start')}
    ${practice('Or just practice')}`
  return `<div class="page-head"><div><p class="w-lbl">${weekLine(b)}</p><h1>${esc(b.name)}</h1></div>
      <div class="head-actions"><button class="btn sm ghost" data-act="focus-edit" data-k="${esc(b.k)}">Change</button></div></div>
    ${b.over ? finished(b) : `<div class="focus-weeks" aria-hidden="true">${Array.from({ length: b.weeks }, (_, i) => `<i class="${i < b.week ? 'on' : ''}"></i>`).join('')}</div>`}
    ${ideas()}
    ${posMap(b.k)}
    ${practice('Practice it')}
    ${b.over ? '' : progress(b)}`
}

// What to bring to your next class. Home shows the first; plan another and it takes its place.
function ideas() {
  const plan = nextPlan(), list = todaysFocus()
  if (!plan && !list.length) return ''
  return `<section class="focus"><h2>For your next class</h2>
    ${plan ? `<div class="callout"><p class="small muted">Planned</p><p><strong>${esc(plan.text)}</strong></p><div class="row-actions"><button class="btn sm ghost" data-act="clear-plan">Clear</button></div></div>` : ''}
    <ul class="list">${list.map((f, i) => f.text === plan?.text ? '' : `<li class="focus-item"><span><b>${esc(f.text)}</b><span class="small muted">${esc(f.why)}</span></span>
      <span class="row-actions">${f.seqId ? `<button class="btn sm ghost" data-act="open-seq" data-id="${esc(f.seqId)}">Open</button>` : ''}${f.game ? `<button class="btn sm ghost" data-act="new-round" data-game="${esc(f.game.game)}" data-side="${esc(f.game.side)}" data-position="${esc(f.game.position)}">Log it</button>` : ''}<button class="btn sm" data-act="plan-focus" data-i="${i}">Plan it</button></span>${coachTip(f)}</li>`).join('')}</ul></section>`
}

const practice = title => `<h2 class="section-title">${title}</h2>
    <div class="dojo-tiles">
      ${tile('', 'Study', thisWeek().left.length, 'to think through', { view: 'study' })}
      <button class="dojo-tile" data-act="focus-roll"><span class="w-lbl">Live roll</span><span class="dojo-big">›</span><span class="dojo-small">practice here</span></button>
      <button class="dojo-tile" data-act="focus-quiz"><span class="w-lbl">Quiz</span><span class="dojo-big">?</span><span class="dojo-small">test yourself</span></button>
    </div>`

function progress(b) {
  const p = focusProgress(b)
  return `<section class="panel"><h2>Since ${fmtDate(b.from)}</h2><div class="figures tight">
    <div class="figure"><div class="big">${p.solid}<small>/${b.goals.length}</small></div><div class="lbl">objectives you can do against a resisting partner</div></div>
    <div class="figure"><div class="big">${p.classes}</div><div class="lbl">${p.classes === 1 ? 'class' : 'classes'}</div></div>
    ${p.rolls ? `<div class="figure"><div class="big">${pct(p.now)}</div><div class="lbl">of ${plural(p.rolls, 'roll')} from here went your way${p.was == null ? '' : `, ${pct(p.was)} before`}</div></div>` : ''}
    ${p.tries ? `<div class="figure"><div class="big">${p.wins}<small>/${p.tries}</small></div><div class="lbl">goes you scored in rounds</div></div>` : ''}
  </div></section>`
}

const finished = b => `<div class="callout"><p><strong>That’s ${plural(b.weeks, 'week')} on ${esc(b.name.toLowerCase())}.</strong> Stay another week, or pick what’s next.</p>
    <div class="row-actions"><button class="btn sm" data-act="focus-extend">One more week</button></div></div>${progress(b)}${choices('What’s next')}`

function choices(title) {
  const past = (S.settings.focusLog || []).slice(-4).reverse()
  return `<h2 class="section-title">${title}</h2><div class="stack focus-choices">
    ${focusChoices().map(c => `<button class="dojo-row" data-act="focus-edit" data-k="${esc(c.k)}"><span><b>${esc(focusName(c.k))}</b><span class="small muted">${esc(c.why)}</span></span><span aria-hidden="true">›</span></button>`).join('')}
    <button class="btn ghost" data-act="focus-edit">Choose another position</button></div>
    ${past.length ? `<p class="small muted">Before this: ${past.map(p => `${esc(focusName(p.k))} (${fmtDate(p.from)} to ${fmtDate(p.to)})`).join(', ')}</p>` : ''}`
}

const positions = PHASES.filter(p => p.id !== 'subs').flatMap(p => p.keys).filter(k => OBJECTIVES[k])

function focusForm(k) {
  const now = S.settings.focus
  openSheet('Your focus', `
    ${field('Position', selectEl('k', positions.map(value => ({ value, label: focusName(value) })), k || now?.k || focusChoices()[0]?.k))}
    <fieldset><legend>How many weeks?</legend>${radioChips('weeks', WEEKS, now && k === now.k && WEEKS.includes(String(now.weeks)) ? String(now.weeks) : '3')}</fieldset>
    <p class="hint">You can change it any time. What you’ve logged and rated stays.</p>
    ${now ? '<div><button type="button" class="link small" data-act="focus-clear">Go without a focus for now</button></div>' : ''}`, {
    submitLabel: 'Start',
    onSubmit: fd => {
      const pick = fd.get('k'), weeks = +fd.get('weeks') || 3, same = pick === now?.k && !focusBlock()?.over
      save({ ...S.settings, focus: { k: pick, from: same ? now.from : today(), weeks }, ...(same ? {} : ended(now)) })
      toast(same ? 'Focus updated' : `${focusName(pick)} for ${plural(weeks, 'week')}`)
      UI.view = 'focus'
      scrollTo(0, 0)
    },
  })
}

// Moving on: the old focus goes in the log, and picks made for it are cleared so Home has one focus, not two.
const ended = f => ({ weekFocus: null, gameFocus: null, ...(f ? { focusLog: [...(S.settings.focusLog || []), { k: f.k, from: f.from, to: today() }] } : {}) })

export const actions = {
  'focus-edit': el => { focusForm(el.dataset.k); return false },
  'focus-extend': () => { save({ ...S.settings, focus: { ...S.settings.focus, weeks: Math.round(focusBlock().days / 7) + 1 } }); toast('One more week') },
  'focus-clear': () => { $('#sheet [data-close]').click(); save({ ...S.settings, focus: null, ...ended(S.settings.focus) }) },
  // Live roll starts from your focus, unless you're in the middle of one.
  'focus-roll': () => { const k = S.settings.focus?.k; if (k && !UI.sim) UI.simSetup = { start: k, partner: 'even' }; UI.view = 'sim'; scrollTo(0, 0) },
  // Quiz on your own sequence from here, else a ready-made map from here, else everything.
  'focus-quiz': () => {
    const k = S.settings.focus?.k, seq = k && S.seq.find(isHere(k)), map = k && GAME_MAPS.find(isHere(k))
    UI.quiz = { phase: 'setup', topic: seq ? 'seq:' + seq.id : map ? 'map:' + map.id : 'all', length: 10 }
    UI.view = 'sequences'
    scrollTo(0, 0)
  },
}
