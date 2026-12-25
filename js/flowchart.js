// A flow chart in a lesson: numbered steps, and the arrows out of each, either because of what they do (`they`) or
// because you choose to. An arrow can lead back to an earlier step, so it's kept as steps and arrows, not as a tree.

// Arrows go by a step's number in the file, the first being 1. One that leads nowhere is left out.
export function readChart(x, { text, list, spots, moves, videos }) {
  const [at] = spots([x?.at]), steps = list(x?.steps).slice(0, 30)
  if (!at || steps.length < 2) return null
  return {
    title: text(x.title) || 'Flow chart', at,
    steps: steps.map(s => ({
      title: text(s?.title), techId: moves([s?.move])[0] || '', tip: text(s?.tip), videos: videos(s?.videos),
      next: list(s?.next).filter(a => steps[a?.to - 1]).map(a => ({ to: +a.to, they: text(a.they) })),
    })),
  }
}

// What the chart has to say as cues: when they stop this step, go there.
export const chartPart = ({ title, at, steps }) => ({
  title, video: '', at: [at], moves: [...new Set(steps.map(s => s.techId).filter(Boolean))], vs: [], chart: true,
  cues: steps.flatMap(s => s.next.filter(a => a.they).map(a => ({
    text: `${a.they}? ${steps[a.to - 1].title}`, why: ['Didn’t read the reaction', 'Didn’t know the next step'], ...(s.techId && { moves: [s.techId] }),
  }))),
})

// The chart as a tree, for Sequences, the quiz and the live roll. A step you come back to goes on with the arrows you
// haven't followed yet on the way there, so a loop ends.
export function chartNodes({ steps }) {
  const nodes = []
  const add = (who, label, parentId, techId = '', note = '') => nodes.push({ id: 'n' + (nodes.length + 1), parentId, who, label, techId, note }) && nodes.at(-1).id
  const walk = (to, parentId, used) => {
    if (nodes.length > 200) return
    const s = steps[to - 1], me = add('me', s.title, parentId, s.techId, s.tip)
    s.next.filter(a => !used.includes(a)).forEach(a => walk(a.to, a.they ? add('them', a.they, me) : me, [...used, a]))
  }
  walk(1, null, [])
  return nodes
}
