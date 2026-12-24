// The people you really train with, as partners in Live roll. Everyone you've named on a roll or a round, or made
// a profile for, is one, so a new name shows up here by itself. How they play comes from your log and
// nothing else: what they've caught you with and from where, what you've stopped, what you've landed on them, what hasn't worked yet,
// and how your rolls together go. Until there are enough of those it leans on the belt and size you noted, and
// the screen says so. The shape of a partner is in ladder.js; `caught`, `goesFor` and `edge` are only for these.
import { cached } from './store.js'
import { uniq } from './util.js'
import { BELTS } from './vocab.js'
import { currentRank, profileOf, rollMoves, sparred, stoppedMoves } from './model.js'
import { opponents } from './rivals.js'
import { LADDER } from './ladder.js'
import { gameOf } from './sim.js'

const RECENT = 20 // people get better, so older rolls drop out
const GUESS = 4 // what belt and size say counts as much as this many rolls
const ENOUGH = 5 // from here on the screen stops calling it a guess

const nameKey = name => (name || '').trim().toLowerCase()
export const sparringId = roll => { const k = profileOf(roll)?.id || nameKey(roll.partner); return k && 'real:' + k }

// Everyone, the ones you rolled with last first. Someone you've never rolled with comes after them.
export const sparring = () => cached('sparring', () => opponents().map(build).sort((a, b) => b.last.localeCompare(a.last)))
// A name without a profile keeps working once it has one.
export const sparringWith = id => sparring().find(p => p.ids.includes(id)) || null

function build(o) {
  const entries = o.entries.slice(-RECENT), ids = new Set(entries.map(x => x.id)), rolls = sparred().filter(r => ids.has(r.id))
  const game = gameOf(rolls), count = { landed: {}, tried: {}, caughtBy: {}, stopped: {} }
  rolls.forEach(r => new Set([...rollMoves(r), ...stoppedMoves(r)].map(m => m.outcome + ' ' + m.techId)).forEach(x => { const [outcome, id] = x.split(' '); count[outcome][id] = (count[outcome][id] || 0) + 1 }))
  const belt = o.level && o.level !== 'Unknown' ? o.level : ''
  return {
    id: 'real:' + o.key, ids: ['real:' + o.key, 'real:' + nameKey(o.name)], key: o.key, real: true, profile: o.profile,
    name: o.name, belt, size: o.size || '', styles: o.styles, n: entries.length, first: o.first, last: o.last,
    spots: game.counts, caught: game.caught, goesFor: count.caughtBy, stopped: count.stopped, landed: count.landed, missed: count.tried,
    edge: edges(count), likes: tastes(o.styles), ...dials(toughness(entries, belt, o.size)),
  }
}

// How hard they are to roll with, from 0 to 1. Belt and size give the first guess, and each roll pulls it toward
// how your rolls together really go.
function toughness(entries, belt, size) {
  const above = belt ? BELTS.indexOf(belt) - BELTS.indexOf(currentRank().belt) : 0
  const guess = Math.max(0.1, Math.min(0.9, 0.5 + above * 0.11 + ({ Heavier: 0.08, Lighter: -0.08 }[size] || 0)))
  const theirs = entries.reduce((n, x) => n + (x.isRound ? x.wins > x.losses ? 0 : x.wins < x.losses ? 1 : 0.5 : { worked: 0, broke: 1 }[x.result] ?? 0.5), 0)
  return (guess * GUESS + theirs) / (GUESS + entries.length)
}

// Between the first partner on the ladder and the last.
const DIALS = ['you', 'counter', 'finish', 'scramble', 'hold', 'sweep', 'tight']
const dials = k => Object.fromEntries(DIALS.map(d => [d, LADDER[0][d] + (LADDER.at(-1)[d] - LADDER[0][d]) * k]))

// A move you've landed on them is more likely to land, and one they've stopped is less, a little more each time.
const edges = ({ landed, tried }) => Object.fromEntries(uniq([...Object.keys(landed), ...Object.keys(tried)]).map(id => {
  const yes = landed[id] || 0, no = tried[id] || 0
  return [id, 0.3 * (yes - no) / (yes + no + 3)]
}))

// What each style you can note goes for, read against a move's name and type, as on the ladder.
const TASTES = {
  'Pressure passer': 'pass|smash|crossface|control', 'Guard player': 'sweep|triangle|omoplata|guard|retention', 'Wrestler': 'takedown|double|single|front headlock',
  'Leg locker': 'heel hook|ankle|toe hold|kneebar|leg x|ashi|shin-to-shin|calf', 'Scrambler': 'escape|granby|back take|stand-up', 'Patient / technical': 'control|retention',
}
const tastes = styles => { const list = styles.map(s => TASTES[s]).filter(Boolean); return list.length ? new RegExp(list.join('|'), 'i') : null }

// What the game knows about them, said plainly.
export function knownOf(p) {
  const lean = [p.belt && 'belt', p.size && 'size'].filter(Boolean).join(' and '), rolls = p.n === 1 ? '1 roll' : `${p.n} rolls`
  if (p.n >= ENOUGH) return `Built from your last ${rolls} with ${p.name}.`
  return `${p.n ? `Only ${rolls}` : 'No rolls'} logged with ${p.name} yet, so for now ${lean ? `this leans on their ${lean}` : 'they roll like someone at your level'}. Each one you log makes it closer.`
}
