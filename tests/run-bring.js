// node tests/run-bring.js [-v]: what Home says to bring to class, how it went, and what the answer changes. All made up.
import { check, done, newPhone, pause } from './phone.js'
import { S, load, save, saveMany } from '../js/store.js'
import { nextQuestion } from '../js/ask.js'
import { bring, broughtTo, noteShown, resting, wentOptions } from '../js/bring.js'
import { todaysFocus } from '../js/loop.js'
import { focusGoal, rated } from '../js/focus.js'
import { masteryOf, techById } from '../js/model.js'
import { nextBlade } from '../js/samurai.js'
import { exampleRecords } from '../js/examples.js'
import { daysAgo, parseD, today } from '../js/util.js'

const HOUR = 36e5, TRIANGLE = 'c:triangle-choke', KNEE = 'c:knee-cut-pass'
const fresh = async (recs = [], settings = {}) => { newPhone(); await load(); if (recs.length) await saveMany(recs); await save({ ...S.settings, ...settings }) }
const roll = (i, techId, outcome, at) => ({ id: 'r' + techId + i, kind: 'roll', date: daysAgo(i + 1), partner: '', level: 'Unknown', position: at[0], role: at[1], result: outcome === 'landed' ? 'worked' : 'broke', reasons: [], moves: [{ techId, outcome }], chain: [{ techId, outcome, position: at[0], role: at[1], who: 'them' }] })
// Four triangles that got through, and a few tries of your own, so there's always something next.
const LOG = [...[0, 1, 2, 3].map(i => roll(i, TRIANGLE, 'caughtBy', ['Closed guard', 'Top'])), ...[4, 5, 6].map(i => roll(i, KNEE, 'landed', ['Half guard', 'Top']))]
let n = 0
const cls = (ago, brought) => ({ id: 's' + ++n, kind: 'session', date: daysAgo(ago), type: 'Gi', minutes: 60, rpe: 5, drilled: [], ...(brought ? { brought } : {}) })
const after = async (...went) => { await fresh([...LOG, ...went.map((w, i) => cls(went.length - i, { text: FIX, caught: TRIANGLE, techId: 'c:x', went: w }))]); return bring() }

await fresh(LOG)
const FIX = bring().text
check('Home starts from the log', /^Stop the triangle/.test(FIX) && bring().text === todaysFocus()[0].text)

// ---------- What was on Home before the class ----------
noteShown(); await pause()
check('what Home shows is noted with when', S.settings.shown.length === 1 && S.settings.shown[0].text === FIX && Date.now() - S.settings.shown[0].at < HOUR)
noteShown(); await pause(); check('once, however often you look', S.settings.shown.length === 1)
check('first shown after class: nothing to ask', broughtTo(today(), 60) === null && broughtTo(daysAgo(1)) === null)
const at = (days, hours = 0) => +parseD(daysAgo(days)) + hours * HOUR
await fresh(LOG, { shown: [{ at: at(3, 8), text: 'First thing' }, { at: at(1, 20), text: 'Second thing' }, { at: Date.now() - HOUR / 2, text: 'Third thing' }] })
check('it asks about what was there then, whatever the log says now', broughtTo(daysAgo(2)).text === 'First thing' && broughtTo(daysAgo(3)).text === 'First thing' && broughtTo(daysAgo(1)).text === 'Second thing')
check('today it’s what you saw before class began', broughtTo(today(), 60).text === 'Second thing' && broughtTo(today(), 10).text === 'Third thing')
check('a class from before all that asks nothing', broughtTo(daysAgo(9)) === null)
await fresh(); check('a new journal has nothing to bring or ask', !bring() && broughtTo(today()) === null)

// ---------- What the answer changes ----------
let b = await after('worked'); check('worked once: it stays, and says so', b.text === FIX && /worked last time/.test(b.why))
b = await after('worked', 'worked'); check('worked twice in a row: the next idea leads and says why', b.text !== FIX && /“Stop the triangle choke” worked twice in a row/.test(b.why) && !!resting(FIX))
check('and it’s still in the list', todaysFocus().some(f => f.text === FIX) || todaysFocus().length === 3)
b = await after('not'); check('one bad class doesn’t throw it out', b.text === FIX && /try it again/.test(b.why))
b = await after('not', 'not'); check('nor do two', b.text === FIX && /ask your coach/.test(b.why))
b = await after('not', 'not', 'not'); check('three in a row gives it a rest', b.text !== FIX && /didn’t come off 3 times in a row/.test(b.why))
b = await after('worked', 'not', 'worked'); check('worked, missed, worked isn’t twice in a row', b.text === FIX)
b = await after('worked', 'partly'); check('partly keeps it', b.text === FIX && /partly worked/.test(b.why))
b = await after('untried'); check('not trying it says so', b.text === FIX && /didn’t get to it/.test(b.why))
b = await after('worked', 'untried', 'worked'); check('and counts neither way', b.text !== FIX)
b = await after('not', 'untried', 'not', 'untried', 'untried'); check('however often', b.text === FIX)
b = await after('', ''); check('no answer changes nothing', b.text === FIX && /beat you/.test(b.why))
await fresh([...LOG, cls(20, { text: FIX, went: 'worked' }), cls(19, { text: FIX, went: 'worked' })]); check('after two weeks it can lead again', bring().text === FIX)

// ---------- Your focus, your plan, your A-game ----------
const HALF = 'Half guard|Bottom', focus = { focus: { k: HALF, from: daysAgo(3), weeks: 3 } }
await fresh([], focus); const goal = bring()
check('an objective is answered by how much resistance', goal.goalId && Object.values(wentOptions(goal)).join() === 'Not yet,With light resistance,Against a resisting partner,Didn’t get to try it')
await saveMany([cls(1, { text: goal.text, goalId: goal.goalId, k: HALF, went: 'worked' }), { ...S.settings, ...rated(HALF, goal.goalId, 3) }])
check('against a resisting partner, the next one follows and says why', bring().text !== goal.text && bring().goalId === focusGoal().id && /resisting partner, so this is next/.test(bring().why))
await fresh(LOG, { nextPlan: { text: 'My own plan', techId: '' } }); check('your own plan goes first', bring().text === 'My own plan')
await fresh([], { nextPlan: { text: 'Drill heel hook', techId: 'c:inside-heel-hook' } }); check('but never a move that’s illegal for you', !techById('c:inside-heel-hook') || !bring())
const comp = async () => { await fresh(exampleRecords().filter(r => r.kind === 'seq'), { samurai: { id: 't' } }); await save({ ...S.profile, tournaments: [{ id: 't', name: 'Made-up Open', date: daysAgo(-30) }] }) }
await comp(); const blade = bring(); check('close to a competition your A-game leads', blade.seqId === nextBlade().seqId)
await save(cls(1, { ...blade, went: 'not' })); check('one miss keeps that piece', bring().seqId === blade.seqId && /try it again/.test(bring().why))
await save(cls(0, { ...blade, went: 'worked' })); check('working it brings the other piece', bring().seqId !== blade.seqId && /had its turn/.test(bring().why))

// ---------- On Home ----------
await fresh([{ ...cls(0), rpe: '' }]); check('a class with nothing about it gets asked about', /^How was class/.test(nextQuestion(18).text))
await fresh([{ ...cls(0, { text: FIX, went: 'worked' }), rpe: '' }]); check('but not once you said how what you brought went', !/^How was class/.test(nextQuestion(18)?.text || ''))

// ---------- What it proves ----------
const level = () => masteryOf(techById(KNEE)).level
await fresh([cls(1, { text: 'Drill Knee cut pass', techId: KNEE, went: 'worked' })]); check('getting it to work counts as drilled, never as landed', level() === 2)
await fresh([cls(1, { text: 'Drill Knee cut pass', techId: KNEE, went: 'untried' }), cls(2, { text: 'Drill Knee cut pass', techId: KNEE, went: 'not' }), cls(3, { text: 'Stop it', techId: KNEE, caught: TRIANGLE, went: 'worked' })]); check('anything else proves nothing', level() === 0)
await fresh([{ ...cls(1), plan: 'Knee cut', planHit: 'Stuck to it', planTechId: KNEE, planResult: 'landed' }]); check('an older entry’s plan still counts', level() === 3)
done()
