// node tests/run-power.js [-v]: your power level comes from your log, and training more than is good for you never pays. All entries are made up.
import { readFileSync } from 'node:fs'
import { check, done, newPhone } from './phone.js'
import { S, load, removeMany, save, saveMany } from '../js/store.js'
import { ARCS, ARC_THEME, FEATS, FORMS, PAY, SOURCES, feats, power, powerOn } from '../js/power.js'
import { daysAgo, isoDate, weekStart } from '../js/util.js'
import { paletteOf } from '../js/vocab.js'

const monday = back => { const d = weekStart(new Date()); d.setDate(d.getDate() - 7 * back); return n => { const x = new Date(d); x.setDate(x.getDate() + n); return isoDate(x) } }
let id = 0
const cls = (date, more) => ({ id: 's' + ++id, kind: 'session', type: 'Gi', date, minutes: 60, ...more })
const run = (date, more) => ({ id: 'a' + ++id, kind: 'activity', type: 'Running', date, minutes: 40, distance: 5, unit: 'mi', ...more })
const roll = (date, result, more) => ({ id: 'r' + ++id, kind: 'roll', date, result, level: 'White', createdAt: id, ...more })
const wipe = async () => { await removeMany(['session', 'activity', 'roll', 'round'].flatMap(k => S[k])); await save({ ...S.profile, tournaments: [], promotions: [] }); await save({ ...S.settings, races: [], simLog: [] }) }
const total = async (...records) => { await wipe(); await saveMany(records); return power().total }
const feat = id => feats().find(f => f.id === id)
newPhone()
await load()

check('an empty log is a first spark', power().total === 0 && power().form.name === FORMS[0][0] || power().form.i === 0)
check('and has no achievements', feats().every(f => !f.got && !f.n))

const w = monday(4), week = n => Array.from({ length: n }, (_, i) => cls(w(i)))
const five = await total(...week(5)), six = await total(...week(6)), seven = await total(...week(7))
check('five days and a day off is a full week', five === 5 * PAY.day + PAY.rest)
check('a sixth day adds nothing', six === five)
check('seven days in a row is worth less than resting', seven < five)
check('a long hard class counts the same as a short one', await total(cls(w(0), { minutes: 180, rpe: 10 })) === await total(cls(w(0), { minutes: 30, rpe: 2 })))
check('and two in a day count once', await total(cls(w(0)), cls(w(0)), run(w(0))) === await total(cls(w(0))))
check('yoga on a day off keeps the day off', await total(...week(6), { ...run(w(6)), type: 'Yoga' }) === six)
check('this week’s rest waits until the week is over', await total(...[0, 1, 2].map(n => cls(daysAgo(n)))) <= 3 * PAY.day + PAY.rest)
check('a class next week doesn’t count yet', await total(cls(daysAgo(-7))) === 0)

await total(...week(5)); const before = power().total
await save(cls(monday(1)(0)))
check('weeks off take nothing away, and coming back pays', power().total === before + PAY.day + PAY.back && feat('back').got)

// The week before a race: resting is worth as much as training.
const race = { races: [{ id: 'x', date: monday(3)(5), distance: 'Half marathon', name: '' }] }
await wipe(); await save({ ...S.settings, ...race }); await saveMany([...week(5), cls(monday(3)(0))]); const eased = power().total
await saveMany([1, 2, 3, 4].map(n => cls(monday(3)(n))))
check('easing off before a race costs nothing', power().total === eased)
await wipe(); await save({ ...S.settings, ...race }); await saveMany(week(5))
check('and a day off the day before it is an achievement', feat('calm').got && feat('gun').got)

const comp = matches => ({ ...S.profile, tournaments: [{ id: 't', date: w(5), name: 'Made-up Open', place: '', matches }] })
await wipe(); await save(comp([{ result: 'Loss' }, { result: 'Loss' }])); const lost = power().total
await save(comp([{ result: 'Win', method: 'Points' }, { result: 'Win', method: 'Points' }]))
check('losing at a competition is worth as much as winning', lost === power().total && lost === PAY.comp + 2 * PAY.match)

const move = (outcome, techId = 'c:triangle-choke') => ({ moves: [{ techId, outcome }] })
check('trying a move and missing pays', await total(roll(w(0), 'broke', move('tried'))) === PAY.first)
check('landing it the first time pays more', await total(roll(w(0), 'worked', move('landed'))) === PAY.move + PAY.live)
check('being caught by it pays nothing', await total(roll(w(0), 'broke', move('caughtBy'))) === 0)
check('a better round after a rough one pays', await total(cls(w(0), { results: ['broke', 'worked'] })) - await total(cls(w(0), { results: ['worked', 'broke'] })) === PAY.up)
check('and so does writing down what went wrong', await total(roll(w(0), 'broke', { tryNext: 'Frame first' })) === PAY.note)
await total(...[0, 1, 2].map(n => roll(w(n), 'broke', move('tried'))), roll(w(3), 'worked', move('landed')))
check('a move that lands after three misses is an achievement', feat('last').got && feat('last').date === w(3))
await total(roll(w(0), 'broke', { partner: 'Sam', ...move('caughtBy') }), roll(w(1), 'worked', { partner: 'Sam', ...move('landed') }))
check('landing on someone what they caught you with is one too', feat('payback').got)

// Resting, and coming back.
await total(...[0, 1, 4, 5, 8].map(n => cls(w(n)))); check('two days off in a row count, one doesn’t', feat('down').n === 2)
await total(cls(w(0)), run(w(1), { type: 'Yoga' }), cls(w(2)), run(w(2), { type: 'Yoga' })); check('a gentle day is one with nothing hard on it', feat('gentle').n === 1)
await total(cls(monday(8)(0)), ...[0, 2, 4].map(n => cls(w(n)))); check('an easy first week back counts', feat('back').got && feat('ease').date === w(6))
await total(cls(monday(8)(0)), ...[0, 1, 2, 3].map(n => cls(w(n)))); check('a full one doesn’t', feat('back').got && !feat('ease').got)
const hurt = (startDate, endDate) => ({ id: 'i' + ++id, kind: 'injury', bodyPart: 'Knee', startDate, endDate, severity: 3 })
const plain = await total(...week(3)), had = feats().map(f => f.n).join()
await saveMany([hurt(w(0), '')]); check('being injured earns nothing', power().total === plain && feats().map(f => f.n).join() === had)
await removeMany(S.injury); await saveMany([hurt(monday(9)(0), monday(5)(0))]); const slow = feat('ease'); await removeMany(S.injury); await saveMany([hurt(monday(5)(-2), monday(5)(0))])
check('how long it took to heal makes no difference, and it adds no power', slow.got && feat('ease').date === slow.date && power().total === plain)
await removeMany(S.injury)

// Studying, and lifting. Neither pays for doing more in a day, or for a heavier bar.
const lift = (date, exercises = [], more) => ({ id: 'l' + ++id, kind: 'activity', type: 'Strength training', date, minutes: 40, exercises, ...more }), squat = weight => ({ name: 'Squat', sets: 5, reps: 5, weight })
await total(lift(w(0), [squat(100)]), lift(w(2), [squat(100)])); const easy = feats().map(f => f.n).join(), same = power().total
await total(lift(w(0), [squat(500)]), lift(w(2), [squat(900)]))
check('a heavier bar earns nothing extra', power().total === same && feats().map(f => f.n).join() === easy)
check('reps, exercises and the day off after each count', feat('reps').n === 50 && feat('rack').n === 1 && feat('friend').n === 2 && feat('set').n === 2)
await total(lift(w(0)), lift(w(1)), lift(w(2))); check('lifting day after day earns one day off, not three', feat('set').n === 1)
await total(lift(w(0), [], { rpe: 3, intensity: 'Easy' }), lift(w(3), [], { rpe: 9, intensity: 'Hard' })); check('only the easy days are light', feat('light').n === 1 && feat('heavy').n === 2)
const note = (date, ...ids) => ({ id: 'v' + ++id, kind: 'study', date, title: 'Made up', notes: ids.map(techId => ({ techId, text: 'Hips first' })) })
await total(note(w(2), 'c:triangle-choke', 'c:kimura'), roll(w(1), 'worked', move('landed', 'c:kimura')), roll(w(4), 'worked', move('landed')))
check('a move counts when it lands after you studied it, not before', feat('cast').n === 1 && feat('marginalia').n === 2 && feat('candle').date === w(2))
await wipe(); await removeMany(S.study); await save({ ...S.settings, quizLog: [{ date: w(1), score: 4, total: 5 }, { date: w(1), score: 5, total: 5 }], scenarioLog: [{ date: w(1), id: 'x', answer: 'knew' }] })
check('a quiz and a situation on one day are one study day', feat('nights').n === 1 && feat('sight').got && feat('foresight').n === 1)
const lesson = { id: 'lesson_x', kind: 'lesson', from: 'Made up', n: 0, title: 'Made up', section: 'Made up', parts: [{ title: 'One', at: [], moves: [], vs: [], cues: [{ text: 'Hips first', moves: ['c:kimura'] }] }], done: w(2) }
await saveMany([lesson, roll(w(3), 'worked', move('landed', 'c:kimura'))]); check('so do your instructor’s lessons', feat('apprentice').n === 1 && feat('cast').n === 1 && feat('nights').n === 2)
await removeMany(S.lesson); await save({ ...S.settings, quizLog: [], scenarioLog: [] })

await wipe(); await save({ ...S.profile, promotions: [{ id: 'p', date: w(0), belt: 'White', stripes: 0 }, { id: 'q', date: w(1), belt: 'White', stripes: 2 }, { id: 'r', date: w(2), belt: 'Blue', stripes: 0 }] })
check('stripes and belts add up, and starting out isn’t a promotion', power().by.big === PAY.belt + 4 * PAY.stripe && feat('exam').date === w(1))

await total(...Array.from({ length: 40 }, (_, i) => monday(i + 1)).flatMap(m => [0, 1, 3, 5].map(n => cls(m(n), { rounds: 5 }))))
const p = power()
check('forms are reached in order, each on a day', p.form.i > 3 && p.reached.length === p.form.i + 1 && p.reached.every((d, i) => d && (!i || d >= p.reached[i - 1])))
check('the parts add up to the whole', Object.values(p.by).reduce((a, b) => a + b, 0) === p.total && p.total === [...new Set(S.session.map(s => s.date))].reduce((t, d) => t + powerOn(d), 0) + p.by.rest)
check('it says what’s left', p.next.at - p.total === p.left && p.into >= 0 && p.into < 1)
check('nothing about it is stored', !Object.keys(S.settings).some(k => /power|feat|form/i.test(k)))

const drawn = readFileSync(new URL('../js/views/power.js', import.meta.url), 'utf8')
check('every achievement has an arc, a goal, a way to earn it and a drawing', Object.entries(FEATS).every(([k, [arc, name, goal, one, how]]) => ARCS[arc] && name && goal > 0 && one && how && new RegExp(`\\b${k}: '`).test(drawn)))
check('an arc that wears a theme wears one there is', Object.entries(ARC_THEME).every(([arc, theme]) => ARCS[arc] && paletteOf(theme) === theme))
check('and every source is explained', Object.keys(power().by).every(k => SOURCES[k][1]))
done()
