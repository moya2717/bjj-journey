// Your profile, the first screen under You: your fighter, how they grow, and your records. Training load
// and running are drawn here too, and open from Stats.
import { allRecords, eraseEverything, removeMany, S, save, saveMany, saveProfile, saveSettings } from '../store.js'
import { UI } from '../ui.js'
import { BELT_LOOK, PALETTES, RANKS } from '../vocab.js'
import { $, byDateAsc, esc, fmtDate, fmtMonthY, hrs, isoDate, newId, plural, span, sum, toast, today, weekStart } from '../util.js'
import { field, selectEl, armDelete, openSheet, radioChips } from '../sheet.js'
import { ageDivision, currentRank, logMode, rankName } from '../model.js'
import { stackedBars } from '../charts.js'
import { figure, subHead, subOf } from './hub.js'
import { explain } from './skills.js'
import { bjjLevel, skillTree } from '../skills.js'
import { fighterCard, mountFighter } from './fighter.js'
import { gearList, lastGrowth, mapPanel, nextUp } from './growth.js'
import { exportBackup, importBackup } from '../backup.js'
import { hasThoughts, saveThoughts } from '../thoughts.js'
import { exampleRecords } from '../examples.js'
import { previewImport } from './importing.js'
import { garminButton, undoButton, wireGarmin } from './garmin.js'
import { addPhotos, hydratePhotos, photoURL, removePhotos } from '../photos.js'
import { activeInjuries } from '../body.js'
import { goalsPanel } from './goals.js'
import { openKnown } from './baseline.js'
import { goalStatus } from '../goals.js'
import { latest } from '../recap.js'
import { racesList } from './today.js'
import { planPanel } from './loadplan.js'
import { modeKey, modeName, pickTheme, samurai, wearing } from '../samurai.js'
import { mask } from './masks.js'
import { modePicker } from './samurai.js'
import { mount as mountPower, powerPage } from './power.js'
import { feats, won } from '../power.js'
import { LOAD_TYPES, distIn, loadAll, distUnit, fmtClock, fmtDist, loadMonths, loadTrend, loadWeeks, output, paceOf, runStats, runs } from '../load.js'

// Your fighter leads, then what grew, what grows next and your game map. Records and settings sit below.
export function view() {
  const sub = SUBS[subOf('athlete')]
  if (sub) return `${subHead(sub[0], 'Fighter')}<div class="stat-grid">${sub[1]()}</div>`
  return `${fighterCard()}<div class="you-grid">${lastGrowth()}${nextUp()}${mapPanel()}${records()}</div>`
}

// One line per record, each opening its own screen.
function records() {
  const P = S.profile, rank = currentRank(), year = latest(), hurt = activeInjuries().length, last = S.settings.lastBackup, tree = skillTree()
  const row = (label, value, data, cls = '') => `<li><button class="${cls}" ${data}><span>${label}</span><span class="muted">${value}</span><span aria-hidden="true">›</span></button></li>`
  const sub = k => `data-act="open-sub" data-sub="${k}"`, go = v => `data-act="goto" data-view="${v}" data-anchor=""`
  return `<section class="panel records" aria-labelledby="rec-h"><h2 id="rec-h">Records</h2><ul>
    ${row('Achievements', `${won().length} of ${feats().length}`, sub('power'))}
    ${row('Skill tree', `Level ${bjjLevel().level}, ${plural(tree.lit, 'move')}`, go('skills'))}
    ${row('Belt history', P.promotions.length ? `${esc(rankName(rank))}${rank.since ? `, ${span(rank.since)}` : ''}` : 'Add your belt', sub('belts'))}
    ${row('Competitions', P.tournaments.length ? `${sum(P.tournaments, 'wins')} won, ${sum(P.tournaments, 'losses')} lost` : 'Add one', go('compete'))}
    ${row('Challenges', S.goal.length ? `${S.goal.filter(g => goalStatus(g).state === 'done').length} of ${S.goal.length} done` : 'Set one', sub('goals'))}
    ${year ? row('Year in the dojo', year, `data-act="recap" data-year="${year}"`) : ''}
    ${row('Injuries', hurt ? `${hurt} active` : 'None active', go('injuries'))}
    ${row('About you', P.createdAt ? esc(P.gym || 'Tale of the tape') : 'Set up your profile', sub('about'))}
    ${row('Settings and backups', last ? `Backed up ${fmtDate(last)}` : 'No backup yet', sub('settings'), last ? '' : 'warn')}
  </ul></section>`
}

const SUBS = {
  power: ['Power level', () => powerPage()],
  gear: ['Everything you can earn', () => gearList() + `<div class="wide">${explain()}</div>`],
  about: ['About you', () => aboutPanel()],
  belts: ['Belt history', () => rankPanel(S.profile)],
  goals: ['Challenges', () => goalsPanel()],
  settings: ['Settings and backups', () => dataPanel()],
}

// Up is good unless lower is better (pace).
const delta = (now, before, lowerIsBetter) => now == null || before == null || now === before ? ''
  : `<span class="${(lowerIsBetter ? now < before : now > before) ? 'delta-up' : 'delta-down'}" aria-hidden="true">${now > before ? '▲' : '▼'}</span>`
const signedPct = x => x == null ? '—' : (x > 0 ? '+' : '') + Math.round(x * 100) + '%'

// ---------- Training load ----------

// This week by kind of training. Load is the one number that adds up; the rest sits beside it.
function weekTable() {
  const o = output(isoDate(weekStart(new Date())), today()), row = k => `<td>${hrs(k.minutes)}</td><td>${k.calories ? k.calories.toLocaleString() : '—'}</td><td>${k.heart || '—'}</td><td>${k.load.toLocaleString()}</td>`
  if (!o.n) return '<p class="muted">Nothing logged yet this week.</p>'
  return `<div class="table-scroll"><table class="fit week-out"><thead><tr><th scope="col" class="l">This week</th><th scope="col">Hours</th><th scope="col">Calories</th><th scope="col">Avg bpm</th><th scope="col">Load</th></tr></thead>
    <tbody>${o.kinds.map(k => `<tr><td class="l">${esc(k.name)} <span class="muted">× ${k.n}</span></td>${row(k)}</tr>`).join('')}<tr class="total"><td class="l">Total</td>${row(o)}</tr></tbody></table></div>
    ${o.counted < o.n ? `<p class="small muted">Calories and heart rate come from Garmin, and ${o.counted ? `${o.counted} of ${plural(o.n, 'session')} have them` : 'no session this week has them yet'}.</p>` : ''}`
}

export function loadPanel() {
  if (!S.session.length && !S.activity.length) return `<section class="panel wide" id="load"><h2>Training load</h2><p class="muted">Log classes, runs and lifts. What it all adds up to, by activity, shows up here.</p></section>`
  const by = UI.loadBy || 'week', all = loadAll(), t = loadTrend(), periods = by === 'week' ? loadWeeks(8) : loadMonths(6), [mat, run, lift, other] = periods.at(-1).minutes
  const types = all ? LOAD_TYPES : LOAD_TYPES.slice(0, 1)
  return `<section class="panel wide" id="load">
    <h2>Training load</h2>${weekTable()}${planPanel()}
    <div class="history-head" style="margin-top:18px"><h3>Over time</h3><div class="seg" role="group" aria-label="Show load by">${['week', 'month'].map(k => `<button data-act="load-by" data-by="${k}" aria-pressed="${by === k}">By ${k}</button>`).join('')}</div></div>
    <div class="seg load-view" role="group" aria-label="What counts as load">${[['all', 'All training'], ['', 'BJJ only']].map(([k, l]) => `<button data-act="load-view" data-k="${k}" aria-pressed="${all === !!k}">${l}</button>`).join('')}</div>
    <div class="figures tight">
      ${figure(t.now, 'load this week')}
      ${figure(Math.round(t.avg), 'weekly average, last 4 weeks')}
      ${figure(`${signedPct(t.wow)} ${delta(t.last, t.before)}`, 'last week vs the one before')}
    </div>
    ${stackedBars(periods.map(p => ({ label: p.label, counts: p.load.slice(0, types.length) })), types, { what: all ? 'Training load' : 'BJJ training load', by, classes: ['l0', 'l1', 'l2', 'l3'] })}
    ${all ? `<p class="key" aria-hidden="true">${LOAD_TYPES.map((g, i) => `<span><i class="l${i}"></i>${g}</span>`).join('')}</p>` : ''}
    <p class="small muted" style="margin-top:8px">This ${by}: ${hrs(mat)} hrs on the mat, ${hrs(run)} hrs running, ${hrs(lift)} hrs lifting, ${hrs(other)} hrs other.</p>
    <details class="explain"><summary>How load is counted</summary><p class="small muted">Each session counts once: minutes × effort on a 1–10 scale, so a 90-minute class at 6 is 540. Effort is the one you tapped. Without a tap it comes from Garmin’s heart rate against your own highest, and without that a class counts as 6, an open mat 7, a private 5, drilling 4, competition 9 and other training 5. A lift never goes by heart rate, because a hard set barely shows in the average. Calories and heart rate sit beside the load and aren’t added to it: they measure the same work, so adding them would count a session twice.</p><p class="small muted">Your usual week is the average of your best three of the last four. Most weeks aim for 90 to 110% of it, and every fourth for 60 to 85%. Past 130% is a jump to rest from. These are common coaching rules, not medical advice: no formula can predict an injury, so pain and poor sleep count for more than the number.</p></details>
  </section>`
}

// ---------- Running ----------

export function runsPanel() {
  const r = runStats(), u = r.unit
  const head = `<div class="history-head"><h2>Running</h2><button class="btn sm" data-act="new-run">Log a run</button></div>`
  if (!r.n) return `<section class="panel wide" id="runs">${head}<p class="muted">Log runs with distance and time. Your weekly and monthly distance and longest run show up here.</p>${racesList()}</section>`
  const recent = runs().slice(-4).reverse()
  return `<section class="panel wide" id="runs">${head}
    <div class="figures tight">
      ${figure(`${fmtDist(r.week.dist)}<small> ${u}</small>`, `this week, ${hrs(r.week.minutes)} hrs`)}
      ${figure(`${fmtDist(r.month.dist)}<small> ${u}</small>`, `this month, ${plural(r.month.n, 'run')}`)}
      ${r.longest ? figure(`${fmtDist(distIn(r.longest, u))}<small> ${u}</small>`, `longest run, ${fmtDate(r.longest.date)}`) : ''}
    </div>
    <h3 style="margin-top:12px">Distance per week</h3>${stackedBars(r.weeks, [u], { what: `Run distance in ${u}`, by: 'week', classes: ['l1'] })}
    <h3 style="margin-top:14px">Recent runs</h3>
    <ul class="list run-list">${recent.map(a => `<li><button class="run-row" data-act="edit-activity" data-id="${a.id}" aria-label="Edit run on ${esc(fmtDate(a.date))}">
      <span class="run-date">${fmtDate(a.date)}</span>
      <span>${a.distance ? `${fmtDist(+a.distance)} ${esc(a.unit || 'mi')}` : '—'}</span><span>${+a.minutes ? fmtClock(+a.minutes) : '—'}</span>
      <span class="muted">${paceOf(+a.minutes, +a.distance) ? fmtClock(paceOf(+a.minutes, +a.distance)) + '/' + esc(a.unit || 'mi') : ''}</span></button></li>`).join('')}</ul>
    ${racesList()}
  </section>`
}

export function mount(root) {
  mountFighter(root)
  mountPower(root)
  hydratePhotos(root)
  $('#dist-unit')?.addEventListener('change', e => saveSettings({ distUnit: e.target.value }))
  $('#theme')?.addEventListener('change', e => saveSettings({ theme: e.target.value }))
  // A new color or finish cross-fades in, unless you'd rather skip motion. Quick taps all save the last one picked.
  let look = {}
  $('#look-picker')?.addEventListener('click', e => {
    const b = e.target.closest('[data-palette],[data-pick-finish]')
    if (!b) return
    look = { ...look, ...(b.dataset.pickFinish ? { finish: b.dataset.pickFinish } : pickTheme(b.dataset.palette)) }
    const pick = () => saveSettings({ ...look })
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(pick).ready.catch(() => {}) // skipped if you tap again mid-fade
    else pick()
  })
  $('#ashigaru')?.addEventListener('change', e => saveSettings({ ashigaru: !!e.target.value, ...(e.target.value ? { palette: 'ashigaru' } : {}) }))
  $('#one-by-one')?.addEventListener('change', e => saveSettings({ askOneByOne: !!e.target.value }))
  $('#log-mode')?.addEventListener('change', e => saveSettings({ logMode: e.target.value }))
  $('#weekly-target')?.addEventListener('change', e => saveSettings({ weeklyTarget: Math.max(1, Math.min(14, parseInt(e.target.value, 10) || 3)) }))
  $('#import-file')?.addEventListener('change', async e => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const n = await importBackup(file)
      if (!n.found) { toast('That file has no journal entries.'); return }
      openSheet('Backup restored', `
        <p>${n.records ? `<strong>${plural(n.records, 'entry', 'entries')}</strong> came from the backup.` : 'Your phone already had everything in that backup.'} Anything newer on this phone was kept.</p>
        ${n.merged ? `<p>${plural(n.merged, 'Garmin entry', 'Garmin entries')} matched something you had logged, so each pair is now one entry.</p>` : ''}
        ${n.check.length ? `<p>These days have a class you logged and a Garmin one you wrote in. Both were kept, so take a look: <strong>${n.check.map(fmtDate).join(', ')}</strong>.</p>` : ''}
        <button type="button" class="btn ghost" data-act="known-list" data-close>See the moves you know</button>`)
    } catch { toast('Couldn’t restore that file. Nothing you had was removed.') }
  })
  wireGarmin(root)
  $('#other-app-file')?.addEventListener('change', async e => {
    const files = [...e.target.files]
    e.target.value = ''
    if (files.length) previewImport(files)
  })
}

// ---------- About you ----------

function aboutPanel() {
  const P = S.profile, rank = currentRank(), medals = place => P.tournaments.filter(t => t.place === place).length
  const won = [['Gold', 'gold'], ['Silver', 'silver'], ['Bronze', 'bronze']].filter(([k]) => medals(k))
  return `<section class="panel wide about">
    <div class="about-head">${P.photo ? `<button class="avatar" data-act="view-photo" data-id="${P.photo}" aria-label="Open profile photo"><img data-photo="${P.photo}" alt=""></button>` : ''}
      <div><h2>${esc(P.name || 'Your name')}</h2>${P.gym || P.team ? `<p class="muted">${esc([P.gym, P.team].filter(Boolean).join(' · '))}</p>` : ''}</div>
      <button class="btn sm ghost" data-act="edit-profile">${P.createdAt ? 'Edit' : 'Set up'}</button></div>
    ${P.goal ? `<p class="profile-goal">“${esc(P.goal)}”</p>` : ''}
    ${taleOfTheTape(P, rank, S.session.filter(s => !rank.since || s.date >= rank.since))}
    ${won.length ? `<div class="fc-medals">${won.map(([k, c]) => `<span class="medal ${c}">${medals(k)} × ${k}</span>`).join('')}</div>` : ''}
  </section>`
}

// Like the stat comparison before a fight: only what you've filled in.
function taleOfTheTape(P, rank, sinceRank) {
  const age = ageDivision(P.birthday)
  const rows = [
    ['Age', age && `${age.age} · ${age.label}`],
    ['Height', P.height], ['Weight', [P.weight, P.weightClass].filter(Boolean).join(' · ')],
    ['Plays', P.game], ['Coach', P.coach],
    ['Training since', P.startDate && `${fmtMonthY(P.startDate)} · ${span(P.startDate)}`],
    ['At this rank', rank.since && `${span(rank.since)} · ${plural(sinceRank.length, 'session')}, ${hrs(sum(sinceRank, 'minutes'))} hrs`],
  ].filter(([, v]) => v)
  return `<div class="tape">
    ${rows.length ? `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
    ${rows.length < 4 ? `<p class="small muted">Add your birthday, weight, height and coach to fill this in.</p>` : ''}</div>`
}

function rankPanel(P) {
  const promotions = [...P.promotions].sort(byDateAsc).reverse()
  return `<section class="panel"><div class="history-head"><h2 style="margin:0">Rank history</h2><button class="btn sm ghost" data-act="new-promo">Add promotion</button></div>
    ${promotions.length ? `<ol class="rank-line">${promotions.map((p, i) => {
      const look = BELT_LOOK[p.belt] || BELT_LOOK.White
      return `<li class="${i === 0 ? 'current' : ''}">
        <span class="mini-belt" style="background:${look.belt}" aria-hidden="true"><span style="background:${look.bar}">${'<i></i>'.repeat(Math.min(4, +p.stripes || 0))}</span></span>
        <div class="what"><strong>${esc(rankName(p))}</strong><span class="small muted">${fmtMonthY(p.date)}${promotions[i + 1] ? ` · after ${span(promotions[i + 1].date, p.date)}` : ''}${i === 0 ? ' · current' : ''}</span>
          ${p.note ? `<p class="small muted">${esc(p.note)}</p>` : ''}</div>
        <button class="mini" data-act="edit-promo" data-id="${p.id}">Edit</button></li>`
    }).join('')}</ol>` : '<p class="muted small" style="margin-top:8px">Add each belt and stripe with its date. Your header and fighter card take your belt color, and time at each rank shows here.</p>'}
  </section>`
}


const GAMES = ['Gi', 'No-gi', 'Both']

function profileForm() {
  const P = S.profile, rank = currentRank(), isNew = !P.createdAt
  let newPhoto = null
  // Your name and belt come first. Setting up, the rest waits folded.
  const rest = html => isNew ? `<details class="more"><summary>More about you <span class="hint">academy, birthday, weight, goal</span></summary><div>${html}</div></details>` : html
  openSheet(P.createdAt ? 'Edit profile' : 'Set up your profile', `
    <div class="fighter-id"><span class="avatar" id="pf-avatar">${P.photo ? '<img alt="" id="pf-img">' : ''}</span>
      <label class="btn sm ghost file-btn">${P.photo ? 'Change photo' : 'Add a photo'}<input type="file" id="pf-file" accept="image/*"></label></div>
    ${field('Name', `<input type="text" name="name" id="pf-name" value="${esc(P.name)}" placeholder="What your training partners call you">`)}
    <fieldset><legend>Current rank</legend><div class="grid3">
      ${field('Belt', selectEl('belt', RANKS, rank.belt, 'id="pf-belt"'))}
      ${field('Stripes', selectEl('stripes', ['0', '1', '2', '3', '4'], String(rank.stripes), 'id="pf-stripes"'))}
      ${field('Since', `<input type="date" name="since" id="pf-since" value="${esc(rank.since || today())}">`)}
    </div><p class="hint">Changing your belt or stripes here adds a promotion to your history.</p></fieldset>
    ${rest(`
    <div class="grid2">
      ${field('Academy', `<input type="text" name="gym" id="pf-gym" value="${esc(P.gym)}" placeholder="Where you train">`)}
      ${field('Team or affiliation', `<input type="text" name="team" id="pf-team" value="${esc(P.team || '')}" placeholder="Association your gym belongs to">`)}
    </div>
    <div class="grid2">
      ${field('Coach', `<input type="text" name="coach" id="pf-coach" value="${esc(P.coach || '')}" placeholder="Head instructor">`)}
      ${field('Started training', `<input type="date" name="startDate" id="pf-start" value="${esc(P.startDate)}">`)}
    </div>
    <div class="grid3">
      ${field('Birthday', `<input type="date" name="birthday" id="pf-bday" value="${esc(P.birthday || '')}">`)}
      ${field('Body weight', `<input type="text" name="weight" id="pf-weight" value="${esc(P.weight || '')}" placeholder="170 lb">`)}
      ${field('Height', `<input type="text" name="height" id="pf-height" value="${esc(P.height || '')}" placeholder="5 ft 10">`)}
    </div>
    <div class="grid2">
      ${field('Weight class', `<input type="text" name="weightClass" id="pf-class" value="${esc(P.weightClass || '')}" placeholder="Medium heavy">`)}
      <fieldset><legend>You train</legend>${radioChips('game', GAMES, P.game || '')}</fieldset>
    </div>
    ${field('Long-term goal', `<textarea name="goal" id="pf-goal" rows="2" placeholder="Earn my purple belt and compete at Pans">${esc(P.goal || '')}</textarea>`)}`)}`, {
    submitLabel: isNew ? 'Save, then your moves' : 'Save profile',
    onMount: async form => {
      // A new rank starts today unless you pick another date.
      const since = form.querySelector('#pf-since')
      ;['#pf-belt', '#pf-stripes'].forEach(sel => form.querySelector(sel).addEventListener('change', () => {
        const changed = form.elements.belt.value !== rank.belt || +form.elements.stripes.value !== rank.stripes
        since.value = changed ? today() : rank.since || today()
      }))
      if (P.photo) form.querySelector('#pf-img').src = await photoURL(P.photo)
      form.querySelector('#pf-file').addEventListener('change', e => {
        newPhoto = e.target.files[0] || null
        if (newPhoto) form.querySelector('#pf-avatar').innerHTML = `<img alt="" src="${URL.createObjectURL(newPhoto)}">`
      })
    },
    onSubmit: async fd => {
      const patch = {}
      ;['name', 'gym', 'team', 'coach', 'startDate', 'birthday', 'weight', 'height', 'weightClass', 'goal'].forEach(k => patch[k] = (fd.get(k) || '').trim())
      patch.game = fd.get('game') || ''
      if (newPhoto) {
        const [id] = await addPhotos([newPhoto])
        if (id) { if (P.photo) removePhotos([P.photo]); patch.photo = id }
      }
      const belt = fd.get('belt'), stripes = +fd.get('stripes') || 0
      if (belt !== rank.belt || stripes !== rank.stripes) {
        patch.promotions = [...S.profile.promotions, { id: newId('promo'), date: fd.get('since') || today(), belt, stripes, note: '' }]
      }
      // A new profile goes on to the moves you already know.
      if (isNew) openKnown()
      saveProfile(patch)
      toast('Profile saved')
    },
  })
}

function promotionForm(id) {
  const rank = currentRank()
  const p = id ? S.profile.promotions.find(x => x.id === id) : { date: today(), belt: rank.belt, stripes: Math.min(4, rank.stripes + (S.profile.promotions.length ? 1 : 0)), note: '' }
  if (!p) return
  openSheet(id ? 'Edit promotion' : 'Add a promotion', `
    <div class="grid3">${field('Date', `<input type="date" name="date" id="pr-date" value="${esc(p.date)}" required>`)}${field('Belt', selectEl('belt', RANKS, p.belt))}${field('Stripes', selectEl('stripes', ['0', '1', '2', '3', '4'], String(p.stripes || 0)))}</div>
    ${field('Note', `<textarea name="note" id="pr-note" rows="2" placeholder="Who promoted you, what you’d been working on, how it felt">${esc(p.note)}</textarea>`)}
    <p class="form-error" id="form-error"></p>`, {
    submitLabel: id ? 'Save changes' : 'Add promotion',
    onDelete: id ? () => saveProfile({ promotions: S.profile.promotions.filter(x => x.id !== id) }) : null,
    onSubmit: fd => {
      if (!fd.get('date')) { $('#form-error').textContent = 'Add the date of the promotion.'; return false }
      const rec = { ...p, id: id || newId('promo'), date: fd.get('date'), belt: fd.get('belt'), stripes: +fd.get('stripes') || 0, note: fd.get('note').trim() }
      saveProfile({ promotions: id ? S.profile.promotions.map(x => x.id === id ? rec : x) : [...S.profile.promotions, rec] })
      toast(id ? 'Promotion saved' : 'Congratulations. Promotion added')
    },
  })
}
// ---------- Settings and data ----------

function dataPanel() {
  const last = S.settings.lastBackup, finish = S.settings.finish === 'matte' ? 'matte' : 'neon', hasExamples = allRecords().some(r => r.example)
  const swatch = ([key, name]) => `<button type="button" class="theme-sw" data-palette="${key}" ${finish === 'matte' ? 'data-finish="matte" ' : ''}role="radio" aria-checked="${key === wearing()}"><span class="sw-card"><i></i><i></i>${mask(key)}</span><span class="sw-name">${name}</span></button>`
  return `<section class="panel wide"><h2>Settings and backups</h2>
    <div class="settings-list">
      <label class="setting"><span>When you log something <span class="hint">The questions lead you through the same form, and you can save at any point</span></span>${selectEl('', [{ value: '1', label: 'One question at a time' }, { value: '', label: 'The whole form' }], S.settings.askOneByOne === false ? '' : '1', 'id="one-by-one"')}</label>
      <label class="setting"><span>Whole form <span class="hint">Simple keeps it to your rounds and a note; Detailed opens everything</span></span>${selectEl('', [{ value: 'simple', label: 'Simple' }, { value: 'detailed', label: 'Detailed' }], logMode(), 'id="log-mode"')}</label>
      <label class="setting"><span>Weekly session target</span><input type="number" id="weekly-target" min="1" max="14" inputmode="numeric" value="${esc(S.settings.weeklyTarget || 3)}"></label>
      <label class="setting"><span>Run distances in</span>${selectEl('', [{ value: 'mi', label: 'Miles' }, { value: 'km', label: 'Kilometers' }], distUnit(), 'id="dist-unit"')}</label>
      <label class="setting"><span>Regular training <span class="hint">Ashigaru Mode leads Home with your week. ${modeName()} takes over six weeks before a competition</span></span>${selectEl('', [{ value: '1', label: 'Ashigaru Mode' }, { value: '', label: 'Plain Home' }], S.settings.ashigaru ? '1' : '', 'id="ashigaru"')}</label>
      <div class="setting mode-setting"><span>Before a competition <span class="hint">The same six weeks, with the look and the words you pick</span></span>${modePicker()}</div>
      <label class="setting"><span>Look</span>${selectEl('', [{ value: '', label: 'Match my phone' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }], S.settings.theme || '', 'id="theme"')}</label>
      <div class="setting theme-setting" id="look-picker"><span id="palettes-label">Theme <span class="hint">Neon glows; Matte is calmer and easier to read in bright light.${samurai() ? ` ${modeName()} wears ${PALETTES.find(([key]) => key === modeKey())[1]} until ${esc(samurai().t.name)} is over, then your own theme comes back. Pick another to wear that instead.` : ''}</span></span>
        <div class="seg" role="group" aria-label="Finish">${[['neon', 'Neon'], ['matte', 'Matte']].map(([k, label]) => `<button type="button" data-pick-finish="${k}" aria-pressed="${k === finish}">${label}</button>`).join('')}</div>
        <div class="theme-sws" id="palettes" role="radiogroup" aria-labelledby="palettes-label">${PALETTES.map(swatch).join('')}</div></div>
    </div>
    <p class="small muted" style="margin-top:10px;max-width:70ch">Your journal lives only on this device and works without internet. Nobody else can see it. Back it up now and then: on iPhone, choose “Save to Files” so it lands in iCloud Drive. ${last ? `Last backup: ${fmtDate(last)}.` : '<strong>No backup yet.</strong>'}</p>
    <div class="data-actions">
      <button class="btn sm" data-act="export">Back up now</button>
      <label class="btn ghost sm file-btn">Restore from a backup<input type="file" id="import-file" accept="application/json,.json,.zip,application/zip"></label>
      ${garminButton()}
      ${undoButton()}
      <label class="btn ghost sm file-btn">Import from another app<input type="file" id="other-app-file" multiple accept=".csv,.tsv,.txt,.json,.zip,text/csv,application/json,application/zip"></label>
      ${hasThoughts() ? '<button class="btn ghost sm" data-act="save-thoughts">Save old thoughts as text</button>' : ''}
      ${hasExamples ? '<button class="btn ghost sm" data-act="remove-examples">Remove example entries</button>' : '<button class="btn ghost sm" data-act="load-examples">Load example entries</button>'}
      <button class="btn danger sm" data-act="clear-all">Delete everything</button>
    </div>
  </section>`
}
export const actions = {
  'edit-profile': () => profileForm(),
  'load-by': el => { UI.loadBy = el.dataset.by },
  'load-view': el => { saveSettings({ loadView: el.dataset.k }) },
  'new-promo': () => promotionForm(),
  'edit-promo': el => promotionForm(el.dataset.id),
  'export': async () => { try { if (await exportBackup()) toast('Backup ready') } catch { toast('Couldn’t make the backup. Try again.') } },
  'save-thoughts': async () => { try { await saveThoughts() } catch { toast('Couldn’t open sharing. Try again.') } },
  'load-examples': async () => { await saveMany(exampleRecords()); toast('Example entries added. Remove them here when you’re ready.') },
  // Returning false keeps the button on screen so the second tap can confirm.
  'remove-examples': async el => {
    if (!armDelete(el, () => {})) return false
    await removeMany(allRecords().filter(r => r.example))
    toast('Example entries removed')
  },
  'clear-all': async el => {
    if (!armDelete(el, () => {})) return false
    await eraseEverything()
    toast('Everything deleted')
  },
}
