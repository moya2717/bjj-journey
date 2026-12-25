// What you already know, in your own words: a go-to move from each main spot, tapped once in My game.
// It's what you say, not what a roll proved, so it's kept apart in settings.goTos and only the game plan
// reads it: { guard, picks: { standing: 'c:double-leg', back: '' } }. '' is "I don't have one yet", and a
// spot you skipped isn't there at all.
import { S } from './store.js'

// The questions, in the order a round goes. `what` is the kind of answer the game plan looks for there, and
// `first` leads the moves to tap where the move table's own order wouldn't.
export const SPOTS = [
  { id: 'standing', k: 'Standing|Neutral', what: 'down', label: 'Standing', ask: 'On the feet, how do you get it to the ground?', first: ['double-leg', 'single-leg', 'body-lock-takedown', 'ankle-pick', 'osoto-gari', 'guard-pull'] },
  { id: 'guard', what: 'attack', label: 'Your guard', ask: 'What’s your go-to attack from there?' },
  { id: 'pass', k: 'Open guard|Top', what: 'pass', label: 'Passing', ask: 'How do you get past their guard?', first: ['knee-cut-pass', 'torreando-pass', 'over-under-pass', 'leg-drag-pass', 'body-lock-pass', 'double-under-pass'] },
  { id: 'side', k: 'Side control|Top', what: 'sub', label: 'Top side control', ask: 'You’re on top in side control. What do you finish with?' },
  { id: 'mount', k: 'Mount|Top', what: 'sub', label: 'Mount', ask: 'You have mount. What do you finish with?' },
  { id: 'back', k: 'Back|Top', what: 'sub', label: 'The back', ask: 'You have their back. What do you finish with?' },
  { id: 'under-side', k: 'Side control|Bottom', what: 'escape', label: 'Stuck in side control', ask: 'You’re stuck under side control. How do you get out?' },
  { id: 'under-mount', k: 'Mount|Bottom', what: 'escape', label: 'Stuck in mount', ask: 'You’re stuck under mount. How do you get out?' },
  { id: 'back-taken', k: 'Back|Bottom', what: 'escape', label: 'They have your back', ask: 'They have your back. How do you get out?' },
]

const said = () => S.settings.goTos || {}
export const asked = () => !!S.settings.goTos
export const pickAt = id => said().picks?.[id]
export const myGuard = () => said().guard || ''
// Until you say which guard you play, closed guard is where that question looks.
export const spotKey = s => s.k || (myGuard() || 'Closed guard') + '|Bottom'

export const saidMoves = () => SPOTS.filter(s => pickAt(s.id)).map(s => ({ ...s, k: spotKey(s), techId: pickAt(s.id) }))
export const saidNone = (k, what) => SPOTS.some(s => pickAt(s.id) === '' && spotKey(s) === k && (s.what === what || s.what === 'attack'))

// Then every move you know, position by position: settings.knows, { 'Half guard|Bottom': { moves: ['c:old-school-sweep'], done } }.
// `done` is a position you've been through, even with nothing ticked.
export const ticked = k => S.settings.knows?.[k]?.moves
export const isDone = k => !!S.settings.knows?.[k]?.done
export const allTicked = () => Object.entries(S.settings.knows || {}).map(([k, { moves }]) => [k, moves])
export const answered = () => SPOTS.some(s => pickAt(s.id) !== undefined) || allTicked().length > 0
