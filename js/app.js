// ElMoyaFitnessApp: boot, navigation and the one click handler that drives every button.
import { S, load, onChange, onSaveFailed, refresh } from './store.js'
import { UI } from './ui.js'
import { BELT_LOOK } from './vocab.js'
import { $, toast, today } from './util.js'
import { currentRank } from './model.js'
import { weeksOnTarget } from './analysis.js'
import { wearing } from './samurai.js'
import * as overview from './views/overview.js'
import * as journal from './views/journal.js'
import * as rolls from './views/rolls.js'
import * as matchups from './views/matchups.js'
import * as sequences from './views/sequences.js'
import * as gameplan from './views/gameplan.js'
import * as skills from './views/skills.js'
import * as library from './views/library.js'
import * as sim from './views/sim.js'
import * as study from './views/study.js'
import * as resources from './views/resources.js'
import * as compete from './views/compete.js'
import * as stats from './views/stats.js'
import * as injuries from './views/injuries.js'
import * as athlete from './views/athlete.js'
import * as review from './views/review.js'
import * as goals from './views/goals.js'
import * as garmin from './views/garmin.js'
import * as thoughts from './views/thoughts.js'
import * as rounds from './views/rounds.js'
import * as hub from './views/hub.js'
import * as questions from './views/questions.js'
import * as opponents from './views/opponents.js'
import * as fighter from './views/fighter.js'
import * as growth from './views/growth.js'
import * as posmap from './views/posmap.js'
import * as focus from './views/focus.js'
import * as daily from './views/today.js'
import * as loadplan from './views/loadplan.js'
import * as samurai from './views/samurai.js'
import * as recap from './views/recap.js'
import * as power from './views/power.js'
import * as coach from './views/coach.js'
import * as recall from './views/recall.js'

const VIEWS = {
  overview: ['Home', overview],
  recall: ['What you drilled', recall],
  journal: ['Calendar', journal],
  rolls: ['Rolls', rolls],
  matchups: ['Matchups', matchups],
  review: ['Week in review', review],
  thoughts: ['Thoughts', thoughts],
  sequences: ['Sequences', sequences],
  focus: ['Focus', focus],
  gameplan: ['My game', gameplan],
  skills: ['Skill tree', skills],
  library: ['Library', library],
  sim: ['Live roll', sim],
  resources: ['Resources', resources],
  study: ['Study', study],
  athlete: ['Fighter', athlete],
  stats: ['Stats', stats],
  injuries: ['Injuries', injuries],
  compete: ['Compete', compete],
}

// Four sections on the bottom bar around one + button. A section has at most three tabs, and each tab
// lists the screens that open from inside it. Those get a Back button instead of a tab of their own.
// Icons are simple 24px line drawings, so they follow the theme's text color.
const SECTIONS = {
  home: { label: 'Home', tabs: { overview: ['recall'] }, icon: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>' },
  journal: { label: 'Journal', tabs: { journal: ['review'], rolls: ['matchups'], thoughts: [] }, icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
  // What to work on now, the game you've built, and everything there is to look up.
  learn: { label: 'Learn', tabs: { focus: ['sim', 'study'], gameplan: ['sequences', 'skills'], library: ['resources'] }, icon: '<path d="M4 19V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14"/><path d="M9 7h7"/>' },
  you: { label: 'You', tabs: { athlete: ['injuries', 'compete'], stats: [] }, icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>' },
}
const tabOf = view => { for (const s of Object.values(SECTIONS)) for (const [tab, inside] of Object.entries(s.tabs)) if (tab === view || inside.includes(view)) return tab }
const sectionOf = view => Object.keys(SECTIONS).find(k => tabOf(view) in SECTIONS[k].tabs)
const lastIn = {}
let trail = [] // the screens Back steps through

const actions = Object.assign(
  {
    tab: el => { UI.view = el.dataset.view; UI.sub[UI.view] = ''; scrollTo(0, 0) },
    // Home cards and tiles open their screen at the sub-screen they summarize.
    goto: el => { UI.view = el.dataset.view; UI.sub[UI.view] = el.dataset.anchor || ''; scrollTo(0, 0) },
    // Tapping the section you're in goes back to its first screen, like any iPhone tab bar.
    section: el => {
      const key = el.dataset.section, first = Object.keys(SECTIONS[key].tabs)[0]
      if (sectionOf(UI.view) === key) UI.sub = {}
      UI.view = sectionOf(UI.view) === key ? first : lastIn[key] || first
      trail = [UI.view]
      scrollTo(0, 0)
    },
    back: () => { UI.view = trail.at(-2) || tabOf(UI.view); scrollTo(0, 0) },
  },
  ...Object.values(VIEWS).map(([, view]) => view.actions),
  goals.actions,
  garmin.actions,
  rounds.actions,
  posmap.actions,
  hub.actions,
  questions.actions,
  opponents.actions,
  daily.actions,
  loadplan.actions,
  fighter.actions,
  growth.actions,
  samurai.actions,
  recap.actions,
  power.actions,
  coach.actions,
)

let shownView
function render() {
  // A tab starts a new trail, except a move or position page in the Library, which leads back to where you tapped it.
  if (UI.view === tabOf(UI.view) && !(UI.view === 'library' && UI.sub.library?.length)) trail = [UI.view]
  else if (trail.at(-2) === UI.view) trail.pop()
  else if (trail.at(-1) !== UI.view) trail.push(UI.view)
  renderHeader()
  const [, view] = VIEWS[UI.view]
  const app = $('#app')
  app.innerHTML = backButton() + view.view()
  view.mount?.(app)
  // A new screen eases in; re-renders of the same screen (after a save or a tap) don't.
  if (shownView && shownView !== UI.view && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    app.animate?.([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.32,.72,0,1)' })
  shownView = UI.view
}

// Back to where you came from. A screen that is showing one of its own sub-screens has its own way back.
function backButton() {
  if (UI.view === tabOf(UI.view) || UI.sub[UI.view]) return ''
  return `<button class="btn sm ghost back" data-act="back">‹ ${VIEWS[trail.at(-2) || tabOf(UI.view)][0]}</button>`
}

// Light/dark and the color theme. Mirrored to localStorage so index.html can paint them before the journal loads,
// and the status bar color follows the header.
function applyLook() {
  const root = document.documentElement, { theme, finish } = S.settings, palette = wearing()
  if (theme) root.dataset.theme = theme
  else delete root.dataset.theme
  root.dataset.palette = palette
  if (finish === 'matte') root.dataset.finish = finish
  else delete root.dataset.finish
  try { localStorage.setItem('bjj-look', JSON.stringify({ theme, palette, finish })) } catch {}
  const probe = document.body.appendChild(document.createElement('i'))
  probe.style.color = 'var(--chrome)'
  $('meta[name="theme-color"]').content = getComputedStyle(probe).color
  probe.remove()
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyLook)

// The header is your belt: its color follows your rank, and the tape on the bar
// shows how many of the last 4 weeks you hit your weekly session target.
function renderHeader() {
  const look = S.profile.promotions.length ? BELT_LOOK[currentRank().belt] : null
  applyLook()
  const root = document.documentElement.style
  for (const [token, key] of [['--belt', 'belt'], ['--belt-ink', 'ink'], ['--bar', 'bar']]) {
    if (look) root.setProperty(token, look[key])
    else root.removeProperty(token)
  }
  const current = sectionOf(UI.view)
  lastIn[current] = UI.view
  document.documentElement.style.setProperty('--top-h', $('.top').offsetHeight + 'px')
  const buttons = Object.entries(SECTIONS).map(([key, s]) =>
    `<button data-act="section" data-section="${key}" ${key === current ? 'aria-current="page"' : ''}>
      <svg viewBox="0 0 24 24" aria-hidden="true">${s.icon}</svg><span>${s.label}</span></button>`)
  buttons.splice(2, 0, '<button class="plus" data-act="log" aria-label="Log something"><span aria-hidden="true">+</span></button>')
  $('#bottombar').innerHTML = `<div class="bottombar-inner">${buttons.join('')}</div>`
  const tabs = Object.keys(SECTIONS[current].tabs)
  $('#subnav').hidden = tabs.length < 2
  $('#subnav').innerHTML = `<div class="subnav-inner">${tabs.map(key =>
    `<button data-act="tab" data-view="${key}" ${key === tabOf(UI.view) ? 'aria-current="page"' : ''}>${VIEWS[key][0]}</button>`).join('')}</div>`
  const weeks = weeksOnTarget(), hits = weeks.filter(Boolean).length, target = S.settings.weeklyTarget || 3
  $('#rankbar').innerHTML = weeks.map(on => `<span class="stripe ${on ? 'on' : ''}"></span>`).join('')
  $('#rankbar').setAttribute('aria-label', `${hits} of the last 4 weeks at your target of ${target} sessions. Open training load.`)
  $('#rank-label').innerHTML = `${hits} of last 4 weeks<br>at ${target}+ sessions`
}

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]')
  const action = el && actions[el.dataset.act]
  if (!action) return
  if (el.closest('#grew')) growth.hideGrowth()
  if (await action(el) !== false) render()
})

// Chart marks and pieces of the room are drawings that act as buttons, so the keyboard opens them too.
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[role="button"][data-act]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })) }
})

async function boot() {
  try {
    await load()
  } catch {
    $('#app').innerHTML = '<div class="empty-state"><h2>Storage is turned off</h2><p>This browser isn’t letting the journal save. On iPhone, turn off Private Browsing, or add the app to your Home Screen.</p></div>'
    return
  }
  // Logging something shows what it added to your fighter; the first look only takes note.
  growth.watchGrowth()
  onChange(growth.watchGrowth)
  onChange(render)
  // The way into a mode waits for a form to close first.
  onChange(samurai.greet)
  $('#sheet').addEventListener('close', samurai.greet)
  // So does the moment you reach a new form.
  onChange(power.greet)
  $('#sheet').addEventListener('close', power.greet)
  // Opened again the next morning, the app is often still on yesterday's screen.
  let shownOn = today()
  document.addEventListener('visibilitychange', () => { if (!document.hidden && shownOn !== today()) { shownOn = today(); refresh(); render(); samurai.greet() } })
  onSaveFailed(() => toast('Not saved. Your phone may be out of space. Free some up and try again.'))
  render()
  samurai.greet()
  power.greet()
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // When an update finishes installing, reload once so it shows right away.
    const hadController = !!navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !document.querySelector('#sheet').open) location.reload() })
    navigator.serviceWorker.register('sw.js').catch(() => {})
  }
}

boot()
