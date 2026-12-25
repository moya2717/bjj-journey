// One search over everything there is to learn from: lessons, positions, moves, maps, videos, terms and links.
// A result is { kind, title, sub } with either a `url` or an action (`act` and its `data`).
import { S, cached } from './store.js'
import { cap, uniq } from './util.js'
import { lessons, opens, who } from './classnotes.js'
import { posLabel } from './flow.js'
import { place } from './gameplan.js'
import { GAME_MAPS } from './maps.js'
import { allTechs, techById } from './model.js'
import { OBJECTIVES } from './objectives.js'
import { GLOSSARY, RESOURCE_GROUPS } from './resources.js'
import { TIPS_INSTRUCTORS, VIDEOS } from './videos.js'

// Each teacher's lessons come first, under their name.
const KINDS = ['My links', 'Positions', 'Moves', 'Game maps', 'Videos', 'Glossary', 'Websites and courses']

const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’‘']/g, '')

const everything = () => cached('everything', () => [
  ...lessons().map(l => ({ kind: who(l), title: l.title, sub: l.section, ...opens(l), more: [l.about, l.mine, ...l.parts.flatMap(p => [p.title, p.about, ...p.cues.map(c => c.text), ...(p.videos || []).map(v => v.title)]), l.chart?.title, ...(l.chart?.steps || []).flatMap(s => [s.title, s.tip])] })),
  ...S.link.map(l => ({ kind: 'My links', title: l.name, sub: l.note, url: l.url, more: [techById(l.at)?.name || l.at] })),
  ...Object.keys(OBJECTIVES).map(k => ({ kind: 'Positions', title: cap(place(k)), sub: 'Objectives, moves and how it goes for you', act: 'pm-open', data: { k, from: 'resources' }, more: [posLabel(k)] })),
  ...allTechs().map(t => ({ kind: 'Moves', title: t.name, sub: `${t.position} · ${t.type}`, act: 'lib-open', data: { move: t.id }, more: [t.notes] })),
  ...GAME_MAPS.map(m => ({ kind: 'Game maps', title: m.name, sub: m.summary, act: 'open-sub', data: { sub: 'map:' + m.id }, more: [m.position, ...m.nodes.map(n => n.label)] })),
  ...VIDEOS.map(v => ({ kind: 'Videos', title: v.title, sub: v.by + (v.paid ? ' · Paid' : ''), url: v.url, more: [v.creator, v.position, ...v.tags, ...v.techIds.map(id => techById(id)?.name)] })),
  ...GLOSSARY.map(([title, sub]) => ({ kind: 'Glossary', title, sub, more: [] })),
  ...RESOURCE_GROUPS.flatMap(g => g.items.map(i => ({ kind: 'Websites and courses', title: i.name, sub: i.note, url: i.url, more: [g.title] }))),
  ...TIPS_INSTRUCTORS.map(([name, url]) => ({ kind: 'Websites and courses', title: name, sub: 'On bjj.tips', url, more: ['instructor'] })),
].map(x => ({ ...x, name: plain(x.title), text: plain([x.title, x.sub, ...x.more].join(' ')) })))

// Every word has to be there. A match in the title comes before one further down. [[kind, results], …]
export function find(q) {
  const words = plain(q).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const rank = x => words.every(w => x.name.includes(w)) ? (x.name.startsWith(words[0]) ? 0 : 1) : 2
  const hits = everything().filter(x => words.every(w => x.text.includes(w))).sort((a, b) => rank(a) - rank(b))
  return uniq([...lessons().map(who), ...KINDS]).map(kind => [kind, hits.filter(x => x.kind === kind)]).filter(([, list]) => list.length)
}
