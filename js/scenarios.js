// Scenario review: a handful of situations a week, built from your own rolls, to think through
// before your next class. Each one reveals your own notes, the matching fix and what to try next.
// Only your answers are saved, in settings.scenarioLog: [{ date, id, answer }].
import { S, cached } from './store.js'
import { fixAt } from './fixes.js'
import { byDateDesc, daysAgo, fmtDate, isoDate, lower, parseD, today, topKeys, uniq, weekStart } from './util.js'
import { givesTop, masteryOf, rollTechId, seqById, techById } from './model.js'
import { weakestStep } from './analysis.js'
import { defensesFor, menuFor, placed } from './sim.js'
import { bring } from './bring.js'
import { focusBlock, focusName, isHere } from './focus.js'
import { OBJECTIVES } from './objectives.js'
import { cuesFor, cuesForRoll, spotOf } from './classnotes.js'
import { settled } from './where.js'

export const PER_WEEK = 5
export const ANSWERS = { got: 'Got it', drill: 'Need to drill', coach: 'Ask coach' }
export const scenarioLog = () => S.settings.scenarioLog || []

const where = (pos, role) => pos + (role && role !== 'Neutral' ? ' ' + role.toLowerCase() : '')
const when = date => date >= daysAgo(6) ? (date === today() ? 'today' : 'last ' + parseD(date).toLocaleDateString(undefined, { weekday: 'long' })) : fmtDate(date)
const inSpot = r => r.position ? ` in ${lower(where(r.position, r.role))}` : ''

// Your answers from a sequence come first; otherwise the moves the Live roll map has from here, best known first.
function nextMoves(pos, role, seqId, nodeId) {
  if (!pos) return null
  const seq = seqById(seqId), node = seq?.nodes.find(n => n.id === nodeId)
  if (node) {
    const kids = seq.nodes.filter(n => n.parentId === node.id)
    const lines = kids.flatMap(k => k.who === 'them' ? [`They ${lower(k.label)} → ${seq.nodes.filter(a => a.parentId === k.id).map(a => a.label).join(' or ') || 'no answer mapped yet'}`] : [`Then: ${k.label}`])
    if (lines.length) return { from: `Your sequence: ${seq.name}`, lines }
  }
  const ids = uniq(menuFor({ pos, role, setups: [] }).map(m => m.id)).map(techById).filter(Boolean)
    .sort((a, b) => masteryOf(b).level - masteryOf(a).level).slice(0, 3)
  return ids.length ? { from: 'The Live roll map from here', lines: ids.map(t => `${t.name} (${lower(t.type)})`) } : null
}

const fixFor = (reason, at) => { const f = fixAt(reason, spotOf(at)); return f && { reason, cues: f.cues.slice(0, 2), drill: f.drill } }

export const candidates = () => cached('scenarios', () => {
  const recent = S.roll.filter(r => r.date >= daysAgo(59)).sort(byDateDesc), out = []

  const weak = weakestStep(daysAgo(59))
  if (weak) {
    const seq = seqById(weak.seqId), node = seq?.nodes.find(n => n.id === weak.nodeId)
    const reasons = {}
    recent.filter(r => r.seqId === weak.seqId && r.nodeId === weak.nodeId).forEach(r => (r.reasons || []).forEach(x => reasons[x] = (reasons[x] || 0) + 1))
    out.push({ at: seq, id: `step:${weak.seqId}|${weak.nodeId}`, tag: `${seq.name} · weakest step`,
      prompt: `In ${seq.name}, “${weak.label}” went wrong in ${weak.broke + weak.partial} of ${weak.n} rolls. What do you do the moment it happens?`,
      notes: node?.note || '', fix: fixFor(topKeys(reasons, 1)[0], seq), coach: cuesFor({ at: [spotOf(seq)], tried: node?.techId && node.who !== 'them' ? [node.techId] : [], caught: node?.techId && node.who === 'them' ? [node.techId] : [], why: topKeys(reasons, 1) }), next: nextMoves(seq.position, seq.role, seq.id, node?.id),
      focus: { text: `${node?.who === 'them' ? 'Find an answer to' : 'Fix'} “${weak.label}” (${seq.name})`, techId: node?.techId || '', seqId: seq.id },
      coachQ: `In ${seq.name}, “${weak.label}” keeps going wrong. What should I be doing there?` })
  }

  // Where it caught you, which isn't always where the roll started. Counted moves don't always know.
  const caught = {}
  recent.forEach(r => {
    const got = Object.fromEntries(placed(r).filter(m => m.outcome === 'caughtBy' && techById(m.techId) && !givesTop(techById(m.techId))).map(m => [m.techId, m.k || '|']))
    Object.entries(got).forEach(([id, k]) => (caught[id] ||= []).push({ r, position: k.split('|')[0], role: k.split('|')[1] }))
  })
  topKeys(Object.fromEntries(Object.entries(caught).map(([id, rs]) => [id, rs.length])), 1).filter(id => caught[id].length >= 2).forEach(id => {
    const t = techById(id), r = caught[id][0].r, at = caught[id].find(x => x.position) || { position: '', role: '' }, defs = defensesFor(t, { pos: at.position, role: at.role, setups: [] }).map(techById).filter(Boolean).slice(0, 3)
    out.push({ at, id: `caught:${id}`, tag: `${at.position ? where(at.position, at.role) + ' · c' : 'C'}aught ${caught[id].length} times`,
      prompt: `You’ve been caught by the ${lower(t.name)} ${caught[id].length} times lately, most recently ${r.date === today() ? 'today' : 'on ' + fmtDate(r.date)}. Where does it start, and what’s your first defence?`,
      what: r.what || '', fix: fixFor(r.reasons?.[0], at), coach: cuesFor({ caught: [id] }),
      next: defs.length ? { from: 'Defences from the Live roll map', lines: defs.map(d => d.name) } : null,
      focus: { text: `Defend the ${lower(t.name)}`, techId: defs[0]?.id || '', seqId: '' },
      coachQ: `I keep getting caught by the ${lower(t.name)}${inSpot(at)}. What’s my first defence?` })
  })

  // A round you didn't place has nothing to ask about.
  recent.map(settled).filter(r => r.result !== 'worked' && r.position).forEach(r => {
    const move = techById(rollTechId(r)), reason = r.reasons?.[0]
    out.push({ at: r, id: `roll:${r.id}`, tag: `${where(r.position, r.role)} · ${when(r.date)}`,
      prompt: `${where(r.position, r.role)}, ${when(r.date)}: ${move ? `your ${lower(move.name)}` : 'the round'} ${r.result === 'broke' ? 'broke down' : 'only partly worked'}${reason ? ` (cause: ${lower(reason)})` : ''}. What would you do now?`,
      what: r.what || '', tryNext: r.tryNext ? { text: r.tryNext, status: r.tryStatus || 'open' } : null,
      fix: fixFor(reason, r), coach: cuesForRoll(r), next: nextMoves(r.position, r.role, r.seqId, r.nodeId),
      focus: { text: r.tryNext || `Work on ${where(r.position, r.role)}${reason ? `: ${lower(reason)}` : ''}`, techId: move?.id || '', seqId: r.seqId || '' },
      coachQ: `In ${lower(where(r.position, r.role))}, ${move ? `my ${lower(move.name)}` : 'my round'} ${r.result === 'broke' ? 'broke down' : 'only partly worked'}${reason ? ` on ${lower(reason)}` : ''}. What am I missing?` })
  })

  S.roll.filter(r => r.tryNext && (r.tryStatus || 'open') === 'open' && !(r.date >= daysAgo(59) && r.result !== 'worked')).sort(byDateDesc).forEach(r => {
    out.push({ at: r, id: `try:${r.id}`, tag: r.position ? `${where(r.position, r.role)} · experiment` : 'Experiment',
      prompt: `You planned to test “${r.tryNext}”${inSpot(r)}. How will you set it up in your next roll?`,
      what: r.what || '', fix: fixFor(r.reasons?.[0], r), coach: cuesForRoll(r), next: nextMoves(r.position, r.role, r.seqId, r.nodeId),
      focus: { text: r.tryNext, techId: rollTechId(r) || '', seqId: r.seqId || '' },
      coachQ: `I want to test “${r.tryNext}”${inSpot(r)}. Any details I should know?` })
  })

  // Where what you're working on happens goes first: your own rolls from there and, while you're staying with a position,
  // the mistakes people make there.
  const k = OBJECTIVES[bring()?.k] ? bring().k : focusBlock()?.k, here = k && isHere(k), name = k && focusName(k)
  if (k) {
    const o = OBJECTIVES[k], common = !focusBlock() ? [] : o.mistakes.map(([text, cause], i) => ({ id: `focus:${k}#${i}`, tag: `${name} · what you’re working on`,
      prompt: `${name}: “${text}.” How do you catch it early, and what do you do instead?`,
      fix: fixFor(cause, { position: k.split('|')[0], role: k.split('|')[1] }), coach: cuesFor({ at: [k], why: [cause] }).filter(c => c.why.includes(cause)), next: { from: 'What to work on there', lines: o.goals.slice(0, 3).map(([, goal]) => goal) },
      focus: { text: `${name}: avoid ${lower(text)}`, k }, coachQ: `In ${lower(name)}, how do I stop ${lower(text)}?` }))
    out.splice(0, out.length, ...out.filter(s => here(s.at)), ...common, ...out.filter(s => !here(s.at)))
  }

  // Anything answered in the last 3 weeks rests for a while.
  const rested = new Set(scenarioLog().filter(a => a.date >= daysAgo(20)).map(a => a.id))
  return out.filter(s => !rested.has(s.id))
})

// This week's set: up to 5, fewer as you answer them. Never a daily chore.
export function thisWeek() {
  const from = isoDate(weekStart(new Date())), done = scenarioLog().filter(a => a.date >= from).length
  return { done, left: candidates().slice(0, Math.max(0, PER_WEEK - done)) }
}
