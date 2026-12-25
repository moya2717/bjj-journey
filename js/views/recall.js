// Your last class, one tap at a time: where it started, the kind of move, the move, where you landed, then what came
// next. What you logged shows once you stop. The rules are in ../recall.js.
import { S, saveMany, saveSettings } from '../store.js'
import { UI } from '../ui.js'
import { esc, fmtDateLong, plural, toast } from '../util.js'
import { techById } from '../model.js'
import { isNogi, legalFrom } from '../rules.js'
import { at, isPlace } from '../gameplan.js'
import { compare, landingsFor, loggedIn, movesAt, movesIn, otherPlaces, readWalk, startsFor, withWalks } from '../recall.js'
import { verdict } from '../fits.js'
import { findMove } from '../picker.js'
import { still } from '../still.js'
import { lessonsFor } from '../classnotes.js'
import { lessonLink } from './classnotes.js'
import { KIND, title } from './baseline.js'
import { moreButton } from './hub.js'

// From your feet, moving on is mostly pulling guard.
const kindName = (type, k) => type === 'Transition' && k === 'Standing|Neutral' ? 'Guard pulls and drags' : KIND[type]
const current = () => S.session.find(s => s.id === UI.recall?.id)
const walk = () => UI.recall.walks.at(-1)
const name = id => esc(techById(id)?.name || 'A move')
const landed = to => ({ finish: 'The finish', stay: 'Stayed there' }[to] || esc(title(to)))

export const walkFlow = taps => {
  const { start, steps } = readWalk(taps), li = (cls, text) => `<li><span class="${cls}">${text}</span></li>`
  return `<ol class="flow">${li('flow-pos', esc(title(start)))}${steps.filter(s => s.id).map(s => li('flow-move', name(s.id)) + (s.to && s.to !== 'stay' ? li('flow-pos', landed(s.to)) : '')).join('')}</ol>`
}

export function view() {
  const s = current()
  if (!s) return '<p class="muted">That class isn’t in your journal any more.</p>'
  return `<div class="page-head"><div><h1>What you drilled</h1><p class="lede">${fmtDateLong(s.date)}, ${esc(s.type)}</p></div></div>${UI.recall.shown ? answer(s) : question(s)}`
}

const tap = (v, label, cls = 'pill') => `<button class="${cls}" data-act="recall-tap" data-v="${esc(v)}">${label}</button>`
const places = list => list.map(k => tap(k, still(k) + `<span>${landed(k)}</span>`)).join('')

function question(s) {
  const { walks } = UI.recall, w = readWalk(walk()), named = movesIn(walks).length
  const card = (text, body) => `<section class="ask recall"><h2>${text}</h2>${walk().length ? walkFlow(walk()) : ''}${body}
    <div class="recall-foot">${walk().length || walks.length > 1 ? '<button class="btn ghost" data-act="recall-back">Back</button>' : ''}
      <button class="btn ${named ? '' : 'ghost'}" data-act="recall-show">${named ? 'Done, show what I logged' : 'I don’t remember'}</button></div></section>`
  const grid = list => `<div class="chips pics res-spots">${places(list)}${UI.more.recall ? places(otherPlaces(list)) : '<button class="pill more" data-act="show-more" data-k="recall" data-n="1">Somewhere else</button>'}</div>`
  if (!w.start) return card(walks.length > 1 ? 'Where did the next one start?' : 'Where did it start?', grid(startsFor(walks)))
  if (w.open?.id) {
    const list = landingsFor(w.open.id, w.open.from), words = `<div class="chips recall-moves">${list.filter(x => !isPlace(x)).map(x => tap(x, landed(x))).join('')}</div>`, pictures = grid(list.filter(isPlace))
    return card(techById(w.open.id)?.type === 'Submission' ? 'How did it end?' : 'Where did you land?', isPlace(list[0]) ? pictures + words : words + pictures)
  }
  const other = '<button class="link small" data-act="recall-other">Search for the move</button>'
  const nogi = isNogi({ division: s.type }), moves = w.k ? movesAt(w.k, nogi) : []
  const choice = id => tap(id, name(id) + (legalFrom(id, nogi) ? ` <span class="small muted">${esc(legalFrom(id, nogi))}</span>` : ''))
  if (w.open) {
    const list = moves.filter(id => techById(id).type === w.open.kind), key = `recall:${w.k}:${w.open.kind}`
    return card('Which one?', `<div class="chips recall-moves">${list.slice(0, UI.more[key] || 8).map(choice).join('')}</div>${moreButton(key, list.length, 8)}${other}`)
  }
  const again = w.steps.length ? '<button class="btn ghost" data-act="recall-again">Something else from that class</button>' : ''
  if (!w.k) return card('Anything else from that class?', again)
  const kinds = Object.keys(KIND).filter(type => moves.some(id => techById(id).type === type))
  return card(w.steps.length ? 'What came next?' : 'What kind of move?', `<div class="chips recall-moves">${kinds.map(type => tap(type, kindName(type, w.k))).join('')}</div>${other}${again}`)
}

// What you brought back next to what you logged.
function answer(s) {
  const { walks } = UI.recall, { logged, mine, got, fresh } = compare(s, walks), lessons = lessonsFor([...logged, ...mine])
  const chips = (label, ids) => ids.length ? `<div><p class="flow-sub">${label}</p><div class="tags">${ids.map(id => `<span class="tag ${got.includes(id) ? 'good' : ''}">${got.includes(id) ? '✓ ' : ''}${name(id)}</span>`).join('')}</div></div>` : ''
  const words = [s.lesson, s.notes].filter(Boolean).join(' ')
  const head = !logged.length ? mine.length ? 'You brought back ' + plural(mine.length, 'move') : 'Nothing came back this time' : got.length === logged.length ? `You brought back all ${logged.length === 1 ? 'of it' : logged.length}` : `You brought back ${got.length} of ${logged.length}`
  return `<section class="ask recall"><h2>${head}</h2>
    ${walks.filter(w => movesIn([w]).length).map(walkFlow).join('')}
    ${chips('You logged', logged)}${logged.length ? chips('Not in your log', fresh) : ''}
    ${logged.length ? '' : `<p class="small muted">You didn’t log what you drilled that day.${mine.length ? ' Your taps can fill it in.' : ''}</p>`}
    ${words ? `<div><p class="flow-sub">You wrote</p><p class="quote">“${esc(words)}”</p></div>` : ''}
    ${lessons.length ? `<p class="small">Go over it: ${lessons.slice(0, 4).map(l => lessonLink(l)).join(' · ')}</p>` : ''}
    <div class="ask-answers">${fresh.length ? '<button class="btn" data-act="recall-save">Save it to that class</button>' : ''}<button class="btn ${fresh.length ? 'ghost' : ''}" data-act="recall-done">${fresh.length ? 'Leave my log as it is' : 'Done'}</button></div>
    <button class="link small" data-act="recall-back">Go back and add more</button></section>`
}

const add = v => { walk().push(v); UI.more = {}; scrollTo(0, 0) }
const leave = () => { UI.view = UI.recall.from; UI.recall = null; UI.more = {}; scrollTo(0, 0) }

export const actions = {
  'recall': ({ dataset: { id } }) => { UI.recall = { id, from: UI.view, walks: [[]], shown: false }; UI.more = {}; UI.view = 'recall'; scrollTo(0, 0) },
  'recall-tap': ({ dataset: { v } }) => add(v),
  'recall-again': () => { UI.recall.walks.push([]); UI.more = {} },
  'recall-show': () => { UI.recall.shown = true; scrollTo(0, 0) },
  'recall-back': () => {
    const { walks, shown } = UI.recall
    UI.more = {}
    if (shown) UI.recall.shown = false
    else if (walk().length) walk().pop()
    else if (walks.length > 1) walks.pop()
  },
  // From the finder: the name it has from here, or why it can't start here. One the app doesn't know from here counts too.
  'recall-other': () => new Promise(done => {
    const { k, open } = readWalk(walk())
    findMove({ title: 'Which move?', near: at(k), onPick: id => {
      const { as, why } = verdict(id, k)
      if (why) return toast(why)
      if (open) walk().pop()
      walk().push(techById(as || id).type)
      done(add(as || id))
    } })
  }),
  'recall-save': () => {
    const s = current(), n = compare(s, UI.recall.walks).fresh.length, had = loggedIn(s).length
    saveMany([withWalks(s, UI.recall.walks)])
    saveSettings({ recalled: s.id })
    toast(`${plural(n, 'move')} ${had ? 'added to' : 'saved on'} that class`)
    leave()
  },
  'recall-done': () => { saveSettings({ recalled: UI.recall.id }); leave() },
}
