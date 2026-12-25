// Three questions about your game, each a sub-screen of Stats, and the coaching review you can copy for Claude.
import { S } from '../store.js'
import { POSITIONS, RESULTS } from '../vocab.js'
import { byDateDesc, daysAgo, esc, fmtDate, hrs, plural, pct, posRole, rate, span, sum, toast, today, topKeys, trunc } from '../util.js'
import { whyLine } from '../why.js'
import { MOVE_OUTCOMES, allTechs, currentRank, nodePath, rankName, rollTechId, roundResults, seqById, techById } from '../model.js'
import { areaCounts, badSpots, hardestMatchup, monthlySeries, problemTrends, techStats, unpromoted, weakestStep } from '../analysis.js'
import { lineChart, sparkBars } from '../charts.js'
import { tile } from './hub.js'
import { goalStatus } from '../goals.js'
import { injuriesOf, injuryName } from '../body.js'
import { gameName } from '../rounds.js'
import { liftLines } from './lifts.js'
import { loadWeeks } from '../load.js'
import { nextRace } from '../today.js'
import { recentNotes } from '../loop.js'
import { wentOptions } from '../bring.js'

const screen = (key, body, link) => `<article class="q q-${key}">${body}${link}</article>`
export const QUESTIONS = {
  wrong: ['What keeps going wrong?', () => screen('wrong', whatGoesWrong(), '<button class="card-link" data-act="tab" data-view="rolls">All your rolls</button>')],
  next: ['What should I work on next?', () => screen('next', whatNext(), '<button class="card-link" data-act="tab" data-view="sequences">Your sequences</button>')],
  improve: ['Is my game actually improving?', () => screen('improve', isImproving(), '')],
}

export function gameTiles() {
  const { bad, groups } = badSpots(daysAgo(59)), n = nextLists(), todo = n.experiments.length + n.proven.length + n.unanswered.length + n.coachQs.length
  const v = verdictOf(), cur = rate(S.roll.filter(r => r.date >= daysAgo(29)))
  return tile('wrong', 'Going wrong', bad.length, groups[0] ? posRole(groups[0].position, groups[0].role) : bad.length === 1 ? 'roll' : 'rolls')
    + tile('next', 'Work on next', todo, todo ? 'to test or answer' : 'nothing open')
    + tile('improve', 'Improving?', pct(cur), esc(v[1]), { spark: sparkBars(monthlySeries(6).map(s => ({ label: s.label, v: s.rate, text: s.rate == null ? 'no rolls' : pct(s.rate) }))) })
}

const arrow = (now, before, lowerIsBetter) => {
  if (now == null || before == null || now === before) return ''
  const better = lowerIsBetter ? now < before : now > before
  return `<span class="${better ? 'delta-up' : 'delta-down'}" aria-hidden="true">${now > before ? '▲' : '▼'}</span>`
}

function flaggedTrouble() {
  const top = areaCounts('trouble', daysAgo(59)).slice(0, 3)
  return top.length ? `<div class="callout"><p class="small muted">Trouble you flagged after class, last 60 days</p>
    <div class="tags">${top.map(([a, n]) => `<span class="tag bad">${esc(a)} · ${n}</span>`).join('')}</div></div>` : ''
}

function whatGoesWrong() {
  const from = daysAgo(59), recent = S.roll.filter(r => r.date >= from)
  if (!recent.length && areaCounts('trouble', from).length) return flaggedTrouble() + '<p class="small muted">Log a few rolls too, to see exactly where things break down.</p>'
  if (!recent.length && recentNotes('struggled', 59).length) return noteList('struggled', 'Things you wanted to fix') + '<p class="small muted">See the same thing twice? That’s a good focus for next class.</p>'
  if (!recent.length) return '<p class="empty">After class, write down one thing to fix. Over a few weeks, the things that keep coming up show up here.</p><button class="link" data-act="new-session">Log training</button>'
  const { bad, groups } = badSpots(from)
  if (!bad.length) return `<p>All ${plural(recent.length, 'logged roll')} went your way. Either it’s going well, or the hard rounds aren’t making it into the log.</p>`
  const top = groups.slice(0, 3), max = top[0]?.weight || 1
  const causes = {}
  bad.forEach(r => (r.reasons || []).forEach(x => causes[x] = (causes[x] || 0) + 1))
  const topCauses = Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 3)
  const weak = weakestStep(from), hard = hardestMatchup(S.roll.filter(r => r.date >= daysAgo(89)))
  const nowhere = top.length ? '' : `<p>${bad.length} of ${plural(recent.length, 'roll')} didn’t go your way, and none of them say where. Add that when you log one, and the spots show up here.</p>`
  return `${nowhere}<ul class="spots">${top.map(g => {
      const why = topKeys(g.reasons, 2)
      return `<li>
        <div class="spot-head"><span class="spot-name">${posRole(g.position, g.role)}</span><span class="count">${g.n} of ${plural(g.of, 'roll')}</span></div>
        <div class="meter"><span style="width:${Math.max(8, g.weight / max * 100)}%"></span></div>
        ${why.length ? `<p class="small">Mostly ${why.map(x => esc(x.toLowerCase())).join(' and ')}</p>` : ''}
        ${g.last.what ? `<p class="quote">“${esc(trunc(g.last.what, 110))}”</p>` : ''}
      </li>`
    }).join('')}</ul>
    ${topCauses.length ? `<p class="small muted">What you noted most: ${topCauses.map(([k, v]) => `${esc(k.toLowerCase())} (${v})`).join(', ')}</p>` : ''}
    ${flaggedTrouble()}
    ${weak ? `<div class="callout"><p class="small muted">Weakest step in your sequences</p><p><strong>${esc(weak.label)}</strong> (${esc(weak.seq)}) went wrong in ${weak.broke + weak.partial} of ${weak.n} rolls.</p><div><button class="link" data-act="open-seq" data-id="${weak.seqId}">Open the sequence</button></div></div>` : ''}
    ${hard ? `<div class="callout"><p class="small muted">Hardest matchup, last 90 days</p><p>Against <strong>${esc(hard.label)}</strong> partners you’re at ${pct(hard.rate)}, against everyone else ${pct(hard.others)}.</p><div><button class="link" data-act="tab" data-view="matchups">See matchups</button></div></div>` : ''}`
}

// Your own words from recent logs, for a journal that doesn't track rolls in detail.
const noteList = (key, title) => `<p class="sub">${title}</p><ul class="list">${recentNotes(key, 59).slice(0, 3).map(s => `<li><p>${esc(s[key])}</p><p class="small muted">${fmtDate(s.date)}</p></li>`).join('')}</ul>`

function nextLists() {
  const { groups } = badSpots(daysAgo(59))
  const frequency = Object.fromEntries(groups.map(g => [g.position + '|' + (g.role || ''), g.n]))
  const spotOf = r => frequency[r.position + '|' + (r.role || '')] || 0
  return {
    experiments: S.roll.filter(r => r.tryNext && (r.tryStatus || 'open') === 'open').sort((a, b) => spotOf(b) - spotOf(a) || a.date.localeCompare(b.date)),
    proven: unpromoted(),
    unanswered: S.seq.flatMap(s => s.nodes.filter(n => n.who === 'them' && !s.nodes.some(c => c.parentId === n.id)).map(node => ({ seq: s, node }))),
    coachQs: S.session.filter(s => s.coachQ && !s.coachAsked).sort(byDateDesc),
  }
}

function whatNext() {
  const { experiments, proven, unanswered, coachQs } = nextLists()
  const behind = S.goal.map(g => ({ g, ...goalStatus(g) })).filter(x => x.state === 'behind')
  const struggling = allTechs().map(t => ({ t, ...techStats(t.id) })).filter(x => x.n >= 3 && x.rate < 0.4).sort((a, b) => a.rate - b.rate).slice(0, 2)
  if (![experiments, proven, unanswered, coachQs, behind, struggling].some(l => l.length))
    return recentNotes('worked', 59).length ? noteList('worked', 'What’s working, keep doing it')
      : '<p class="empty">Write down something that worked after each class. Your wins collect here, and as you add more detail your to-do list grows too.</p>'

  let html = ''
  const section = (title, items, render, more = '') => { if (items.length) html += `<p class="sub">${title}</p><ul class="list">${items.map(render).join('')}</ul>${more}` }
  section('Worked on the mat, not in a sequence yet', proven.slice(0, 3), r => `<li><p>${esc(r.tryNext)}</p><p class="small muted">${posRole(r.position, r.role)}, from ${fmtDate(r.date)}</p>
    <div class="row-actions"><button class="btn sm" data-act="promote" data-id="${r.id}">Add to sequence</button><button class="btn sm ghost" data-act="promote-skip" data-id="${r.id}">Don’t add</button></div></li>`)
  section('Things to test in your next rolls', experiments.slice(0, 4), r => `<li><p>${esc(r.tryNext)}</p><p class="small muted">${posRole(r.position, r.role)}, from ${fmtDate(r.date)}</p>
    <div class="row-actions"><button class="btn sm ghost" data-act="exp" data-id="${r.id}" data-status="worked">Tried it, worked</button><button class="btn sm ghost" data-act="exp" data-id="${r.id}" data-status="failed">Tried it, didn’t work</button></div></li>`,
    experiments.length > 4 ? `<p class="small muted">${experiments.length - 4} more under Journal → Rolls</p>` : '')
  section('Reactions you have no answer for', unanswered.slice(0, 3), o => `<li><p>${esc(o.node.label)}</p><p class="small muted">${esc(o.seq.name)}</p>
    <div class="row-actions"><button class="btn sm ghost" data-act="add-node" data-seq="${o.seq.id}" data-parent="${o.node.id}" data-who="me">Add your answer</button></div></li>`)
  section('Ask your coach', coachQs.slice(0, 3), s => `<li><p>${esc(s.coachQ)}</p><p class="small muted">From ${fmtDate(s.date)}</p>
    <div class="row-actions"><button class="btn sm ghost" data-act="coach-asked" data-id="${s.id}">Asked it</button></div></li>`)
  section('Challenges behind pace', behind, x => `<li><p>${esc(x.g.title)}</p><p class="small muted">${x.value} of ${x.g.target}</p></li>`, '<button class="card-link" data-act="goto" data-view="athlete" data-anchor="goals">Your challenges</button>')
  section('Moves that aren’t landing', struggling, x => `<li><p>${esc(x.t.name)}</p><p class="small muted">Landed ${x.landed || 'none'} of ${x.n} tries</p></li>`)
  return html
}

// The headline answer: comparing the last 30 days of rolls with the 30 before.
function verdictOf() {
  const a = daysAgo(29), b = daysAgo(59)
  const cur = S.roll.filter(r => r.date >= a), prev = S.roll.filter(r => r.date >= b && r.date < a)
  if (cur.length < 5 || prev.length < 5) return ['na', 'Not enough rolls logged yet to tell']
  const d = Math.round((rate(cur) - rate(prev)) * 100)
  return d >= 5 ? ['up', `Yes. Up ${d} points this month`] : d <= -5 ? ['down', `Not right now. Down ${-d} points`] : ['flat', 'Holding steady']
}

function isImproving() {
  const a = daysAgo(29), b = daysAgo(59)
  const cur = S.roll.filter(r => r.date >= a), prev = S.roll.filter(r => r.date >= b && r.date < a)
  const rc = rate(cur), rp = rate(prev)
  let verdict = verdictOf()
  const sc = S.session.filter(s => s.date >= a), sp = S.session.filter(s => s.date >= b && s.date < a)
  const bc = cur.filter(r => r.result === 'broke').length, bp = prev.filter(r => r.result === 'broke').length
  const byPosition = POSITIONS.flatMap(p => ['Top', 'Bottom', 'Neutral'].map(role => {
    const inSpot = r => r.position === p && (r.role || 'Neutral') === role
    const c = cur.filter(inSpot), q = prev.filter(inSpot)
    return c.length >= 2 && q.length >= 2 ? { p, role, c: rate(c), q: rate(q) } : null
  })).filter(Boolean).sort((x, y) => Math.abs(y.c - y.q) - Math.abs(x.c - x.q))
  const movers = problemTrends().causes.filter(t => ['fading', 'growing', 'new'].includes(t.state)).sort((x, y) => Math.abs(y.cur - y.prev) - Math.abs(x.cur - x.prev)).slice(0, 4)
  const series = monthlySeries(6)
  const noRolls = !cur.length && !prev.length
  if (noRolls && sc.length) verdict = ['na', `You showed up ${plural(sc.length, 'time')} in the last 30 days. That’s how you get better.`]
  return `<p class="verdict ${verdict[0]}">${verdict[1]}</p>
    ${verdict[0] === 'na' ? `<p class="small muted">${noRolls ? 'Log how your rolls go (one tap: worked, partly or fell apart) to see your success rate climb here.' : `The comparison needs at least 5 rolls in each of the last two 30-day windows. You have ${cur.length} and ${prev.length}.`}</p>` : ''}
    <dl class="compare">
      ${noRolls ? '' : `<dt>Roll success, prior 30 days → last 30</dt><dd>${pct(rp)} → ${pct(rc)} ${arrow(rc, rp)}</dd>
      <dt>Rolls that broke down</dt><dd>${bp} of ${prev.length} → ${bc} of ${cur.length} ${arrow(cur.length ? bc / cur.length : null, prev.length ? bp / prev.length : null, true)}</dd>`}
      <dt>Sessions</dt><dd>${sp.length} → ${sc.length} ${arrow(sc.length, sp.length)}</dd>
      <dt>Mat hours</dt><dd>${hrs(sum(sp, 'minutes'))} → ${hrs(sum(sc, 'minutes'))}</dd>
    </dl>
    ${byPosition.length ? `<p class="sub">By position</p><dl class="compare">${byPosition.slice(0, 4).map(x => `<dt>${posRole(x.p, x.role)}</dt><dd>${pct(x.q)} → ${pct(x.c)} ${arrow(x.c, x.q)}</dd>`).join('')}</dl>` : ''}
    ${movers.length ? `<p class="sub">Causes, share of rolls</p><dl class="compare">${movers.map(t => `<dt>${esc(t.label)}</dt><dd>${pct(t.prev)} → ${pct(t.cur)} ${arrow(t.cur, t.prev, true)}</dd>`).join('')}</dl>` : ''}
    ${series.some(s => s.rate != null) ? `<div><p class="sub">Monthly roll success</p>${lineChart(series, { w: 320, h: 110 })}</div>` : ''}
    ${noRolls ? '' : '<p class="small muted">A roll counts as 1 when it worked and ½ when it partly worked. Partners and what you attempt change the number, so read it alongside your notes.</p>'}`
}

// ---------- Coaching review: a prompt you paste into Claude ----------

function reviewData() {
  const from = daysAgo(59), name = id => techById(id)?.name || ''
  const rank = currentRank()
  return {
    today: today(),
    fighter: { rank: rankName(rank), timeAtRank: rank.since ? span(rank.since) : '', trainingFor: S.profile.startDate ? span(S.profile.startDate) : '', tournamentsLastYear: S.profile.tournaments.filter(t => t.date >= daysAgo(365)).map(t => ({ date: t.date, division: t.division, place: t.place, wins: t.wins, losses: t.losses, notes: trunc(t.notes, 200) })) },
    sessions: S.session.filter(s => s.date >= from).sort(byDateDesc).map(s => ({ date: s.date, time: s.time || '', type: s.type, wentWell: s.wentWell || [], trouble: s.trouble || [], minutes: s.minutes, roundsWent: roundResults(s).map(r => RESULTS[r]?.label || 'not noted'), broughtToClass: s.brought?.went ? `${s.brought.text} (${wentOptions(s.brought)[s.brought.went]})` : s.plan ? `${s.plan} (${s.planHit || 'not noted'})` : '', felt: s.feel || '', drilled: (s.drilled || []).map(name).filter(Boolean), reps: (s.reps || []).map(r => `${r.count} ${name(r.techId)}`), worked: trunc(s.worked, 300), wentWrong: trunc(s.struggled, 300), lesson: trunc(s.lesson, 200), reflection: s.reflectA ? `${s.reflectQ} ${trunc(s.reflectA, 300)}` : '', coachQuestion: s.coachQ || '', notes: trunc(s.notes, 300), energy: s.energy || '', sleep: s.sleep || '', trainingAroundInjury: injuriesOf(s).map(injuryName) })),
    injuries: S.injury.filter(i => !i.endDate || i.endDate >= from).map(i => ({ where: injuryName(i), severity: ['', 'mild', 'moderate', 'severe'][i.severity || 1], started: i.startDate, healed: i.endDate || 'still active', what: trunc(i.description, 200), trainingChanges: [...(i.mods || []), i.modNotes].filter(Boolean) })),
    rolls: S.roll.filter(r => r.date >= from).sort(byDateDesc).map(r => { const seq = seqById(r.seqId); return { date: r.date, partnerBelt: r.level, partnerSize: r.size || '', partnerStyle: r.styles || [], position: r.position, role: r.role, move: name(rollTechId(r)), movesUsed: (r.moves || []).filter(m => name(m.techId)).map(m => `${name(m.techId)} (${MOVE_OUTCOMES[m.outcome] || 'I stopped it'})`), whyMovesLanded: (r.because || []).filter(b => name(b.techId)).map(b => `${name(b.techId)}, ${b.outcome === 'landed' ? 'mine' : 'theirs'}: ${whyLine(b.outcome, b)}`), sequence: seq ? seq.name + ': ' + nodePath(seq, r.nodeId).join(' > ') : '', result: RESULTS[r.result]?.label || r.result, causes: r.reasons || [], whatHappened: trunc(r.what, 300), tryNext: r.tryNext || '', tryNextStatus: r.tryNext ? (r.tryStatus || 'open') : '' } }),
    positionalRounds: S.round.filter(g => g.date >= from).sort(byDateDesc).map(g => ({ date: g.date, game: gameName(g), from: g.position, side: g.side, myGoal: g.goal, theirGoal: g.theirGoal, goes: g.tries, iScored: g.wins, theyScored: g.losses, partnerBelt: g.level || '', movesUsed: (g.moves || []).filter(m => name(m.techId)).map(m => `${name(m.techId)} (${MOVE_OUTCOMES[m.outcome] || m.outcome})`), note: trunc(g.note, 200) })),
    totalLoadByWeek: loadWeeks(8).map(w => ({ weekOf: w.label, load: w.all, fromBJJ: w.load[0] })), nextRace: nextRace() ? { date: nextRace().date, distance: nextRace().distance } : '',
    otherTraining: S.activity.filter(a => a.date >= from).map(a => ({ date: a.date, type: a.type, minutes: a.minutes, intensity: a.intensity, effort: a.rpe || '', heartRate: a.garmin?.avgHr || '', exercises: liftLines(a), notes: trunc(a.notes, 200) })),
    challenges: S.goal.map(g => ({ title: g.title, target: g.target, progress: goalStatus(g).value, status: goalStatus(g).label })),
    sequenceGaps: S.seq.flatMap(s => s.nodes.filter(n => n.who === 'them' && !s.nodes.some(c => c.parentId === n.id)).map(n => s.name + ': ' + n.label)),
  }
}

function reviewPrompt() {
  return `You are reviewing my Brazilian jiu-jitsu training journal. Speak to me directly, like a thoughtful coach who has read every entry.

My last 60 days, as JSON:
${JSON.stringify(reviewData())}

Write three short sections:
## Patterns
3 to 5 bullets on recurring patterns, grounded in specific entries (dates, positions, causes). Note where drilling and live rolling don't line up, and how what I brought to class, energy, total training load and results relate. I get my running advice elsewhere, so treat runs as load, and mind the next race.
## Blind spots
2 or 3 bullets on what's missing from my log or contradicts itself, including matchups (partner belt, size, style) where my results drop.
## Questions to investigate
4 to 6 concrete questions I can answer in my next rolls, each with how to test it.

Keep it under 400 words. Don't invent entries. If notes mention pain or injury, suggest checking with a coach or medical professional rather than giving medical advice.`
}

export const reviewRow = () => `<button class="dojo-row" data-act="review"><span><b>Coaching review with Claude</b><span class="small muted">Copy your last 60 days with a coaching prompt</span></span><span aria-hidden="true">›</span></button>`

export const actions = {
  'review': async () => {
    const text = reviewPrompt()
    try {
      if (navigator.share) await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); toast('Copied. Paste it into Claude.') }
    } catch (e) {
      if (e.name === 'AbortError') return
      try { await navigator.clipboard.writeText(text); toast('Copied. Paste it into Claude.') } catch { toast('Couldn’t copy. Try again.') }
    }
  },
}
