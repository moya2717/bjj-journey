import { S, cached } from './store.js'
import { CATALOG, CATALOG_BY_ID } from './catalog.js'
import { BELTS } from './vocab.js'
import { byDateAsc, byDateDesc, plural, uniq } from './util.js'

// Techniques: the built-in catalog, with your own notes layered on top, plus moves you added.
// A record you save with a catalog id ("c:...") overrides that move's notes, link and star.
// These lists are cached until the next save, so lookups are a single table read.
// Treat what they return as read-only.
export const allTechs = () => cached('allTechs', () => {
  const overrides = Object.fromEntries(S.tech.map(t => [t.id, t]))
  const builtIn = CATALOG.map(t => overrides[t.id] ? { ...t, ...overrides[t.id] } : t)
  return [...builtIn, ...S.tech.filter(t => !CATALOG_BY_ID[t.id])]
})

const techIndex = () => cached('techIndex', () => Object.fromEntries(allTechs().map(t => [t.id, t])))
export const techById = id => id ? techIndex()[id] || null : null

export const isCustom = t => !CATALOG_BY_ID[t.id]

export const techUsage = () => cached('techUsage', () => {
  const uses = {}
  const bump = (id, n = 1) => { if (id) uses[id] = (uses[id] || 0) + n }
  S.session.forEach(s => { (s.drilled || []).forEach(id => bump(id)); (s.reps || []).forEach(r => bump(r.techId)) })
  sparred().forEach(r => rollMoves(r).forEach(m => m.outcome !== 'caughtBy' && bump(m.techId)))
  S.seq.forEach(s => s.nodes.forEach(n => bump(n.techId)))
  S.study.forEach(v => (v.notes || []).forEach(n => bump(n.techId)))
  return uses
})

// "My moves": starred, added by you, or used anywhere in your journal. Most used first.
export const myTechs = () => cached('myTechs', () => {
  const uses = techUsage()
  return allTechs()
    .filter(t => t.starred || isCustom(t) || uses[t.id])
    .sort((a, b) => (uses[b.id] || 0) - (uses[a.id] || 0) || a.name.localeCompare(b.name))
})

// ---------- Mastery: seen it → drilled it → hit it in sparring → hit it on a higher belt ----------

export const MASTERY = ['Not started', 'Seen it', 'Drilled it', 'Hit it in sparring', 'Hit it on a higher belt']

// What your logs prove for each move. You can always set a move higher by hand, never lower.
const masteryEvidence = () => cached('masteryEvidence', () => {
  const level = {}
  const raise = (id, n) => { if (id && (level[id] || 0) < n) level[id] = n }
  S.seq.forEach(s => s.nodes.forEach(n => raise(n.techId, 1)))
  S.study.forEach(v => (v.notes || []).forEach(n => raise(n.techId, 1)))
  S.session.forEach(s => { (s.drilled || []).forEach(id => raise(id, 2)); (s.reps || []).forEach(r => raise(r.techId, 2)) })
  // What you brought to class and got to work counts as drilled: only a roll proves you landed it. An answer to their move
  // doesn't say which one you used. Older entries have a plan instead, with whether you hit it.
  S.session.forEach(s => { const b = s.brought; if (b && !b.caught && ['worked', 'partly'].includes(b.went)) raise(b.techId, 2) })
  S.session.forEach(s => { if (s.planTechId && s.planHit && s.planHit !== 'Went another way') raise(s.planTechId, s.planResult === 'landed' ? 3 : 2) })
  const myRank = BELTS.indexOf(currentRank().belt)
  const since = {}
  ;[...sparred()].sort(byDateAsc).forEach(r => {
    const higher = BELTS.indexOf(r.level) > myRank && r.level !== 'Unknown'
    landedIds(r).forEach(id => { raise(id, higher ? 4 : 3); since[id] ||= r.date })
  })
  S.profile.tournaments.forEach(t => (t.matches || []).filter(m => m.result === 'Win' && m.method === 'Submission').forEach(m => {
    raise(m.techId, 3)
    if (m.techId && (!since[m.techId] || t.date < since[m.techId])) since[m.techId] = t.date
  }))
  return { level, since }
})

// The first day a live roll proved a move worked, if one has.

export function masteryOf(t) {
  const auto = Math.max(masteryEvidence().level[t.id] || 0, t.starred ? 1 : 0)
  const manual = t.mastery ?? (t.learned ? 3 : 0)
  return { level: Math.max(auto, manual), auto, manual }
}

export const masteryPips = level => `<span class="pips" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i <= level ? 'on' : ''}"></i>`).join('')}</span>`

// Sequences
export const seqById = id => S.seq.find(s => s.id === id)

export function nodePath(seq, nodeId) {
  const out = []
  let node = seq?.nodes.find(x => x.id === nodeId), guard = 0
  while (node && guard++ < 60) { out.unshift(node.label); node = seq.nodes.find(x => x.id === node.parentId) }
  return out
}

export function nodeDepth(seq, node) {
  let depth = 0, cur = node
  while (cur?.parentId && depth < 60) { cur = seq.nodes.find(x => x.id === cur.parentId); depth++ }
  return depth
}

export function treeOrder(seq) {
  const out = []
  const walk = parentId => seq.nodes.filter(n => (n.parentId || null) === parentId).forEach(n => { out.push(n); walk(n.id) })
  walk(null)
  return out
}

export function rollTechId(roll) {
  if (roll.techId) return roll.techId
  return seqById(roll.seqId)?.nodes.find(n => n.id === roll.nodeId)?.techId || ''
}

// Every move in a roll: the single move (or sequence step) a note has always had, plus its
// "moves used" list. The single move counts as landed when the roll worked, tried otherwise.
// 'caughtBy' is a move your partner got on you: it never raises your mastery.
export const MOVE_OUTCOMES = { landed: 'Landed', tried: 'Tried', caughtBy: 'Caught by' }

export function rollMoves(roll) {
  const moves = (roll.moves || []).filter(m => m.techId && MOVE_OUTCOMES[m.outcome]), id = rollTechId(roll)
  return id && !moves.some(m => m.techId === id) ? [{ techId: id, outcome: roll.result === 'worked' ? 'landed' : 'tried' }, ...moves] : moves
}

// The other half of their side: what they tried and you stopped. It's in the roll's moves too, but it's neither
// something you did nor something that beat you, so rollMoves leaves it out and this has it.
export const stoppedMoves = roll => (roll.moves || []).filter(m => m.techId && m.outcome === 'stopped')

// Pulling guard hands you the top, so a partner landing it is a move you saw and not one that beat you.
export const givesTop = t => /guard pull|^jumping closed guard$|^butt scoot$/i.test(t?.name || '')

// The moves you logged without saying when they happened: everything the chain doesn't have. A roll with an
// empty chain is only such a list. One with no chain at all is from before chains, listed in the order it went.
export function looseMoves(roll) {
  const told = {}, k = m => m.outcome + ' ' + m.techId
  ;(roll.chain || []).forEach(m => told[k(m)] = (told[k(m)] || 0) + 1)
  return (roll.moves || []).filter(m => !(told[k(m)]-- > 0))
}

// Positional rounds with moves count like rolls wherever your moves are read (mastery, the game map,
// the game plan, move pages). A move marked landed proves it only in a round where you scored.
const asRoll = g => {
  const down = m => g.wins || m.outcome !== 'landed' ? m : { ...m, outcome: 'tried' }
  return { ...g, result: g.wins > g.losses ? 'worked' : g.wins ? 'partial' : 'broke', ...(g.chain ? { chain: g.chain.map(down) } : {}), moves: (g.moves || []).map(down) }
}
export const sparred = () => cached('sparred', () => [...S.roll, ...S.round.filter(g => (g.moves || []).length).map(asRoll)])

// How each round of a class went, in order: '' where you didn't say. One tap a round, kept on the class
// ({ results: ['worked', '', 'broke'] }), so these count for that class and its week. Your success rates, trends
// and matchups still come only from rolls you wrote about. A round you did tell more about is a roll with
// its round number, and that roll has the last word on how it went.
export function roundResults(s) {
  const results = [...(s.results || [])]
  S.roll.filter(r => r.sessionId === s.id && r.round).forEach(r => results[r.round - 1] = r.result)
  return Array.from(results, r => r || '')
}

export const landedIds = roll => uniq(rollMoves(roll).filter(m => m.outcome === 'landed').map(m => m.techId))

// Partners: a roll keeps the name you typed, plus a partnerId once that partner has a profile.
// A roll without one belongs to the profile whose name or nickname matches, ignoring case.
const nameKey = s => (s || '').trim().toLowerCase()
const profileIndex = () => cached('profileIndex', () => {
  const by = {}
  S.partner.forEach(p => [p.name, p.nickname].forEach(n => { if (nameKey(n)) by[nameKey(n)] ||= p }))
  return by
})
export const profileByName = name => profileIndex()[nameKey(name)] || null
export const profileOf = x => (x.partnerId && S.partner.find(p => p.id === x.partnerId)) || profileByName(x.partner)

// Everyone you've named, profiles first, then the rest by your latest roll with them.
export function partnerNames() {
  const seen = {}
  S.partner.forEach(p => seen[nameKey(p.name)] = p.name)
  ;[...S.roll].sort(byDateDesc).forEach(r => {
    const name = (r.partner || '').trim()
    if (name && !profileByName(name) && !seen[name.toLowerCase()]) seen[name.toLowerCase()] = name
  })
  return Object.values(seen)
}

// Belt, size and style: the profile's when it has them, else your latest roll's with them.
export function partnerProfile(name) {
  const key = nameKey(name), p = profileByName(name)
  const roll = key ? [...S.roll].sort(byDateDesc).find(r => (p ? profileOf(r) === p : nameKey(r.partner) === key)) || null : null
  if (!p) return roll
  return { ...roll, level: p.belt || roll?.level || 'Unknown', size: p.size || roll?.size || '', styles: p.styles?.length ? p.styles : roll?.styles || [] }
}

export const sizeLabel = s => ({ Lighter: 'lighter', Heavier: 'heavier', Similar: 'similar size' }[s] || '')

// Rank
// Your rank now, or on a day in the past. Before your first entry it's that first one.
export function currentRank(day = '9999') {
  const promotions = [...S.profile.promotions].sort(byDateAsc)
  const last = promotions.filter(p => p.date <= day).pop() || promotions[0]
  return last ? { belt: last.belt, stripes: +last.stripes || 0, since: last.date } : { belt: 'White', stripes: 0, since: '' }
}

// How a tournament went. With matches logged, the record comes from them; otherwise from the numbers you entered.
export function recordOf(t) {
  const m = t.matches || [], n = result => m.filter(x => x.result === result).length
  if (!m.length) return { wins: +t.wins || 0, losses: +t.losses || 0, subs: +t.subs || 0 }
  return { wins: n('Win'), losses: n('Loss'), subs: m.filter(x => x.result === 'Win' && x.method === 'Submission').length }
}

// IBJJF age divisions go by the age you turn this calendar year.
export function ageDivision(birthday) {
  if (!birthday) return null
  const age = new Date().getFullYear() - +birthday.slice(0, 4)
  const masters = [[61, 7], [56, 6], [51, 5], [46, 4], [41, 3], [36, 2], [30, 1]].find(([min]) => age >= min)
  const label = masters ? `Master ${masters[1]}` : age >= 18 ? 'Adult' : age >= 16 ? 'Juvenile' : 'Kids or teens'
  return { age, label }
}

// The whole log form: Simple asks for a note, Detailed opens everything. Your own pick wins. Until you make
// one, a journal that already has detail stays detailed, unless you've recorded a white belt. settings.mode
// is from when the whole app had a Simple and an Advanced side.
export const hasDetail = s => !!(s.feel || s.energy || s.sleep || s.lesson || s.reflectA || s.coachQ
  || [s.drilled, s.reps, s.focus, s.wentWell, s.trouble, s.injuryIds].some(x => (x || []).length))

export function logMode() {
  if (S.settings.logMode) return S.settings.logMode
  if (S.settings.mode) return S.settings.mode === 'advanced' ? 'detailed' : 'simple'
  const white = S.profile.promotions.length && currentRank().belt === 'White'
  return !white && (S.roll.length || S.session.some(hasDetail)) ? 'detailed' : 'simple'
}

// What your fighter wears: gi or no-gi, from the kind of class you log most.
export const nogi = () => S.session.filter(s => s.type === 'No-gi').length > S.session.filter(s => s.type === 'Gi').length

export const rankName =r => r.belt + ' belt' + (+r.stripes ? ', ' + plural(+r.stripes, 'stripe') : '')
