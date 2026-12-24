import { S } from '../store.js'
import { ACTIVITY_TYPES, BELTS, FEELS, POSITIONS } from '../vocab.js'
import { byDateDesc, dayPart, daysAgo, esc, fmtDate, hrs, monthLabel, pct, plural, rate, sum, topKeys } from '../util.js'
import { areaCounts, bodyInsights, monthlySeries, moveTrends, problemTrends, weeklyStreak } from '../analysis.js'
import { butterfly, heatmap, lineChart, spark, sparkBars, stackedBars, trendLine } from '../charts.js'
import { UI } from '../ui.js'
import { currentRank, landedIds, partnerNames, sparred } from '../model.js'
import { LOAD_TYPES, fmtDist, loadTrend, loadWeeks, runStats } from '../load.js'
import { loadPlan } from '../loadplan.js'
import { THRESHOLDS, skillTree } from '../skills.js'
import { takeItEasy } from '../today.js'
import { gear } from '../gear.js'
import { more, subHead, subOf, tile } from './hub.js'
import { planLine } from './loadplan.js'
import { loadPanel, runsPanel } from './athlete.js'
import { QUESTIONS, gameTiles, reviewRow } from './questions.js'
import { movesPanel as yourMoves } from './coach.js'
import { roundMonths, roundSpots, rounds, spotName, spotTrend } from '../rounds.js'

// Your output week by week, your totals, the moves you land and three questions about your game. A tap on a
// week or a move opens what's behind it. Everything else is under More stats, a tile per panel.
export function view() {
  const sub = SUBS[subOf('stats')] || QUESTIONS[subOf('stats')]
  if (subOf('stats') === 'advanced') return `<h1 class="sr">Stats</h1>${subHead('More stats', 'Stats')}${moreStats()}`
  if (sub) return `<h1 class="sr">Stats</h1>${subHead(sub[0], 'Stats')}<div class="stat-grid">${sub[1]()}</div>`
  return `<h1 class="sr">Stats</h1>${weeksPanel()}
    <div class="dojo-tiles out-tiles">${statTile('load')}${statTile('runs')}</div>
    ${bestMoves()}
    <h2 class="section-title">Your game, last 60 days</h2>
    <div class="dojo-tiles">${gameTiles()}</div>
    <button class="dojo-row" data-act="open-sub" data-sub="advanced"><span><b>More stats</b><span class="small muted">Rolls, matchups, energy and sleep, trends and the rest</span></span><span aria-hidden="true">›</span></button>`
}

// ---------- Twelve weeks of training ----------

const WEEKS = 12
function weeksPanel() {
  const weeks = loadWeeks(WEEKS), at = UI.week == null ? WEEKS - 1 : UI.week, full = gear().weeks.n, row = weeklyStreak(), total = sum(S.session, 'minutes')
  const used = LOAD_TYPES.map((name, t) => ({ name, t })).filter(({ t }) => weeks.some(w => w.minutes[t]))
  if (!S.session.length && !S.activity.length) return '<section class="panel"><h2>Your training, week by week</h2><p class="muted">Log a class, a run or a lift. Every week becomes a bar here, and a tap opens what was in it.</p></section>'
  return `<section class="panel weeks" aria-labelledby="weeks-h"><h2 id="weeks-h">Hours a week</h2>
    ${stackedBars(weeks.map(w => ({ label: w.label, counts: used.map(({ t }) => Math.round(w.minutes[t] / 6) / 10) })), used.map(u => u.name), { what: 'Hours trained', by: 'week', classes: used.map(u => 'l' + u.t), h: 170, pick: { act: 'week', at } })}
    <p class="key" aria-hidden="true">${used.map(u => `<span><i class="l${u.t}"></i>${u.name}</span>`).join('')}</p>
    ${weekDetail(weeks[at], at === WEEKS - 1, weeks.slice(Math.max(0, at - 4), at))}
    <div class="figures tight totals">
      <div class="figure"><div class="big">${S.session.length}</div><div class="lbl">${S.session.length === 1 ? 'class' : 'classes'}</div></div>
      <div class="figure"><div class="big">${hrs(total)}</div><div class="lbl">mat hours</div></div>
      <div class="figure"><div class="big">${full}</div><div class="lbl">full weeks${row > 1 ? `, ${row} in a row` : ''}</div></div>
    </div></section>`
}

// What was in a week, how it compared, and for this week, what's left to do or to leave alone.
function weekDetail(w, now, before) {
  const inWeek = x => x.date >= w.from && x.date <= w.to, list = [...S.session, ...S.activity].filter(inWeek).sort(byDateDesc)
  const classes = S.session.filter(inWeek).length, target = S.settings.weeklyTarget || 3, usual = before.length > 3 ? sum(before, 'all') / before.length : 0, plan = loadPlan()
  const compared = !usual || !w.all ? '' : Math.abs(w.all / usual - 1) < .1 ? 'About the same load as the four weeks before.' : `${pct(Math.abs(w.all / usual - 1))} ${w.all > usual ? 'more' : 'less'} load than the four weeks before.`
  const ahead = plan.known && ['over', 'high'].includes(plan.state) ? planLine(plan)
    : classes < target && takeItEasy() ? 'No need to reach your target this week.'
    : classes >= target ? 'You’ve reached your target. Anything more is up to you.' : `${plural(target - classes, 'more class', 'more classes')} ${target - classes === 1 ? 'makes' : 'make'} it a full week.`
  const what = x => x.kind === 'session' ? [x.type || 'Class', (x.focus || []).join(', ')] : [x.type === 'Strength training' ? 'Lifting' : x.type, x.distance ? `${fmtDist(+x.distance)} ${x.unit || 'mi'}` : '']
  return `<div class="week-detail" aria-live="polite"><p class="side-head"><b>${now ? 'This week' : `${fmtDate(w.from)} to ${fmtDate(w.to)}`}</b><span class="small muted">${plural(list.length, 'session')}, ${hrs(sum(w.minutes, x => x))} hrs</span></p>
    <p class="small">${now ? ahead : `${classes >= target ? 'A full week. ' : ''}${compared || (list.length ? '' : 'Nothing logged. Weeks off are part of it.')}`}</p>
    <ul class="list">${more('week' + w.from, list, 5, x => { const [name, extra] = what(x); return `<li><button class="move-row-btn" data-act="edit-${x.kind}" data-id="${x.id}"><span>${esc(name)}<span class="small muted">${esc([fmtDate(x.date), extra].filter(Boolean).join(' · '))}</span></span><b>${x.minutes ? `${x.minutes} min` : ''}</b></button></li>` })}</ul></div>`
}

// ---------- The moves you land most ----------

function bestMoves() {
  const top = moveTrends(12).topLanded, max = Math.max(1, ...top.map(x => x.n))
  if (!top.length) return '<section class="panel"><h2>Moves you land</h2><p class="small muted">Add the moves you used when you log a roll. The ones you land most show up here.</p></section>'
  return `<section class="panel best" aria-labelledby="best-h"><h2 id="best-h">Moves you land</h2>${top.map(({ tech, n }) => { const open = UI.move === tech.id, node = skillTree().byId[tech.id]
    return `<div class="best-move"><button class="bar-row" data-act="best-move" data-k="${esc(tech.id)}" aria-expanded="${open}"><span>${esc(tech.name)}</span><span class="meter t${node.tier}"><span style="width:${n / max * 100}%"></span></span><span class="n">${n}</span></button>${open ? moveDetail(node) : ''}</div>` }).join('')}
    <p class="small muted">Bars take the color each move has reached: white, blue, purple, brown, then black.</p></section>`
}

function moveDetail(node) {
  const landed = sparred().filter(r => landedIds(r).includes(node.id)).sort(byDateDesc), step = Object.entries(THRESHOLDS).find(([, need]) => node.wins < need)
  const on = topKeys(landed.reduce((c, r) => { if (r.level && r.level !== 'Unknown') c[r.level] = (c[r.level] || 0) + 1; return c }, {}), 5).sort((a, b) => BELTS.indexOf(b) - BELTS.indexOf(a))
  return `<div class="best-detail"><p class="small">Last landed ${fmtDate(landed[0].date)}${on.length ? `, on ${on.map(b => b.toLowerCase()).join(', ').replace(/, ([^,]+)$/, ' and $1')} belts` : ''}.
    ${step ? `<b>Land it ${plural(step[1] - node.wins, 'more time')}</b> to turn it ${step[0].toLowerCase()}.` : 'It’s black already, as far as a move goes.'}${node.caught ? ` Partners have caught you with it ${plural(node.caught, 'time')}.` : ''}</p>
    <button class="card-link" data-act="st-move" data-id="${esc(node.id)}">Open the move</button></div>`
}

// A tile per panel.
function moreStats() {
  const group = (title, tiles) => `<h2 class="section-title">${title}</h2><div class="dojo-tiles">${tiles}</div>`
  return group('Training', ['months', 'time', 'other'].map(k => statTile(k)).join(''))
    + group('Rolls', ['games', 'success', 'moves', 'attention', 'areas', 'problems', 'body'].map(k => statTile(k)).join(''))
    + group('Partners and more', tile('', 'Matchups', partnerNames().length, 'partners logged', { view: 'matchups' })
      + tile('belts', 'Belt history', S.profile.promotions.length ? esc(currentRank().belt) : '—', 'time at each rank', { view: 'athlete' }))
    + `<div class="section-title"></div>${reviewRow()}`
}

// [label, () => [big number, short line, sparkline points, class]]
// Sparkline points are { label, v, text }: what a tap on one bar says. Only roll rates are ever missing.
const pts = (list, v, text = String) => list.map(x => ({ label: x.label, v: v(x), text: v(x) == null ? 'no rolls' : text(v(x)) }))
const TILES = {
  load: ['Training load', () => { const t = loadTrend(); return [t.now.toLocaleString(), t.ratio == null ? 'this week so far' : `${pct(t.ratio)} of your 4-week average`, pts(loadWeeks(8), w => w.total, v => `load ${v}`), t.spike ? 'warn' : ''] }],
  runs: ['Running', () => { const r = runStats(); return [`${fmtDist(r.week.dist)}<small> ${r.unit}</small>`, r.n ? `this week · ${plural(r.month.n, 'run')} this month` : 'log a run', r.n ? pts(r.weeks.slice(-8), w => w.counts[0], v => `${fmtDist(v)} ${r.unit}`) : null] }],
  games: ['Positional rounds', () => { const r = rounds(daysAgo(29)), tries = sum(r, 'tries'), weak = roundSpots(daysAgo(59)).filter(s => s.tries >= 4).sort((a, b) => a.rate - b.rate)[0]; return [tries ? pct(sum(r, 'wins') / tries) : '—', weak ? 'weakest · ' + esc(spotName(weak.position, weak.side)) : tries ? 'scored, 30 days' : 'log a sparring game', pts(roundMonths(6), m => m.v, pct)] }],
  success: ['Roll success', () => { const s = monthlySeries(6), cur = s.at(-1).rate ?? s.filter(x => x.rate != null).at(-1)?.rate; return [pct(cur), 'by month', pts(s, x => x.rate, pct)] }],
  attention: ['Attention', () => { const p = attention(); return [p.length, p[0] ? esc(p[0].p) + ' most' : 'positions, 90 days'] }],
  areas: ['Problem areas', () => { const bad = areaCounts('trouble', daysAgo(59)); return [bad.length, bad[0] ? esc(bad[0][0]) + ' most' : 'nothing flagged'] }],
  moves: ['Moves in rolls', () => { const t = moveTrends(6); return [sum(t.months.at(-1).counts, x => x), t.topLanded[0] ? 'landed · ' + esc(t.topLanded[0].tech.name) : 'landed this month', pts(t.months, m => sum(m.counts, x => x), v => `${v} landed`)] }],
  body: ['Energy & sleep', () => { const f = bodyInsights().findings; return [f.length, f[0] ? esc(f[0].text) : 'no pattern yet'] }],
  time: ['Time of day', () => { const t = S.session.filter(s => s.time), best = ['Morning', 'Afternoon', 'Evening'].map(p => [p, t.filter(s => dayPart(s.time) === p).length]).sort((a, b) => b[1] - a[1])[0]; return [t.length, t.length ? `timed · mostly ${best[0].toLowerCase()}` : 'add class times'] }],
  other: ['Other training', () => { const r = S.activity.filter(a => a.date >= daysAgo(29)); return [hrs(sum(r, 'minutes')) + '<small>h</small>', 'outside BJJ, 30 days'] }],
  problems: ['Problems over time', () => { const c = problemTrends().causes, g = c.filter(t => t.state === 'growing' || t.state === 'new'); return [g.length, g[0] ? 'growing · ' + esc(g[0].label) : c.length ? 'none growing' : 'tick causes', c[0] && pts(c[0].months, m => m.v, v => `${pct(v)} broke down`)] }],
  months: ['Month by month', () => { const s = monthlySeries(6); return [s.at(-1).sessions, 'sessions this month', pts(s, x => x.sessions, v => plural(v, 'session'))] }],
}
function statTile(k) {
  const [label, f] = TILES[k], [big, small, values, cls = ''] = f()
  return tile(k, label, big, small, { spark: values?.some(p => p.v) ? sparkBars(values) : '', cls })
}

const SUBS = {
  load: ['Training load', () => loadPanel()],
  runs: ['Running', () => runsPanel()],
  games: ['Positional rounds', () => gamesPanel()],
  success: ['Roll success by month', () => { const series = monthlySeries(6); return `<section class="panel wide">${series.some(s => s.rate != null) ? lineChart(series, { w: 420, h: 170 }) : '<p class="muted">Log rolls to see this trend.</p>'}</section>` }],
  attention: ['Where your attention went', attentionPanel],
  areas: ['Strengths and trouble areas', () => areasPanel()],
  moves: ['Moves in your rolls', () => movesPanel()],
  body: ['Energy, sleep and injuries', () => bodyPanel()],
  time: ['Morning or evening?', () => timeOfDayPanel()],
  other: ['Other training', () => otherTrainingPanel()],
  problems: ['Problems over time', () => trendsPanel()],
  months: ['Month by month', () => { const series = monthlySeries(6); return `<section class="panel wide">${heatmap(26)}<div class="table-scroll" style="margin-top:14px"><table>
      <thead><tr><th scope="col">Month</th><th scope="col">Sessions</th><th scope="col">Mat hours</th><th scope="col">Rolls logged</th><th scope="col">Broke down</th><th scope="col">Success</th></tr></thead>
      <tbody>${series.slice().reverse().map(s => `<tr><td>${monthLabel(s.m)}</td><td>${s.sessions}</td><td>${hrs(s.minutes)}</td><td>${s.n}</td><td>${s.broke}</td><td>${pct(s.rate)}</td></tr>`).join('')}</tbody></table></div>
    </section>` }],
}

// Positional rounds: how often you score from each spot, this month against the one before, and over time.
function gamesPanel() {
  if (!S.round.length) return `<section class="panel wide"><h2>Positional rounds</h2><p class="muted">Positional sparring is a game from one spot: you pass, they sweep, reset when someone scores. Log the score with the + buttons and your success rate per position shows up here.</p>
    <div class="row-actions"><button class="btn" data-act="new-round">Log a positional round</button></div></section>`
  const spots = roundSpots(), trend = spotTrend(), months = roundMonths(6)
  const arrow = t => t.now == null || t.before == null || Math.abs(t.now - t.before) < 0.05 ? '' : `<span class="${t.now > t.before ? 'delta-up' : 'delta-down'}">${t.now > t.before ? '▲' : '▼'} from ${pct(t.before)}</span>`
  return `<section class="panel wide"><h2>Your success rate by month</h2>
      ${months.some(m => m.v != null) ? trendLine(months, { fmt: pct, what: 'Positional round success by month', h: 130 }) : '<p class="muted small">No rounds in the last 6 months.</p>'}
      <p class="small muted">The share of goes where you reached your goal.</p></section>
    <section class="panel wide"><h2>By position</h2><div class="stat-rows">${spots.map(s => { const t = trend(s.k), you = s.rate ?? 0, them = s.tries ? s.losses / s.tries : 0
      return `<div class="stat-row spot-row"><span>${esc(spotName(s.position, s.side))}</span><span class="meter split" aria-hidden="true"><span class="you" style="width:${you * 100}%"></span><span class="them" style="width:${them * 100}%"></span></span><b>${pct(s.rate)}</b>
        <small>${plural(s.tries, 'go', 'goes')}: you ${s.wins}, them ${s.losses}${s.tries - s.wins - s.losses ? `, ${s.tries - s.wins - s.losses} even` : ''} ${arrow(t)}</small></div>` }).join('')}</div>
      <p class="key" aria-hidden="true"><span><i class="rk-you"></i>You scored</span><span><i class="rk-them"></i>They scored</span></p>
      <p class="small muted">The arrow compares the last 30 days with the 30 before, once each has 3 goes.</p></section>`
}

export const actions = {
  'week': el => { UI.week = +el.dataset.k },
  'best-move': el => { UI.move = UI.move === el.dataset.k ? '' : el.dataset.k },
}

function attention() {
  const from = daysAgo(89), focus = {}, rolled = {}
  S.session.filter(s => s.date >= from).forEach(s => (s.focus || []).forEach(p => focus[p] = (focus[p] || 0) + 1))
  S.roll.filter(r => r.date >= from).forEach(r => rolled[r.position] = (rolled[r.position] || 0) + 1)
  return POSITIONS.map(p => ({ p, f: focus[p] || 0, r: rolled[p] || 0 })).filter(x => x.f || x.r).sort((a, b) => (b.f + b.r) - (a.f + a.r))
}

function attentionPanel() {
  const positions = attention(), maxAttention = Math.max(1, ...positions.map(x => x.f + x.r))
  return `<section class="panel wide"><h2>Last 90 days</h2>
      ${positions.length ? `<div class="bars">${positions.slice(0, 8).map(x => `<div class="bar-row"><span>${esc(x.p)}</span><div class="meter mat"><span style="width:${(x.f + x.r) / maxAttention * 100}%"></span></div><span class="n">${x.f + x.r}</span></div>`).join('')}</div>
        <p class="small muted" style="margin-top:10px">Counts session focus plus roll notes from each position.</p>` : '<p class="muted">Nothing logged in the last 90 days.</p>'}
    </section>`
}

// ---------- Strengths and trouble areas ----------

function areasPanel() {
  const from = daysAgo(59), good = areaCounts('wentWell', from), bad = areaCounts('trouble', from)
  if (!good.length && !bad.length) return `<section class="panel wide"><h2>Strengths and trouble areas</h2><p class="muted">After each class, tick what went well and what gave you trouble. Patterns show up here.</p></section>`
  const max = Math.max(1, ...[...good, ...bad].map(([, n]) => n))
  const bars = (list, cls) => list.length ? `<div class="bars">${list.slice(0, 6).map(([a, n]) => `<div class="bar-row"><span>${esc(a)}</span><div class="meter ${cls}"><span style="width:${n / max * 100}%"></span></div><span class="n">${n}</span></div>`).join('')}</div>` : '<p class="muted small">Nothing ticked yet.</p>'
  return `<section class="panel wide"><h2>Strengths and trouble areas, last 60 days</h2>
    <div class="trend-grid">
      <div><h3 style="margin-bottom:10px">Went well</h3>${bars(good, 'good')}</div>
      <div><h3 style="margin-bottom:10px">Gave you trouble</h3>${bars(bad, '')}</div>
    </div>
    <p class="small muted" style="margin-top:10px">Counts the sessions where you ticked each area. An area on both lists is one you’re actively working through.</p>
  </section>`
}

// ---------- Moves landed and caught by, by type ----------

function movesPanel() {
  const t = moveTrends(12)
  if (!t.landed && !t.caught) return `<section class="panel wide"><h2>Moves in your rolls</h2><p class="muted">Add the moves you used when you log a roll, and mark each one landed or stopped. Your offense, control and defense trends show up here.</p></section>`
  const max = Math.max(1, ...[...t.topLanded, ...t.topCaught].map(x => x.n))
  const top = (list, cls, none) => list.length ? `<div class="bars">${list.map(x => `<div class="bar-row"><span>${esc(x.tech.name)}</span><div class="meter ${cls}"><span style="width:${x.n / max * 100}%"></span></div><span class="n">${x.n}</span></div>`).join('')}</div>` : `<p class="muted small">${none}</p>`
  return `${yourMoves()}<section class="panel wide" id="moves"><h2>Moves in your rolls</h2>
    <div class="trend-grid">
      <div><h3 style="margin-bottom:10px">Moves landed by month</h3>${t.months.some(m => m.counts.some(Boolean)) ? stackedBars(t.months, t.groups) : '<p class="muted small">Nothing landed in the last 12 months.</p>'}
        <p class="key" aria-hidden="true">${t.groups.map((g, i) => `<span><i class="g${i}"></i>${g}</span>`).join('')}</p></div>
      <div><h3 style="margin-bottom:10px">Landed vs caught by, per type</h3>${t.types.length ? butterfly(t.types) : '<p class="muted small">Log moves from the built-in library to see this.</p>'}</div>
      <div><h3 style="margin-bottom:10px">Most landed</h3>${top(t.topLanded, 'good', 'Nothing landed yet.')}</div>
      <div><h3 style="margin-bottom:10px">Most caught by</h3>${top(t.topCaught, '', 'Nobody has caught you with anything yet.')}</div>
    </div>
    <p class="small muted" style="margin-top:10px">Offensive is takedowns, sweeps, passes and submissions; control is control and transitions; defensive is escapes and retention. Older roll notes count their single move as landed when the roll worked.</p>
  </section>`
}

// ---------- Time of day and other training ----------

function timeOfDayPanel() {
  const timed = S.session.filter(s => s.time)
  if (!timed.length) return `<section class="panel"><h2>Morning or evening?</h2><p class="muted">Add the class time when you log. This panel then compares how your morning, afternoon and evening sessions go.</p></section>`
  const rows = ['Morning', 'Afternoon', 'Evening'].map(part => {
    const sessions = timed.filter(s => dayPart(s.time) === part)
    const ids = new Set(sessions.map(s => s.id)), rolls = S.roll.filter(r => ids.has(r.sessionId))
    const feels = sessions.filter(s => s.feel).map(s => FEELS.indexOf(s.feel) + 1)
    return { part, n: sessions.length, minutes: sum(sessions, 'minutes'), rate: rate(rolls), rolls: rolls.length, feel: feels.length ? sum(feels, x => x) / feels.length : null }
  }).filter(r => r.n)
  return `<section class="panel"><h2>Morning or evening?</h2><div class="table-scroll"><table>
    <thead><tr><th scope="col">Class time</th><th scope="col">Sessions</th><th scope="col">Mat hours</th><th scope="col">Roll success</th><th scope="col">Felt</th></tr></thead>
    <tbody>${rows.map(r => `<tr><td>${r.part}</td><td>${r.n}</td><td>${hrs(r.minutes)}</td><td>${r.rolls ? pct(r.rate) : '—'}</td><td>${r.feel ? FEELS[Math.round(r.feel) - 1] : '—'}</td></tr>`).join('')}</tbody></table></div>
    <p class="small muted" style="margin-top:10px">Morning is before noon, evening from 5 PM. ${plural(S.session.length - timed.length, 'session')} without a time aren’t counted.</p></section>`
}

// ---------- Energy, sleep and injuries ----------

function bodyPanel() {
  const { dims, findings, min } = bodyInsights()
  const used = dims.filter(d => d.tagged)
  if (!used.length) return `<section class="panel"><h2>Energy, sleep and injuries</h2><p class="muted">Tap your energy and sleep when you log training, and tag sessions you train around an injury. Once there’s enough, this panel shows whether they change how your rolls go.</p></section>`
  return `<section class="panel wide" id="body"><h2>Energy, sleep and injuries</h2>
    ${findings.length ? findings.map(f => `<div class="callout"><p class="insight">${esc(f.text)}</p><p class="small muted">${esc(f.detail)}</p></div>`).join('')
      : `<p class="muted">No clear pattern yet. A finding shows once a group has ${min.sessions}+ sessions and ${min.rolls}+ rolls on each side of the comparison, and the gap is bigger than chance would explain.</p>`}
    <div class="trend-grid" style="margin-top:14px">${used.map(d => `<div><h3 style="margin-bottom:8px">${esc(d.title)}</h3><table class="fit">
      <thead><tr><th scope="col">${esc(d.title)}</th><th scope="col">Sessions</th><th scope="col">Rolls</th><th scope="col">Broke down</th><th scope="col">Success</th></tr></thead>
      <tbody>${d.rows.map(r => `<tr><td>${esc(r.label)}</td><td>${r.sessions}</td><td>${r.rolls}</td><td>${r.rolls ? pct(r.broke / r.rolls) : '—'}</td><td>${pct(r.rate)}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>
    <p class="small muted" style="margin-top:10px">Only rolls logged with a session count. Injury-free means no injury was active in your log that day. A pattern here is a lead to test, not proof: tiredness, partners and what you were working on all move these numbers.</p>
  </section>`
}

function otherTrainingPanel() {
  const recent = S.activity.filter(a => a.date >= daysAgo(29))
  if (!S.activity.length) return `<section class="panel"><h2>Other training</h2><p class="muted">Log runs, lifting, yoga and recovery from the Journal with “Log other activity”. Totals show up here.</p></section>`
  const byType = ACTIVITY_TYPES.map(type => ({ type, minutes: sum(recent.filter(a => a.type === type), 'minutes'), n: recent.filter(a => a.type === type).length })).filter(x => x.n)
  const max = Math.max(1, ...byType.map(x => x.minutes))
  const mat = sum(S.session.filter(s => s.date >= daysAgo(29)), 'minutes'), other = sum(recent, 'minutes')
  return `<section class="panel"><h2>Other training, last 30 days</h2>
    <div class="figures">
      <div class="figure"><div class="big">${hrs(other)}</div><div class="lbl">hours outside BJJ</div></div>
      <div class="figure"><div class="big">${hrs(mat)}</div><div class="lbl">mat hours</div></div>
    </div>
    ${byType.length ? `<div class="bars" style="margin-top:12px">${byType.map(x => `<div class="bar-row"><span>${esc(x.type)}</span><div class="meter mat"><span style="width:${x.minutes / max * 100}%"></span></div><span class="n">${hrs(x.minutes)}h</span></div>`).join('')}</div>` : '<p class="muted">Nothing logged in the last 30 days.</p>'}
  </section>`
}

// ---------- Problem trends ----------

const TREND_LABEL = { fading: 'Fading', growing: 'Growing', new: 'New', steady: 'Steady', thin: 'Too few' }

function trendRows(list, describe) {
  const max = Math.max(0.01, ...list.flatMap(t => t.months.map(m => m.v || 0)))
  return list.map(t => `<div class="trend-row"><div class="lbl"><div>${esc(t.label)}</div><div class="chg">${t.state === 'thin' ? 'Too few rolls in the last 60 days to compare' : describe(t)}</div></div>${spark(t.months, max)}<span class="trend ${t.state}">${TREND_LABEL[t.state]}</span></div>`).join('')
}

function trendsPanel() {
  const { causes, spots } = problemTrends()
  if (!causes.length && !spots.length) return `<section class="panel wide"><h2>Problems over time</h2><p class="muted">When rolls go wrong, tick why. This panel then shows whether each problem is fading or growing.</p></section>`
  return `<section class="panel wide"><h2>Problems over time</h2>
    <p class="small muted" style="margin:-6px 0 14px">Bars show the last 6 months; the darkest is this month. The label compares the last 30 days with the 30 before.</p>
    <div class="trend-grid">
      <div><h3>Causes</h3><p class="small muted">Share of all logged rolls that went wrong for this reason</p>${causes.length ? trendRows(causes.slice(0, 8), t => `${pct(t.prev)} → ${pct(t.cur)} of rolls`) : '<p class="muted">No causes ticked yet.</p>'}</div>
      <div><h3>Problem spots</h3><p class="small muted">Share of rolls from that spot that went wrong</p>${trendRows(spots, t => `${pct(t.prev)} → ${pct(t.cur)} went wrong`)}</div>
    </div></section>`
}
