// Lessons from the people who teach you: lists you bring in once, each as a small file, and keep with your own
// entries. A list says whose it is (`by`). Each lesson has a section and its parts, and a link to the original page
// when there is one; without one it opens here. A part says which positions (`at`) and moves it's about, or which of
// their moves it answers (`vs`), so its cues can turn up when a round goes wrong there. A lesson can also hold a flow
// chart (flowchart.js). The app comes with no lessons. Yours are on your phone and in your backups, never in the code.
import { S, cached } from './store.js'
import { allTechs, rollMoves, seqById } from './model.js'
import { POSITIONS, REASONS, ROLES } from './vocab.js'
import { slug, uniq } from './util.js'
import { chartPart, readChart } from './flowchart.js'

const FORMAT = 'elmoya-lessons'

// ---------- Bringing a list in ----------

const web = url => /^https:\/\/[^\s"'<>]+$/i.test(url || '') ? url : ''
const text = (s, n = 300) => String(s ?? '').trim().slice(0, n)
const list = x => Array.isArray(x) ? x : []
const spots = x => list(x).filter(k => { const [pos, role] = String(k).split('|'); return POSITIONS.includes(pos) && ROLES.includes(role) })
const tidy = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v?.length))
const videos = x => list(x).map(v => ({ title: text(v?.title), url: web(v?.url) })).filter(v => v.title && v.url)

// The list in a file, or null when it isn't one. Moves go by name in the file and by id here; a name the
// Library doesn't have is left out, and the lesson stays.
export function readLessons(json) {
  let data
  try { data = JSON.parse(json) } catch { return null }
  if (data?.app !== FORMAT) return null
  const byName = Object.fromEntries(allTechs().map(t => [t.name.toLowerCase(), t.id]))
  const moves = x => list(x).map(name => byName[String(name).toLowerCase()]).filter(Boolean)
  const about = x => ({ at: spots(x.at), moves: moves(x.moves), vs: moves(x.vs) })
  const from = text(data.name) || 'Lessons', by = text(data.by, 40), seen = new Set()
  const lessons = list(data.lessons).map(l => ({
    url: web(l?.url), title: text(l?.title), section: text(l?.section) || from, about: text(l?.about),
    parts: list(l?.parts).map(p => ({
      title: text(p.title), video: web(p.video), ...tidy({ about: text(p.about, 600), videos: videos(p.videos) }), ...about(p),
      cues: list(p.cues).map(c => typeof c === 'string' ? { text: c } : c).map(c => ({ text: text(c.text), why: list(c.why).filter(x => REASONS.includes(x)), ...tidy(about(c)) })).filter(c => c.text),
    })),
    chart: readChart(l?.chart, { text, list, spots, moves, videos }),
  })).map(({ chart, ...l }) => ({ id: 'lesson_' + slug(l.url.replace(/^https:\/\//i, '') || from + ' ' + l.title), ...l, ...(chart && { chart }) }))
    .filter(l => l.title && (l.url || l.parts.length || l.chart) && !seen.has(l.id) && seen.add(l.id))
  return { from, by, lessons: lessons.map((l, n) => ({ kind: 'lesson', from, ...tidy({ by }), n, ...l })) }
}

// What bringing it in would change. A lesson is the same one as long as its address is, or its title when it has
// none, so nothing doubles up. Only its own list is touched.
// What you added, a note (`mine`) or the day you went through it (`done`), stays through every update, and a
// lesson that has left the list only goes when you've added nothing to it.
export function planLessons({ from, lessons }) {
  const old = Object.fromEntries(S.lesson.map(l => [l.id, l])), ids = new Set(lessons.map(l => l.id))
  const merged = lessons.map(l => ({ ...old[l.id], ...l })), differs = l => Object.keys(l).some(k => JSON.stringify(l[k]) !== JSON.stringify(old[l.id][k]))
  return {
    fresh: merged.filter(l => !old[l.id]), changed: merged.filter(l => old[l.id] && differs(l)), same: merged.filter(l => old[l.id] && !differs(l)).length,
    gone: S.lesson.filter(l => l.from === from && !ids.has(l.id) && !l.mine && !l.done),
  }
}

// ---------- Finding the right one ----------

export const lessons = () => cached('lessons', () => [...S.lesson].sort((a, b) => a.from.localeCompare(b.from) || a.n - b.n))
export const who = l => l.by || 'Your instructor'
// How a lesson opens: its own page on the web, or here.
export const opens = l => l.url ? { url: l.url } : { act: 'lesson-open', data: { id: l.id } }
const parts = () => cached('lessonParts', () => lessons().flatMap(lesson => [...lesson.parts, ...(lesson.chart ? [chartPart(lesson.chart)] : [])].map(p => ({ ...p, lesson }))))
const cues = () => cached('lessonCues', () => parts().flatMap(p => p.cues.map(c => ({ ...p, ...c, part: p.title }))))

const meet = (a, b) => a.some(x => b.includes(x))
export const partsAt = k => parts().filter(p => p.at.includes(k))
export const partsFor = id => parts().filter(p => [p, ...p.cues].some(x => meet([id], [...(x.moves || []), ...(x.vs || [])])))
export const lessonsFor = ids => uniq(ids.flatMap(id => partsFor(id)).map(p => p.lesson))
export const cuesOn = reason => cues().filter(c => c.why.includes(reason))

// The cues that fit, best first: about a move you tried or got caught with, then what went wrong, then the
// position. A cue about some other move only counts when it's about what went wrong, or you named no moves. Where two
// lists fit equally well they take turns, so one teacher doesn't crowd out the other.
export function cuesFor({ at = [], tried = [], caught = [], why = [] }) {
  const named = tried.length + caught.length, turns = {}
  return cues().map(c => {
    const hit = meet(c.moves, tried) || meet(c.vs, caught), here = meet(c.at, at), cause = meet(c.why, why), general = !c.moves.length && !c.vs.length
    return { ...c, score: hit || here && (general || cause || !named) ? hit * 4 + cause * 3 + here * 2 : 0 }
  }).filter(c => c.score).map(c => { const mine = c.score + c.lesson.from; turns[mine] = (turns[mine] || 0) + 1; return { ...c, turn: turns[mine] } })
    .sort((a, b) => b.score - a.score || a.turn - b.turn)
}

export const spotOf = x => x?.position ? x.position + '|' + (x.position === 'Standing' ? 'Neutral' : x.role || x.side) : ''

// For a round: where a move failed or theirs worked, else where it started.
export function cuesForRoll(r) {
  if (r.result === 'worked') return []
  const moves = rollMoves(r), did = outcome => moves.filter(m => m.outcome === outcome).map(m => m.techId)
  const it = { tried: did('tried'), caught: did('caughtBy'), why: r.reasons || [] }, turned = (r.chain || []).filter(m => m.outcome !== 'landed').map(spotOf)
  const found = cuesFor({ ...it, at: turned })
  return found.length ? found : cuesFor({ ...it, at: [spotOf(r)] })
}

// One cue for something to work on. The ones that fit equally well take turns, a day each.
export function cueToday({ k, at, seqId, techId, cause, caught }, day = Math.floor(Date.now() / 864e5)) {
  const found = cuesFor({ at: [k || spotOf(at || seqById(seqId))].filter(Boolean), tried: [techId].filter(Boolean), caught: [caught].filter(Boolean), why: [cause].filter(Boolean) }), best = found.filter(c => c.score === found[0].score)
  return best[day % best.length]
}
