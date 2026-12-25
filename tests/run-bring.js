// node tests/run-bring.js [-v]: what Home says to bring to class, how it went, and what the answer changes. All made up.
import { check, done, newPhone, pause } from './phone.js'
import { S, load, save, saveMany, upgrade } from '../js/store.js'
import { nextQuestion } from '../js/ask.js'
import { bring, broughtTo, ideas, letGo, noteShown, picks, resting, wentOptions, workOn } from '../js/bring.js'
import { focusGoal, rated } from '../js/focus.js'
import { masteryOf, techById } from '../js/model.js'
import { nextBlade } from '../js/samurai.js'
import { candidates } from '../js/scenarios.js'
import { studyNext } from '../js/studynext.js'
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
check('Home starts from the log', /^Stop the triangle/.test(FIX) && bring().text === ideas()[0].text)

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
check('and it’s still in the list', ideas().some(f => f.text === FIX) || ideas().length === 3)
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
await fresh(LOG); await save({ ...S.settings, ...workOn({ text: 'My own pick' }) }); check('what you pick goes first', bring().text === 'My own pick' && /You picked/.test(bring().why))
await save({ ...S.settings, ...workOn({ text: 'Another' }) }); check('the newest leads and the one before waits', bring().text === 'Another' && picks().map(p => p.text).join() === 'Another,My own pick')
await save({ ...S.settings, ...workOn({ text: 'My own pick' }) }); check('picking it again doesn’t double it', picks().map(p => p.text).join() === 'My own pick,Another')
const now = () => ({ createdAt: Date.now() + 5 })
await saveMany([{ ...cls(1, { text: 'My own pick', went: 'worked' }), ...now() }, { ...cls(0, { text: 'My own pick', went: 'worked' }), ...now() }]); check('worked twice, it’s done and the next one leads', bring().text === 'Another')
await save({ ...S.settings, ...letGo('Another') }); check('or you let it go', bring().text === FIX)
await fresh([{ ...cls(1, { text: 'Again', went: 'worked' }), createdAt: 5 }, { ...cls(0, { text: 'Again', went: 'worked' }), createdAt: 6 }]); await save({ ...S.settings, ...workOn({ text: 'Again' }) }); check('answers from before you picked it don’t finish it', bring().text === 'Again')
const HEEL = 'c:inside-heel-hook'
await fresh(); await save({ ...S.settings, ...workOn({ text: 'Drill heel hook', techId: HEEL }) }); check('but never a move that’s illegal for you', !!techById(HEEL) && !bring())
await fresh(LOG, focus); check('a position leads, and the move that beats you is one tap away', bring().goalId && ideas()[1].text === FIX)
await save({ ...S.settings, ...workOn(ideas()[1]) }); check('picked, it leads and keeps what it’s about', bring().text === FIX && bring().caught === TRIANGLE && bring().k === 'Closed guard|Top')

// ---------- Every screen follows it ----------
const spotted = roll(9, 'c:hip-bump-sweep', 'caughtBy', ['Closed guard', 'Top']); await save(spotted)
check('Study next opens on it', studyNext()[0].k === 'Closed guard|Top' && /what you’re working on, “Stop the triangle/.test(studyNext()[0].why))
check('so does Study', candidates()[0].id.startsWith('focus:Closed guard|Top') || candidates()[0].at?.position === 'Closed guard')

// ---------- What was set in the four old places ----------
const old = { kind: 'settings', id: 'settings_main', updatedAt: Date.now(), focus: focus.focus, nextPlan: { text: 'Plan', techId: '' }, weekFocus: { text: 'Week', set: daysAgo(2) }, gameFocus: { text: 'Gap', techId: KNEE, set: daysAgo(4) } }
await fresh([], old); check('all of it carries over, in the order Home used it', picks().map(p => p.text).join() === 'Plan,Week,Gap' && S.settings.focus.k === HALF && !('nextPlan' in S.settings) && bring().text === 'Plan')
await fresh([], { ...old, weekFocus: { text: 'Old week', set: daysAgo(30) }, nextPlan: null }); check('one that had run out is kept with your earlier focuses', picks().map(p => p.text).join() === 'Gap' && S.settings.focusLog[0].text === 'Old week')
check('settings that never had them stay as they are', JSON.stringify(upgrade({ kind: 'settings', a: 1 })) === '{"kind":"settings","a":1}' && upgrade({ kind: 'roll', focus: 2 }).focus === 2)

const comp = async () => { await fresh(exampleRecords().filter(r => r.kind === 'seq'), { samurai: { id: 't' } }); await save({ ...S.profile, tournaments: [{ id: 't', name: 'Made-up Open', date: daysAgo(-30) }] }) }
await comp(); const blade = bring(); check('close to a competition your A-game leads', blade.seqId === nextBlade().seqId)
await save({ ...S.settings, ...focus }); check('before the position you’re staying with, which waits', bring().blade && ideas().some(f => f.goalId))
await save({ ...S.settings, focus: { ...focus.focus, picks: [{ text: 'Picked before', at: +parseD(daysAgo(20)) }] } }); check('and before something you picked earlier', bring().blade)
await save({ ...S.settings, ...workOn({ text: 'Picked now' }) }); check('but what you pick during those weeks leads', bring().text === 'Picked now'); await save({ ...S.settings, focus: null })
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
