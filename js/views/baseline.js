// The moves you know, one position to a page. Every tap saves, so you can stop anywhere and come back.
// What counts as known is in ../baseline.js; whether a move starts from a position is in ../fits.js.
import { UI } from '../ui.js'
import { esc, plural, toast } from '../util.js'
import { techById } from '../model.js'
import { FLOW } from '../flow.js'
import { findMove } from '../picker.js'
import { openSheet } from '../sheet.js'
import { MAIN, PHASES, at, place } from '../gameplan.js'
import { isDone } from '../known.js'
import { choicesAt, finish, knownAt, left, shownAt, tick, totals, untick } from '../baseline.js'
import { verdict } from '../fits.js'
import { still } from '../still.js'
import { fold, moreButton, subHead, tile } from './hub.js'

export const KIND = { Takedown: 'Takedowns', Pass: 'Passes', Sweep: 'Sweeps', Submission: 'Submissions', Escape: 'Escapes and defenses', Transition: 'Moving on', Retention: 'Keeping your guard', Control: 'Holds and grips', Movement: 'Drills' }
const KEYS = [...new Set(PHASES.flatMap(p => p.keys))]
// How a position reads as a heading: whose back it is and who's on top have to be plain.
export const title = k => { const { pos, role } = at(k); return { 'Back|Top': 'You have their back', 'Back|Bottom': 'They have your back' }[k] || (role === 'Neutral' ? pos : `${pos}, ${role.toLowerCase()}`) }
const page = k => 'known:' + k
const open = sub => { UI.view = 'gameplan'; UI.sub.gameplan = sub; scrollTo(0, 0) }
export const openKnown = () => open('known')

export function knownTile() {
  const { moves, done, all } = totals()
  return tile('known', 'Moves you know', moves, done ? `${done} of ${all} main positions done` : 'tick them by position', { cls: 'wide' })
}

export const knownView = sub => sub === 'known' ? listView() : positionView(sub.slice(6))

function listView() {
  const { moves, landed, done, all } = totals(), next = left()[0]
  const row = k => { const n = knownAt(k).length; return `<li><button data-act="open-sub" data-sub="${esc(page(k))}">${still(k)}<span>${esc(title(k))}</span><span class="muted">${[n ? plural(n, 'move') : isDone(k) && 'None yet', isDone(k) && '✓'].filter(Boolean).join(' ')}</span><span aria-hidden="true">›</span></button></li>` }
  const rows = keys => `<ul>${keys.map(row).join('')}</ul>`
  return `${subHead('Moves you know', 'My game')}
    <section class="ask"><h2>${moves ? plural(moves, 'move') : 'What do you know already?'}${landed ? `, ${landed} landed in a roll` : ''}</h2>
      <p>${next ? done ? `${done} of ${all} main positions done. Stop whenever you like, it’s all saved.` : `Tick what you know from each position.${moves ? ' The ones from your log are ticked already.' : ''} Every tap saves, so stop whenever you like.` : 'That’s your baseline. Your rolls build on it from here, and you can change it any time.'}</p>
      ${next ? `<button class="btn" data-act="open-sub" data-sub="${esc(page(next))}">${done ? 'Keep going' : 'Start'}: ${esc(title(next))}</button>` : ''}</section>
    <section class="panel records">${rows(MAIN)}</section>
    ${fold('known-more', `<span class="gp-pos"><b>More positions</b><span class="small muted">${KEYS.length - MAIN.length} more, if you play them</span></span>`, `<div class="records">${rows(KEYS.filter(k => !MAIN.includes(k)))}</div>`)}`
}

const why = m => m.landed ? `landed ${m.landed}×` : m.tried ? `tried ${m.tried}×` : 'your go-to'

function positionView(k) {
  const known = knownAt(k), shown = shownAt(k), choices = choicesAt(k), next = MAIN[MAIN.indexOf(k) + 1] || ''
  const pill = id => { const m = shown.find(m => m.id === id); return `<button class="pill" data-act="known-tick" data-k="${esc(k)}" data-id="${esc(id)}" aria-pressed="${known.includes(id)}">${esc(techById(id).name)}${m ? ` <span class="small">${why(m)}</span>` : ''}</button>` }
  // The first few of each kind, and always as far as the last one you ticked.
  const group = type => {
    const ids = choices.filter(id => techById(id).type === type), key = `known:${k}:${type}`, n = Math.max(6, ids.findLastIndex(id => known.includes(id)) + 1)
    return ids.length ? `<fieldset class="known-kind"><legend>${KIND[type]}</legend><div class="chips">${ids.slice(0, Math.max(n, UI.more[key] || 0)).map(pill).join('')}</div>${moreButton(key, ids.length, n)}</fieldset>` : ''
  }
  return `${subHead(title(k), 'All positions', 'known')}
    <div class="pm-top">${still(k, 'large')}<p class="lede">Tick every move you’d know how to do from here, landed or not.</p></div>
    <div class="known-kinds">${Object.keys(KIND).map(group).join('')}</div>
    <button class="btn ghost known-add" data-act="known-add" data-k="${esc(k)}">+ Add another move</button>
    <button class="btn known-next" data-act="known-next" data-k="${esc(k)}" data-next="${esc(next)}">${known.length ? 'Done' : 'None yet'}${next ? `, next: ${esc(title(next))}` : ''}</button>`
}

const leads = (id, k) => { const to = FLOW[id]?.find(r => r.from === k)?.lands?.[0]; return to ? ` It takes you to ${place(to)}.` : '' }

// A move from the finder: saved if it starts here, under the name it has here, and otherwise the reason it isn't.
function add(k, id) {
  const { ok, as, why, starts } = verdict(id, k), name = techById(id).name, [pos, role] = k.split('|')
  if (ok) {
    tick(k, as || id)
    return toast(as ? `Saved as ${techById(as).name}.` : `${name} saved.${leads(id, k)}`)
  }
  const home = starts.find(s => s.startsWith(pos + '|')) || starts.find(s => s.endsWith('|' + role)) || starts[0], there = home && knownAt(home).includes(id)
  const button = (label, to, cls = '') => `<button type="button" class="btn ${cls}" data-act="known-save" data-k="${esc(to)}" data-id="${esc(id)}" data-close>${label}</button>`
  openSheet(why ? 'Not saved' : 'I don’t know this one from here', `
    <p><b>${esc(name)}</b> from ${esc(place(k))}</p>
    <p>${why ? esc(why) : `That isn’t in my list, which doesn’t make it wrong.${home ? ` I have it from ${esc(place(home))}.` : ''}`}</p>
    ${there ? `<p class="hint">It’s already ticked under “${esc(title(home))}”.</p>` : ''}
    <div class="ask-answers">${why ? '' : button('My coach showed me this', k)}${home && !there ? button(`Add it under “${esc(title(home))}”`, home, why ? '' : 'ghost') : ''}</div>`)
}

export const actions = {
  'known-list': openKnown,
  'known-tick': ({ dataset: { k, id } }) => {
    const m = shownAt(k).find(m => m.id === id)
    if (m) { toast(m.landed || m.tried ? 'It’s in your rolls, so it stays ticked' : 'It’s your go-to here. Change that under Your go-tos'); return false }
    knownAt(k).includes(id) ? untick(k, id) : tick(k, id)
  },
  'known-add': ({ dataset: { k } }) => { findMove({ title: 'A move you know', near: at(k), onPick: id => add(k, id) }); return false },
  'known-save': ({ dataset: { k, id } }) => { tick(k, id); toast(`Saved under “${title(k)}”`) },
  'known-next': ({ dataset: { k, next } }) => { finish(k); open(next ? page(next) : 'known') },
}
