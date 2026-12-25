// Where a round happened, when you logged the moves and not the place. The moves often say it: a rear naked choke only
// ends one way. When they don't, there's one question, and one tap answers it.
import { techById } from './model.js'
import { lower, uniq } from './util.js'
import { placed, spotsOf } from './sim.js'

const lost = r => r.result && r.result !== 'worked'
const caught = r => placed(r).filter(m => m.outcome === 'caughtBy')

// The round with its place filled in when what got you leaves only one. Your entry itself stays as you logged it.
export function settled(r) {
  if (r.position || !lost(r)) return r
  const ks = uniq(caught(r).map(m => m.k || ''))
  if (ks.length !== 1 || !ks[0]) return r
  const [position, role] = ks[0].split('|')
  return { ...r, position, role }
}

// Where you usually lose rounds, for one that says nothing.
const HARD = ['Side control|Bottom', 'Mount|Bottom', 'Back|Bottom', 'Half guard|Bottom', 'Open guard|Top', 'Standing|Neutral']

// The question to ask about a round, with the places to tap, or nothing when it's clear or wouldn't tell you much: in a
// round you lost, where it turned; in one that worked, where you landed a move that starts from more than one place.
export function unclear(r, usual = []) {
  if (r.position || !r.result || settled(r).position) return null
  const the = m => `the ${lower(techById(m.techId).name)}`, spots = list => uniq(list.flatMap(spotsOf))
  if (lost(r)) {
    const theirs = caught(r), one = uniq(theirs.map(m => m.techId)).length === 1, known = spots(theirs)
    return {
      text: !theirs.length ? 'Where did it go wrong?' : one ? `Where did ${the(theirs[0])} get you?` : 'Where did it turn?',
      spots: (known.length > 1 ? known : uniq([...known, ...spots(placed(r).filter(m => m.outcome === 'tried')), ...usual, ...HARD])).slice(0, 6),
    }
  }
  const mine = placed(r).find(m => m.outcome === 'landed' && !m.k && spotsOf(m).length > 1)
  return mine ? { text: `Where did you land ${the(mine)}?`, spots: spotsOf(mine) } : null
}
