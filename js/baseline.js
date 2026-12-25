// The moves you know from each position: your baseline. What your rolls and go-tos already show is ticked for you, and
// the rest is your word, kept in settings.knows (known.js). None of it proves a move: only a roll does.
import { S, cached, saveSettings } from './store.js'
import { uniq } from './util.js'
import { FLOW, movesFrom } from './flow.js'
import { allTechs, isCustom, masteryOf, techById } from './model.js'
import { MAIN, at, gamePlan } from './gameplan.js'
import { SPOTS, isDone, spotKey, ticked } from './known.js'
import { verdict } from './fits.js'

const startsAt = k => Object.keys(FLOW).filter(id => FLOW[id].some(r => r.from === k))

// Moves you logged from here or named as your go-to. They stay ticked.
export const shownAt = k => cached('shown ' + k, () => gamePlan().nodes[k].moves.filter(m => m.said || ((m.landed || m.tried) && verdict(m.id, k).ok)))
// Until you've ticked something in a position, the moves you marked as drilled are ticked there too.
const said = k => ticked(k) || startsAt(k).filter(id => { const t = techById(id); return t?.position === at(k).pos && masteryOf(t).level >= 2 })
export const knownAt = k => cached('known ' + k, () => uniq([...shownAt(k).map(m => m.id), ...said(k)]).filter(techById))

// Everything there is to tick: the usual ones first, then the defenses, your own moves and what you added.
export function choicesAt(k) {
  const first = SPOTS.find(s => s.first && spotKey(s) === k)?.first.map(id => 'c:' + id) || []
  const own = allTechs().filter(t => isCustom(t) && t.position === at(k).pos).map(t => t.id)
  return uniq([...first, ...movesFrom(k), ...startsAt(k), ...own, ...knownAt(k)]).filter(techById)
}

const keep = (k, moves, done = isDone(k)) => saveSettings({ knows: { ...S.settings.knows, [k]: { moves, done } } })
export const tick = (k, id) => keep(k, uniq([...said(k), id]))
export const untick = (k, id) => keep(k, said(k).filter(x => x !== id))
// You've been through it: what's ticked now is your answer, even when that's nothing.
export const finish = k => keep(k, said(k), true)

export const left = () => MAIN.filter(k => !isDone(k))
export const totals = () => cached('knownTotals', () => {
  const keys = Object.keys(gamePlan().nodes)
  return { moves: uniq(keys.flatMap(knownAt)).length, landed: uniq(keys.flatMap(k => shownAt(k).filter(m => m.landed).map(m => m.id))).length, done: MAIN.length - left().length, all: MAIN.length }
})
