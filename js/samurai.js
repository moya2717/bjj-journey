// Shogun Mode: the last six weeks before a competition. It turns itself on for the next one in Compete and is
// over the day after. Hex, Titan or Regen Mode can take its place: the same six weeks with another face and other
// words. settings.fightMode says which. The rest of your say is in settings.samurai: { id, off, plain }. id is the
// competition it's about (so you've been asked), off means you left the mode for that one, and plain keeps your
// own theme on. Everything else is worked out from the date.
// It was called Samurai Mode first, and still is in the code
// and in what's saved, so nobody's choice is lost.
// Ashigaru Mode is for regular training, the rest of the year. settings.ashigaru is true once you've gone in, and
// false if you'd rather not.
import { S, cached } from './store.js'
import { addDays, byDateAsc, daysBetween, rate, today } from './util.js'
import { seqById } from './model.js'
import { activeInjuries } from './body.js'
import { isNogi, legalSeq } from './rules.js'
import { paletteOf } from './vocab.js'

export const DAYS = 42

// The modes you can pick from, by the theme each one wears, and what it calls the four stretches.
export const MODES = {
  grime: { name: 'Shogun Mode', steps: ['Forge', 'Sharpen', 'Test', 'Sheathe'] },
  hex: { name: 'Hex Mode', steps: ['Gather', 'Bind', 'Trial', 'Still'] },
  titan: { name: 'Titan Mode', steps: ['Chalk', 'Load', 'Test', 'Rack'] },
  regen: { name: 'Regen Mode', steps: ['Scrap', 'Regrow', 'Test', 'Rest'] },
}
export const modeKey = () => S.settings.fightMode in MODES ? S.settings.fightMode : 'grime'
export const modeName = () => MODES[modeKey()].name

// What each stretch is for. `bring` turns a sequence from your A-game into the thing to do in your next class.
// General competition habits, not a coach's plan for you, and the app says so.
export const PHASES = [
  { id: 'forge', weeks: 2, line: 'Settle on your A-game and put the hard rounds in now.', bring: n => `${n}: drill it`,
    todo: ['Pick one sequence each for standing, top and bottom. No collecting new moves until this is over.', 'Hard rounds belong here, while there’s time to recover from them.', 'Start at least one round a class standing.'] },
  { id: 'sharpen', weeks: 2, line: 'Take your A-game live, starting where it goes wrong.', bring: n => `${n}: land it live`,
    todo: ['Start rounds from the first step of your A-game, and from the spots that give you trouble.', 'Find the partners who beat you.', 'When you score, hold it for three seconds before you move on.'] },
  { id: 'test', weeks: 1, line: 'Match-length rounds, from standing, with the score kept.', bring: n => `${n}: run it in a match-length round`,
    todo: ['Ask for rounds as long as your match, standing, with points.', 'Practice being two points ahead with a minute left, and two behind.', 'This is the last week for hard rounds.'] },
  { id: 'sheathe', weeks: 1, line: 'The work is done. Shorter classes, clean moves, no hard rounds.', bring: n => `${n}: flow through it, light`,
    todo: ['Keep your moves crisp and your classes short. Nothing new.', 'Finish the checklist early, so the last day is empty.', 'Sleep counts for more than one more round.'] },
]
export const stretches = () => PHASES.map((p, i) => ({ ...p, name: MODES[modeKey()].steps[i] }))

// How long a match lasts for adults by belt under IBJJF rules, in minutes. Events can differ, so the pages say so.
export const MATCH_MINUTES = { White: 5, Blue: 6, Purple: 7, Brown: 8, Black: 10 }

export const nextCompetition = (day = today()) => [...S.profile.tournaments].sort(byDateAsc).find(t => t.date >= day)
export const startOf = t => addDays(t.date, -DAYS)

// The six weeks you're in, whether or not you've left the mode; null outside them.
export const runUp = (day = today()) => cached('runUp ' + day, () => {
  const t = nextCompetition(day), days = t && daysBetween(day, t.date)
  if (!t || days > DAYS) return null
  const week = Math.min(6, 7 - Math.ceil(days / 7)), say = S.settings.samurai?.id === t.id ? S.settings.samurai : null
  let left = week
  return { t, days, week, phase: stretches().find(p => (left -= p.weeks) <= 0), asked: !!say, off: !!say?.off, plain: !!say?.plain }
})
export const samurai = day => { const c = runUp(day); return c && !c.off ? c : null }
export const ashigaru = () => !samurai() && !!S.settings.ashigaru

// ---------- The theme ----------

// The mode wears its theme without touching your own, so that's there when it ends. During the mode, picking a
// theme that has a mode of its own switches to that mode; any other goes on and the mode stays as it is.
export const wears = own => { const c = samurai(); return c && !c.plain ? modeKey() : own }
export const wearing = () => wears(paletteOf(S.settings.palette))
export function pickTheme(key) {
  const c = samurai()
  return !c ? { palette: key } : { ...(key in MODES ? { fightMode: key } : { palette: key }), samurai: { id: c.t.id, plain: !(key in MODES) } }
}
export const pickMode = key => samurai() ? pickTheme(key) : { fightMode: key }

// ---------- Your A-game ----------

const SLOTS = [['standing', 'Standing', 'Neutral'], ['top', 'Top', 'Top'], ['bottom', 'Bottom', 'Bottom']]
export const seqRolls = s => S.roll.filter(r => r.seqId === s.id)
export const seqRate = s => rate(seqRolls(s))
const bestSequence = (role, nogi) => S.seq.filter(s => (s.role || 'Neutral') === role && legalSeq(s, nogi)).sort((a, b) => (seqRate(b) ?? -1) - (seqRate(a) ?? -1) || seqRolls(b).length - seqRolls(a).length)[0]

// One sequence for each phase of the match: the one you picked for this competition, else your best from there that's
// legal at your belt. One you picked that isn't stays picked, but doesn't fit: nothing tells you to drill it.
export const aGame = t => SLOTS.map(([slot, label, role]) => { const picked = seqById(t.plan?.[slot]), seq = picked || bestSequence(role, isNogi(t)); return { slot, label, picked, seq, fit: !!seq && legalSeq(seq, isNogi(t)) } })

// The piece of it to bring to class: whichever you've worked on least since the six weeks began. While an injury isn't
// marked healed, it's something to flow through and not to roll hard with, whatever week it is.
export function nextBlade(c = samurai()) {
  if (!c?.days) return null
  const from = startOf(c.t), reps = s => { const mine = s.nodes.filter(n => n.who === 'me').map(n => n.techId); return seqRolls(s).filter(r => r.date >= from).length + S.session.filter(x => x.date >= from && ((x.drilled || []).some(id => mine.includes(id)) || x.brought?.seqId === s.id && ['worked', 'partly'].includes(x.brought.went))).length }
  const least = aGame(c.t).filter(g => g.fit).map(g => ({ ...g, n: reps(g.seq) })).sort((a, b) => a.n - b.n)[0]
  return least ? { text: (activeInjuries().length ? PHASES.at(-1) : c.phase).bring(least.seq.name), techId: least.seq.nodes.find(n => n.who === 'me' && n.techId)?.techId || '', seqId: least.seq.id, blade: true, why: `Your A-game, ${least.label.toLowerCase()}` } : null
}
