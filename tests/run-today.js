// node tests/run-today.js [-v]: how hard the app says to go. Whatever else is true, it never says go hard while an
// injury isn't marked healed, or after a long run of days without rest. All entries are made up.
import { check, done, newPhone } from './phone.js'
import { S, load, save, saveMany } from '../js/store.js'
import { ENERGY, SLEEP } from '../js/vocab.js'
import { loadPlan } from '../js/loadplan.js'
import { nextBlade } from '../js/samurai.js'
import { suggestion, takeItEasy } from '../js/today.js'
import { daysAgo, today } from '../js/util.js'

globalThis.document = { addEventListener() {}, querySelector: () => null, createElement: () => ({ setAttribute() {} }), body: { append() {} } }
globalThis.addEventListener = () => {}
const stats = await import('../js/views/stats.js')
const { planLine } = await import('../js/views/loadplan.js')
const { nextUp } = await import('../js/views/growth.js')
const { campPanel, samuraiCard } = await import('../js/views/samurai.js')
const { powerPage } = await import('../js/views/power.js')

const cls = ago => ({ id: 's' + ago, kind: 'session', date: daysAgo(ago), type: 'Gi', minutes: 60, rpe: 5, drilled: [] })
const hurt = (severity, more) => ({ id: 'hurt', kind: 'injury', bodyPart: 'Shoulder', side: 'R', severity, startDate: daysAgo(9), endDate: '', ...more })
const every2 = Array.from({ length: 20 }, (_, i) => cls(1 + i * 2)), sameDay = Array.from({ length: 5 }, (_, i) => cls(7 + i * 7))
const usual = [...new Map([...every2, ...sameDay].map(s => [s.id, s])).values()]
// n days in a row up to yesterday, after five weeks of every other day.
const inARow = n => [...Array.from({ length: n }, (_, i) => cls(i + 1)), ...Array.from({ length: 16 }, (_, i) => cls(n + 2 + i * 2))]
const says = async (recs, settings = {}) => { newPhone(); await load(); if (recs.length) await saveMany(recs); await save({ ...S.settings, ...settings }); return suggestion() }
const feeling = (sleep, energy) => ({ checkin: { date: today(), sleep, energy } })
const hard = s => /hard if/i.test(s.title + s.why)

// ---------- With an injury ----------
check('healthy and rested: go hard is still an answer', hard(await says(usual)))
for (const [n, name] of [[1, 'mild'], [2, 'moderate'], [3, 'severe']]) {
  const all = []
  for (const sleep of ['', ...Object.keys(SLEEP)]) for (const energy of ['', ...Object.keys(ENERGY)]) for (const recs of [usual, [cls(3)], []]) all.push(await says([...recs, hurt(n)], feeling(sleep, energy)))
  check(`a ${name} injury never gets go hard, however you slept`, all.length === 48 && !all.some(hard))
  if (n > 1) check(`and past mild it’s light at most: ${name}`, all.every(s => ['light', 'rest'].includes(s.kind)))
}
let s = await says([...usual, hurt(2)], feeling('good', 'high'))
check('it says what’s wrong, not that you slept well', s.kind === 'light' && /right shoulder isn’t marked healed/.test(s.why) && !/good sleep|high energy/.test(s.why))
s = await says([...usual, hurt(1)]); check('a mild one says to train around it', s.title === 'Train around your right shoulder')
check('a spot with no name is your injury', /your injury/.test((await says([...usual, hurt(2, { bodyPart: 'Other', side: '' })])).why))
s = await says([...usual.filter(x => x.id !== 's1'), { ...cls(1), sleep: 'poor', energy: 'low' }]); check('how you slept before your last class isn’t told as last night', /poor sleep at your last class/.test(s.why))
check('once it’s marked healed, it’s over', hard(await says([...usual, hurt(3, { endDate: daysAgo(1) })])))

// ---------- Days in a row ----------
for (let n = 7; n <= 40; n++) if (hard(await says(inARow(n)))) check(`${n} days in a row is no day to go hard`, false)
check('nine days in a row still says rest', (await says(inARow(9))).kind === 'rest' && (await says(inARow(20))).kind === 'rest')
s = await says([...Array.from({ length: 8 }, (_, i) => cls(i + 1)), ...Array.from({ length: 12 }, (_, i) => cls(i + 10)), cls(23), cls(28)])
check('and if you often do that, class is fine but not flat out', s.kind === 'class' && /8 days in a row/.test(s.why))
check('new to the app counts too', (await says(Array.from({ length: 8 }, (_, i) => cls(i + 1)))).kind === 'rest')
check('so does a race with little logged', (await says([cls(3)], { races: [{ id: 'r', date: daysAgo(-2), distance: '10K', name: '' }] })).kind === 'light')

// ---------- Everywhere else that says how much ----------
await says([...usual, hurt(3)])
check('no room for more sessions while something hurts', loadPlan().mode === 'hurt' && !/Room for/.test(planLine()) && loadPlan(daysAgo(-7)).mode === 'hurt')
check('and no classes to chase', takeItEasy() && !/a full week\./.test(stats.view()))
check('rest for an injury isn’t called plenty', !/done plenty/.test(nextUp()) && /Let these wait/.test(nextUp()))

// The six weeks before a competition ask for hard rounds, but never while something hurts.
const comp = { name: 'Made-up Open', date: daysAgo(-38) }, camp = async (...more) => { await says([...usual, ...more]); await save({ ...S.profile, tournaments: [{ id: 'comp', ...comp }] }); return samuraiCard() + campPanel(S.profile.tournaments[0]) }
check('six weeks out is the time for hard rounds', /put the hard rounds in now/.test(await camp()))
let page = await camp(hurt(1)); check('unless something isn’t healed', !/put the hard rounds in now|Hard rounds belong here/.test(page) && /Your right shoulder isn’t marked healed, so leave the hard rounds/.test(page))
await saveMany([{ id: 'q', kind: 'seq', name: 'Test sequence', role: 'Top', nodes: [{ id: 'n', who: 'me', techId: 'arm-drag' }] }])
check('and what you bring to class is light too', /flow through it, light/.test(nextBlade().text))
await says([...usual, hurt(3)]); check('resting an injury isn’t told you’ve done plenty', /Today is for resting/.test(powerPage()) && !/done plenty/.test(powerPage()))
done()
