// node tests/run-samurai.js [-v]: the six weeks before a competition. All entries are made up.
import { check, done, newPhone } from './phone.js'
import { S, load, save, saveMany } from '../js/store.js'
import { daysAgo, isoDate, parseD, today, weekStart } from '../js/util.js'
import { MODES, PHASES, aGame, ashigaru, modeName, nextBlade, pickMode, pickTheme, runUp, samurai, startOf, wears } from '../js/samurai.js'
import { exampleRecords } from '../js/examples.js'
import { todaysFocus } from '../js/loop.js'
import { loadPlan } from '../js/loadplan.js'
import { pick } from '../js/today.js'
import { PALETTES, paletteOf } from '../js/vocab.js'
import { ARENAS } from '../js/arenas.js'
import { pickLine, yours } from '../js/lines.js'

const event = (days, more) => ({ id: 'comp', date: daysAgo(-days), name: 'Made-up Open', ...more })
const compete = (...tournaments) => save({ ...S.profile, id: 'profile_main', kind: 'profile', tournaments })
newPhone(); await load()

// When it's on.
check('no competition, no mode', !samurai() && wears('ki') === 'ki')
await compete(event(43)); check('seven weeks out it waits', !runUp() && startOf(S.profile.tournaments[0]) === daysAgo(-1))
await compete(event(42)); check('six weeks out it’s on', samurai()?.week === 1 && samurai().phase.id === 'forge' && !samurai().asked)
const walk = []; for (let d = 42; d >= 0; d--) { await compete(event(d)); walk.push([samurai().week, samurai().phase.id]) }
check('six weeks of seven days, in order', [1, 2, 3, 4, 5, 6].every(w => walk.filter(([x], i) => x === w && i < 42).length === 7) && walk.every(([w], i) => !i || w >= walk[i - 1][0]))
check('every stretch is as long as it says', PHASES.every(p => walk.slice(0, 42).filter(([, id]) => id === p.id).length === p.weeks * 7) && walk[42][1] === 'sheathe')
await compete(event(-1)); check('the day after, it’s over', !samurai())
await compete(event(80, { id: 'far' }), event(10), event(-5, { id: 'old' })); check('it’s about the next one', samurai().t.id === 'comp')
await save({ ...S.settings, races: [{ id: 'r', date: daysAgo(-20), distance: 'Half marathon', name: '' }] }); await compete(); check('a race never starts it', !samurai())

// Ashigaru Mode has the rest of the year, once you've gone in.
await compete(event(80)); check('Ashigaru Mode waits for you', !ashigaru())
await save({ ...S.settings, ashigaru: true }); check('regular training is Ashigaru Mode', ashigaru() && !samurai())
await compete(event(42)); check('Shogun Mode takes over at six weeks', !ashigaru() && samurai())
await save({ ...S.settings, samurai: { id: 'comp', off: true } }); check('leave Shogun Mode and it’s Ashigaru again', ashigaru())
await save({ ...S.settings, samurai: null }); await compete(event(-1)); check('and again the day after', ashigaru())
check('every theme is known and has its arena', PALETTES.every(([k]) => paletteOf(k) === k && ARENAS[k]))
check('Grand Prix becomes Ki, from an old backup too', paletteOf('prix') === 'ki')
check('a retired theme becomes Ashigaru', ['pink', 'black', 'violent', undefined].every(k => paletteOf(k) === 'ashigaru'))

// The theme it wears, and yours underneath.
await compete(event(20)); await save({ ...S.settings, palette: 'ki' })
check('it wears Grime over your own', wears('ki') === 'grime' && S.settings.palette === 'ki')
await save({ ...S.settings, ...pickTheme('arcade') }); check('another theme goes on and the mode stays', wears(S.settings.palette) === 'arcade' && samurai().plain)
await save({ ...S.settings, ...pickTheme('grime') }); check('back to Grime keeps your own for later', wears(S.settings.palette) === 'grime' && S.settings.palette === 'arcade')
await save({ ...S.settings, samurai: { id: 'comp', off: true } }); check('leaving brings your own back', !samurai() && runUp().off && wears(S.settings.palette) === 'arcade')
await compete(event(25, { id: 'next' })); check('leaving one doesn’t leave the next', samurai()?.t.id === 'next' && !samurai().asked)
await compete(event(-1, { id: 'next' })); check('and it’s back when the day has passed', wears(S.settings.palette) === 'arcade')
await save({ ...S.settings, ...pickTheme('grime') }); check('Grime is yours to wear any time', !samurai() && S.settings.palette === 'grime' && wears(S.settings.palette) === 'grime')

// Hex Mode and Titan Mode in its place.
check('every mode has a theme and a name for each stretch', Object.entries(MODES).every(([k, m]) => paletteOf(k) === k && m.steps.length === PHASES.length && new Set(m.steps).size === m.steps.length))
check('it’s Shogun Mode until you say otherwise', modeName() === 'Shogun Mode')
await save({ ...S.settings, palette: 'ki', samurai: null, ...pickMode('hex') }); check('picked ahead of time, it waits', modeName() === 'Hex Mode' && wears('ki') === 'ki')
await compete(event(20)); check('six weeks out it wears its own theme and words', wears('ki') === 'hex' && samurai().phase.id === 'sharpen' && samurai().phase.name === 'Bind')
await save({ ...S.settings, ...pickMode('titan') }); check('you can switch halfway, and your theme is still there', modeName() === 'Titan Mode' && wears('ki') === 'titan' && S.settings.palette === 'ki' && samurai().phase.name === 'Load')
await save({ ...S.settings, ...pickTheme('hex') }); check('picking a mode’s theme picks the mode', modeName() === 'Hex Mode' && wears('ki') === 'hex' && S.settings.palette === 'ki')
await save({ ...S.settings, ...pickTheme('arcade') }); check('any other theme leaves the mode alone', modeName() === 'Hex Mode' && wears(S.settings.palette) === 'arcade')
await compete(event(-1)); check('the day after, it’s over too', !samurai() && wears(S.settings.palette) === 'arcade')
await save({ ...S.settings, fightMode: 'gone' }); check('a mode nobody knows is Shogun', modeName() === 'Shogun Mode')
await save({ ...S.settings, fightMode: undefined, palette: 'grime' })

// Your A-game leads.
await save({ ...S.settings, samurai: null }); await compete(event(20)); check('nothing to bring without sequences', samurai() && nextBlade() === null)
await saveMany(exampleRecords().filter(r => r.kind === 'seq'))
const other = S.seq[1]; await compete(event(20, { plan: { top: other.id } }))
check('the one you picked beats the suggestion', aGame(samurai().t).find(g => g.slot === 'top').seq.id === other.id)
check('it comes first in what to bring', todaysFocus()[0].seqId === nextBlade().seqId && /land it live$/.test(todaysFocus()[0].text))
const first = nextBlade(), games = new Set(aGame(samurai().t).map(g => g.seq?.id).filter(Boolean))
await save({ id: 's1', kind: 'session', date: today(), type: 'Gi', minutes: 60, drilled: [first.techId] })
check('once you’ve worked on it, the next takes its turn', games.size < 2 || nextBlade().seqId !== first.seqId)
const ids = [...games], line = pickLine({ from: ids }); check('Live roll can keep to it', yours().some(l => ids.includes(l.id.split(':')[0])) ? ids.includes(line.id.split(':')[0]) : line === null)

// Easing off.
newPhone(); await load()
const steady = Array.from({ length: 60 }, (_, i) => ({ id: 'w' + i, kind: 'session', type: 'Gi', date: daysAgo(i + 1), minutes: 60, rpe: 6, drilled: [] })).filter((x, i) => i % 2)
await saveMany(steady)
const monday = isoDate(weekStart(new Date())), on = n => { const d = parseD(monday); d.setDate(d.getDate() + n); return isoDate(d) }
await compete({ id: 'comp', date: on(6), name: 'Made-up Open' }); check('the week of it is a light one', loadPlan(monday).mode === 'taper' && loadPlan(monday).high < loadPlan(monday).usual * .75)
await compete({ id: 'comp', date: on(20), name: 'Made-up Open' }); check('two weeks before isn’t yet', loadPlan(monday).mode !== 'taper')
await compete(event(1)); check('the day before is rest', pick(today()).kind === 'rest')
await compete(event(0)); check('and the day itself is yours', pick(today()).kind === 'race' && samurai().days === 0 && nextBlade() === null)
await compete(event(6)); check('the last week never says go hard', pick(today()).kind !== 'class')
done()
