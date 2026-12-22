// The week's load range: a bar on Home, and the whole plan, by activity, in Profile → Training load.
import { S, save } from '../store.js'
import { pct, plural, toast } from '../util.js'
import { loadPlan } from '../loadplan.js'

const n = x => (Math.round(x / 10) * 10).toLocaleString()
const NAMES = ['BJJ', 'Running', 'Lifting', 'Other training']

export function rangeBar(p = loadPlan()) {
  const max = Math.max(p.limit, p.now) * 1.05, at = x => (x / max * 100).toFixed(1) + '%'
  return `<span class="range ${p.state}" role="img" aria-label="Load ${n(p.now)}. This week’s range is ${n(p.low)} to ${n(p.high)}.">
    <span class="range-zone" style="left:${at(p.low)};width:${at(p.high - p.low)}"></span><span class="range-fill" style="width:${at(p.now)}"></span></span>`
}

// One line on where the week stands.
export const planLine = (p = loadPlan()) => !p.known ? `Your load range shows up after 3 full weeks of entries. You have ${p.weeks}.`
  : p.state === 'over' ? 'Well past your usual. Rest, or keep it very light until Monday.'
  : p.state === 'high' ? 'Past the top of your range. Keep the rest of the week easy.'
  : p.left ? `Room for about ${p.left} more of your usual ${p.left === 1 ? 'session' : 'sessions'}.` : 'You’re at the top of your range. Anything more should be easy.'

const WHY = {
  build: 'Up to 10% over your usual is enough to improve and small enough to absorb.',
  light: 'This is a lighter week. After a few steady ones, this is where your body catches up.',
  back: 'Last week was light, so come back to your usual before going past it.',
  hurt: 'You have an active injury, so the range stays under your usual.',
  taper: 'You’re tapering for your race. Doing less now is what makes you fresh.',
  race: 'It’s race week. The range counts the race itself, so there’s little else to do.',
  after: 'You raced last week, so this one is for recovering.',
}

export function planPanel() {
  const p = loadPlan()
  if (!p.known) return `<div class="callout"><p>${planLine(p)} Garmin entries count, so an import can get you there today.</p></div>`
  const jumps = p.types.filter(t => t.jump)
  return `<div class="plan-load">
    <p class="plan-num"><b>${n(p.now)}</b> <span class="muted">of ${n(p.low)} to ${n(p.high)} this week</span></p>
    ${rangeBar(p)}
    <p><strong>${planLine(p)}</strong></p>
    <p class="small muted">${WHY[p.mode]}</p>
    ${p.mode === 'light' ? '<div class="row-actions"><button class="btn sm ghost" data-act="skip-light">Train as usual this week</button></div>' : ''}
    ${jumps.map(t => `<div class="callout warn"><p>${t.usual ? `<strong>${NAMES[t.t]} is at ${pct(t.now / t.usual)} of its usual week.</strong> A jump in one kind of training is what tends to cause trouble, even when the total looks fine.` : `<strong>${NAMES[t.t]} is new this month.</strong> Expect it to cost you more than the number says.`}</p></div>`).join('')}
    <div class="table-scroll"><table class="fit"><thead><tr><th scope="col" class="l">By activity</th><th scope="col">This week</th><th scope="col">Usual</th></tr></thead>
      <tbody>${p.types.filter(t => t.now || t.usual).map(t => `<tr><td class="l">${NAMES[t.t]}</td><td>${n(t.now)}</td><td>${n(t.usual)}</td></tr>`).join('')}</tbody></table></div>
  </div>`
}

// In the weekly review: what next week should look like.
export const nextRange = p => p.known ? `<p class="small muted">${p.mode === 'light' ? 'A lighter week comes next' : 'Next week'}: ${n(p.low)} to ${n(p.high)}, against your usual ${n(p.usual)}.</p>` : ''

export const actions = {
  'skip-light': () => { save({ ...S.settings, lightSkip: loadPlan().from }); toast('Back to your usual range this week') },
}
