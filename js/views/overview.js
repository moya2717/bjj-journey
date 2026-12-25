// Home, in three parts: one question that leads into your log, your week, and what to bring to your next class.
// In Ashigaru Mode the class card carries your week and goes first; six weeks before a competition the
// one for Shogun, Hex, Titan or Regen Mode takes its place. Around New Year's, your year in the dojo waits above it all.
import { S, saveSettings } from '../store.js'
import { esc, hrs, isoDate, plural, toast, today, weekStart } from '../util.js'
import { fmtDist, output } from '../load.js'
import { loadPlan } from '../loadplan.js'
import { lastGarmin } from '../garmin.js'
import { empty, needsSetup, nextQuestion, skipped } from '../ask.js'
import { rangeBar, sofar } from './loadplan.js'
import { garminButton, wireGarmin } from './garmin.js'
import { noteShown } from '../bring.js'
import { bjjCard } from './today.js'
import { ashigaru, samurai } from '../samurai.js'
import { recapCard } from './recap.js'
import { ashigaruCard, samuraiCard } from './samurai.js'

export function view() {
  const mode = samurai() ? samuraiCard() : ashigaru() ? ashigaruCard() : ''
  return `<h1 class="sr">Home</h1>${needsSetup() ? setup() : ''}${recapCard()}${mode}${askCard()}${needsSetup() ? '' : empty() ? welcome() : weekCard() + (mode ? '' : bjjCard())}`
}

// One question at a time. An answer opens the right log or saves with that tap, and the next one takes its place.
function askCard() {
  const q = nextQuestion()
  if (!q) return '<section class="ask done"><h2>You’re all caught up</h2><p class="small muted">Tap + to log something else, or <button class="link small" data-act="new-thought">write a thought</button>.</p></section>'
  const button = ({ label, act, ...data }) => `<button class="btn ghost" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(label)}</button>`
  return `<section class="ask" aria-labelledby="ask-h"><h2 id="ask-h">${esc(q.text)}</h2>${q.quote ? `<p class="quote">“${esc(q.quote)}”</p>` : ''}
    <div class="ask-answers">${q.answers.map(button).join('')}</div>
    <button class="link small" data-act="ask-skip" data-key="${esc(q.key)}" data-date="${q.date || today()}">${esc(q.skip)}</button></section>`
}

// A new journal starts with who you are and what you already know. It leaves once you've done it, put it off or
// logged something, and a restored backup never sees it.
const setup = () => `<section class="ask" aria-labelledby="setup-h"><h2 id="setup-h">Set up your profile</h2>
    <p>Your belt and the moves you already know, so the app starts from your game. Skip anything, and come back any time.</p>
    <div class="ask-answers"><button class="btn" data-act="edit-profile">Set it up</button><button class="btn ghost" data-act="goto" data-view="athlete" data-anchor="settings">I have a backup</button></div>
    <button class="link small" data-act="setup-later">Not now</button></section>`

const welcome = () => `<div class="empty-state">
      <h2>Start with what you did today</h2>
      <p>Answer the question above, or bring in what Garmin already has. Your week and your next class build themselves from there.</p>
      <div class="head-actions">${garminButton()}<button class="btn ghost sm" data-act="load-examples">Load example entries</button></div>
    </div>`

// Everything you trained this week, by kind, and what it adds up to. Only what has data shows.
function weekCard() {
  const o = output(isoDate(weekStart(new Date())), today()), p = loadPlan(), target = S.settings.weeklyTarget || 3
  const total = (big, label) => big ? `<span><b>${big.toLocaleString()}</b> ${label}</span>` : ''
  const often = k => k.name === 'BJJ' ? `${k.n} of ${plural(target, 'class', 'classes')}` : plural(k.n, { Running: 'run', Lifting: 'lift', Skiing: 'day' }[k.name] || 'time')
  return `<section class="hero ${p.state === 'over' ? 'spike' : ''}" aria-labelledby="week-h">
    <div class="hero-head"><h2 class="hero-title" id="week-h">Your week</h2><button class="card-link" data-act="goto" data-view="stats" data-anchor="load">Details</button></div>
    ${o.n ? `<div class="hero-stats four">${total(hrs(o.minutes), 'hours')}${total(o.load, 'load')}${total(o.calories, 'calories')}${total(o.heart, 'avg bpm')}</div>
    <div class="hero-kinds">${o.kinds.map(k => `<span><b>${esc(k.name)}</b><span>${often(k)} · ${k.dist ? `${fmtDist(k.dist)} ${o.unit}` : `${hrs(k.minutes)} hrs`}</span></span>`).join('')}</div>` : '<p class="muted">Nothing logged yet this week.</p>'}
    <div class="hero-load">${p.known && o.n ? rangeBar(p) : ''}<span class="small">${p.known ? o.n ? sofar(p) : '' : `Compared with your usual after 3 full weeks of entries. You have ${p.weeks}.`}</span></div>
    ${lastGarmin() ? '' : `<div class="row-actions">${garminButton()}</div>`}
  </section>`
}

export function mount(root) {
  wireGarmin(root)
  if (root.querySelector('[data-bring]')) noteShown()
}

export const actions = {
  'setup-later': () => { saveSettings({ setupLater: true }); toast('It’s under You, About you') },
  // A backup you put off comes back in a week, and a class to bring back doesn't. Everything else can come back tomorrow.
  'ask-skip': ({ dataset: d }) => {
    const [what, id] = d.key.split(' ')
    saveSettings({ askSkip: skipped(d.key, d.date), ...(what === 'backup' ? { backupSnooze: today() } : what === 'recall' ? { recalled: id } : {}) })
  },
}
