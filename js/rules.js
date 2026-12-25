// What you can't do at your belt under IBJJF rules, for adults and masters. Every move stays in the library, but one that's
// illegal for you is never suggested, planned or played. From the IBJJF's own table for 2027: https://ibjjf.com/rule-changes-2027.
// The table doesn't name the Estima lock, the Aoki lock or the spots heel hooks come from (saddle, cross ashi, backside
// 50/50, Imanari roll), so those wait with the move they're closest to. Read by name, so moves you added count too.
import { S, cached } from './store.js'
import { ageDivision, currentRank, techById } from './model.js'
import { BELTS } from './vocab.js'

const RULES = [
  { re: /ankle lock|foot ?lock|wrist ?lock|^jumping|^flying/i, from: 'Blue', says: 'Legal from blue belt' },
  { re: /slicer|knee ?bar|toe ?hold|estima/i, from: 'Brown', says: 'Legal from brown belt' },
  { re: /heel ?hook|aoki|imanari|saddle|cross ashi|backside 50|\breap/i, from: 'Brown', nogiAdult: true, says: 'Legal only for adult brown and black belts, without the gi' },
  { re: /twister|neck crank|can opener|scissor takedown|kani basami/i, says: 'Not legal at any belt' },
]
const DEFENSIVE = ['Escape', 'Retention', 'Movement'] // defending against one is always fine

const ruleFor = t => t && !DEFENSIVE.includes(t.type) && RULES.find(r => r.re.test(t.name))
// known holds each answer until the next save, since Live roll asks thousands of times.
const me = () => cached('rules', () => ({ belt: BELTS.indexOf(currentRank().belt), adult: (ageDivision(S.profile.birthday)?.label || 'Adult') === 'Adult', known: {} }))

// Without knowing better, the gi's rules, which are the stricter ones.
export function legal(id, nogi = false) {
  const { belt, adult, known } = me()
  return known[id + nogi] ??= allowed(ruleFor(techById(id)), belt, adult && nogi)
}
const allowed = (r, belt, nogiAdult) => !r || !!r.from && belt >= BELTS.indexOf(r.from) && (!r.nogiAdult || nogiAdult)

export const legalSeq = (seq, nogi) => seq.nodes.every(n => n.who !== 'me' || legal(n.techId, nogi))
export const isNogi = t => /no.?gi/i.test(t?.division || '')

// When it's allowed, if that isn't now: a few words next to its name, and the whole of it on the move's own page.
export const legalFrom = (id, nogi) => legal(id, nogi) ? '' : ruleFor(techById(id)).says
export const illegalNote = id => legal(id) ? '' : `${legalFrom(id)}. It stays here to learn and defend, and nothing in the app will suggest it for you to use.`
