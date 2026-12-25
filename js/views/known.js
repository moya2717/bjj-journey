// My game from what you already know: a few taps once, then your go-to from each main spot, in order.
// The questions and where the answers live are in ../known.js; what counts as a go-to is in ../gameplan.js.
import { S, saveSettings } from '../store.js'
import { $, esc, toast, uniq } from '../util.js'
import { techById } from '../model.js'
import { findMove } from '../picker.js'
import { ask, askOneByOne, openSheet } from '../sheet.js'
import { GUARDS } from '../sim.js'
import { at, gamePlan, goTos, likely } from '../gameplan.js'
import { asked, myGuard, pickAt, spotKey } from '../known.js'
import { fold } from './hub.js'

const open = () => goTos().filter(g => !g.rolled)

// Offered once, at the top of My game. After that your go-tos wait there folded, with a way to answer again.
export function knownCard() {
  const left = open().length, all = goTos().length
  if (asked()) return fold('gp-known', `<span class="gp-pos"><b>Your go-tos</b><span class="small muted">${goTos().filter(g => g.move).length} of ${all} main spots</span></span>`,
    `${goToList()}${left ? '<button class="link small gp-again" data-act="known-ask">Change my answers</button>' : ''}`)
  if (!left) return ''
  return `<section class="ask gp-start" aria-labelledby="gp-start-h"><h2 id="gp-start-h">Your go-to moves</h2>
    <p>One tap for the move you trust most from each main spot, and you have a game to start from. Then your rolls show what really works.</p>
    ${left < all ? `<p class="small muted">Your rolls already answer ${all - left} of ${all}.</p>` : ''}
    <div class="ask-answers"><button class="btn" data-act="known-ask">Start</button><button class="btn ghost" data-act="known-later">Not now</button></div></section>`
}

const from = ({ move, rolled }) => !move ? '' : ' · ' + [!rolled && 'you said so', move.landed && `landed ${move.landed}×`].filter(Boolean).join(', ')
const goToList = () => `<ol class="gp-gotos">${goTos().map(g => `<li class="gp-move ${g.move?.landed ? 'proven' : ''}"><span class="gp-dot"></span><span class="gp-name">
  <span class="small muted">${esc(g.id === 'guard' && (g.move || myGuard()) ? at(g.k).pos : g.label)}${from(g)}</span><b>${g.move ? esc(g.move.t.name) : g.none ? 'None yet' : 'Not answered'}</b></span></li>`).join('')}</ol>`

const radio = (name, value, label, on) => `<label class="chip"><input type="radio" name="${esc(name)}" value="${esc(value)}" ${on ? 'checked' : ''}><span>${esc(label)}</span></label>`

// The moves to tap for one spot, with "I don't have one yet" as an answer like any other.
function moves(g, k = spotKey(g), pick = pickAt(g.id)) {
  const ids = uniq([...likely(g, k), pick]).filter(techById)
  return `<div class="chips" data-moves="${g.id}">${ids.map(id => radio(g.id, id, techById(id).name, id === pick)).join('')}${radio(g.id, 'none', 'I don’t have one yet', pick === '')}</div>
    <button type="button" class="link" data-other="${g.id}" data-k="${esc(k)}">Another move</button>`
}

const question = (name, legend, body) => ask(name, `<fieldset><legend>${esc(legend)}</legend>${body}</fieldset>`)
const guards = () => question('which', 'Which guard do you play most?', `<div class="chips">${GUARDS.map(p => radio('which', p, p, p === myGuard())).join('')}
  ${radio('which', 'none', 'I don’t have one yet', pickAt('guard') === '' && !myGuard())}</div>`)

function askKnown() {
  const spots = open()
  openSheet('What you already know', spots.map((g, i) => (g.id === 'guard' ? guards() : '')
    + question(g.id, g.ask, `${i ? '' : '<p class="hint">Pick the one you trust most. Next skips a question.</p>'}<div data-spot="${g.id}">${moves(g)}</div>`)).join(''), {
    onMount: form => {
      const guard = () => $('[name=which]:checked', form)?.value
      form.addEventListener('change', e => {
        if (e.target.name === 'which' && guard() !== 'none') $('[data-spot=guard]', form).innerHTML = moves(spots.find(g => g.id === 'guard'), guard() + '|Bottom', guard() === myGuard() ? pickAt('guard') : undefined)
      })
      form.addEventListener('click', e => { const b = e.target.closest('[data-other]'); if (b) otherMove(form, b.dataset) })
      // The attack question only follows once there's a guard to attack from.
      askOneByOne(form, () => spots.flatMap(g => g.id !== 'guard' ? [[g.id]] : !guard() || guard() === 'none' ? [['which']] : [['which'], ['guard']]))
    },
    onSubmit: async fd => { if (await keep(fd, spots)) showStart() },
  })
}

// Anything else in the library joins the choices, already picked.
function otherMove(form, { other, k }) {
  const chips = $(`[data-moves="${other}"]`, form), chip = id => $(`input[value="${CSS.escape(id)}"]`, chips)
  findMove({ title: 'Your go-to move', near: at(k), onPick: id => {
    if (!chip(id)) chips.lastElementChild.insertAdjacentHTML('beforebegin', radio(other, id, techById(id).name))
    chip(id).checked = true
    chip(id).dispatchEvent(new Event('change', { bubbles: true }))
  } })
}

// A question you skipped keeps the answer it had, except the attack from a guard you no longer play.
async function keep(fd, spots) {
  const old = S.settings.goTos || {}, which = fd.get('which'), guard = which ? which.replace('none', '') : old.guard || '', picks = { ...old.picks }
  if (guard !== (old.guard || '')) delete picks.guard
  spots.forEach(({ id }) => { const pick = id === 'guard' && which === 'none' ? 'none' : fd.get(id); if (pick) picks[id] = pick === 'none' ? '' : pick })
  await saveSettings({ goTos: { guard, picks } })
  return Object.keys(picks).length
}

function showStart() {
  const g = gamePlan().gaps[0], t = g && techById(g.suggest[0])
  openSheet('Your starting game', `${goToList()}
    ${g ? `<div class="gp-first"><p class="w-lbl">Work on this first</p><h3>${esc(g.title)}</h3>
      ${t ? `<p>${g.level === 'untested' ? 'Take it live' : 'One to try'}: <b>${esc(t.name)}</b>.</p><button type="button" class="btn" data-act="gp-focus" data-g="${esc(g.id)}" data-close>Bring it to my next class</button>` : ''}</div>` : ''}
    <button type="button" class="btn ghost" data-act="known-list" data-close>Tick the other moves you know</button>
    <p class="hint">From here your rolls take over: land a move twice and it’s your go-to there.</p>`)
}

export const actions = {
  'known-ask': () => { askKnown(); return false },
  'known-later': () => { saveSettings({ goTos: { picks: {} } }); toast('It stays in My game, under Your go-tos') },
}
