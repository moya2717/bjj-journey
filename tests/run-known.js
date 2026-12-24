// node tests/run-known.js [-v]: your game from what you already know. What you say fills the plan but proves
// nothing, rolls take over, and backups carry it. Made-up entries.
import { check, done, newPhone, shared } from './phone.js'
import { S, load, save, saveMany } from '../js/store.js'
import { exportBackup, importBackup } from '../js/backup.js'
import { SPOTS } from '../js/known.js'
import { gamePlan, goTos, likely, tier } from '../js/gameplan.js'
import { masteryOf, techById } from '../js/model.js'
import { skillTree } from '../js/skills.js'
import { power } from '../js/power.js'
import { CATALOG_BY_ID } from '../js/catalog.js'
import { TABLE } from '../js/sim.js'
import { daysAgo } from '../js/util.js'

const say = (guard, picks) => save({ ...S.settings, goTos: { guard, picks } })
const spot = id => goTos().find(g => g.id === id)
const move = (k, id) => gamePlan().nodes[k].moves.find(m => m.id === id)
let n = 0
const roll = (k, techId, outcome) => { const [position, role] = k.split('|'); return { id: 'r' + ++n, kind: 'roll', date: daysAgo(3), position, role, result: 'worked', reasons: [], moves: [{ techId, outcome }], chain: [{ who: 'me', techId, position, role, outcome }] } }
const ALL = { standing: 'c:double-leg', guard: 'c:old-school-sweep', pass: 'c:knee-cut-pass', side: 'c:americana', mount: 'c:armbar-from-mount', back: 'c:rear-naked-choke', 'under-side': 'c:elbow-knee-escape', 'under-mount': '', 'back-taken': 'c:back-escape-to-guard' }

// ---------- The questions ----------
newPhone(); await load()
check('nothing said, nothing logged: every spot is open', goTos().length === 9 && goTos().every(g => !g.move && !g.none && !g.rolled))
check('every suggested move is in the library and belongs to that spot', SPOTS.every(s => { const k = s.k || 'Closed guard|Bottom', ids = likely(s, k); return ids.length > 1 && ids.every(id => CATALOG_BY_ID[id] && TABLE[k].some(m => m.id === id)) }))
check('every guard has attacks to tap', Object.keys(TABLE).filter(k => /guard|Riva|Spider/.test(k) && k.endsWith('Bottom')).every(k => likely(SPOTS[1], k).length > 1))
const untouched = gamePlan().gaps.map(g => g.id).join(), before = { tree: JSON.stringify(skillTree().score), lit: skillTree().lit, power: JSON.stringify(power()) }

// ---------- What you said ----------
await say('Half guard', ALL)
check('your answers are your game', goTos().filter(g => g.move).length === 8 && spot('guard').k === 'Half guard|Bottom' && spot('guard').move.id === ALL.guard)
check('said is not landed, tried or proven', Object.values(gamePlan().nodes).every(x => x.moves.every(m => !m.landed && !m.tried && tier(m) === 'seen')))
check('mastery, skill tree and power don’t move', Object.values(ALL).filter(Boolean).every(id => !masteryOf(techById(id)).level) && before.tree === JSON.stringify(skillTree().score) && before.lit === skillTree().lit && before.power === JSON.stringify(power()))
check('“I don’t have one yet” is the first gap, and says so', gamePlan().gaps[0].id === 'Mount|Bottom|escape' && gamePlan().gaps[0].why.join() === 'you said you don’t have one yet' && gamePlan().gaps[0].suggest.length > 0)
check('a spot you named still waits for a roll', gamePlan().gaps.find(g => g.id === 'Side control|Bottom|escape').level === 'untested')
await say('Half guard', { ...ALL, 'under-mount': 'c:upa-bridge-and-roll' })
check('with every answer in, a spot nobody asked about isn’t the first gap', gamePlan().gaps[0].id === 'Open guard|Top|pass' && gamePlan().gaps[0].level === 'thin')
await say('Butterfly guard', { guard: '' })
check('a guard outside the usual checks gets one', gamePlan().gaps[0].id === 'Butterfly guard|Bottom|sweep')
await say('', { guard: '' })
check('no guard yet: closed guard comes first', gamePlan().gaps[0].k === 'Closed guard|Bottom')
await say('', { 'under-side': 'c:kimura' })
check('a move from elsewhere counts there by your word', move('Side control|Bottom', 'c:kimura').said === 'escape' && gamePlan().gaps.find(g => g.id === 'Side control|Bottom|escape').level === 'untested')
await say('', { standing: 'gone' })
check('a move that no longer exists is simply not answered', !spot('standing').move)
await say('', {})
check('“Not now” changes nothing in the plan', gamePlan().gaps.map(g => g.id).join() === untouched)

// ---------- Rolls take over ----------
await say('Half guard', ALL)
await saveMany([roll('Standing|Neutral', 'c:single-leg', 'landed')])
check('one landing leaves your word standing', spot('standing').move.id === 'c:double-leg' && !spot('standing').rolled)
await saveMany([roll('Standing|Neutral', 'c:single-leg', 'landed'), roll('Closed guard|Bottom', 'c:hip-bump-sweep', 'landed'), roll('Closed guard|Bottom', 'c:hip-bump-sweep', 'landed'), roll('Mount|Top', 'c:armbar-from-mount', 'tried')])
check('two landings make it your go-to', spot('standing').move.id === 'c:single-leg' && spot('standing').rolled)
check('rolls say which guard you play', spot('guard').k === 'Closed guard|Bottom' && spot('guard').move.id === 'c:hip-bump-sweep')
check('what you logged keeps its counts', move('Mount|Top', 'c:armbar-from-mount').tried === 1 && !move('Mount|Top', 'c:armbar-from-mount').landed)
check('your answer stays kept', S.settings.goTos.picks.standing === 'c:double-leg')
await save({ id: 'c:knee-cut-pass', kind: 'tech', mastery: 2 })
check('a move you marked stays where the library files it', move('Half guard|Top', 'c:knee-cut-pass')?.known && move('Open guard|Top', 'c:knee-cut-pass')?.level === 2)

await saveMany([1, 2].map(() => ({ ...roll('Side control|Top', 'c:rear-naked-choke', 'landed'), chain: [] })))
check('a finish that doesn’t start there is neither your go-to nor a suggestion', spot('side').move.id === 'c:americana' && !likely(SPOTS[3]).includes('c:rear-naked-choke'))

// ---------- Backups ----------
await exportBackup()
const file = shared.file
newPhone(); await load()
await importBackup(file)
check('a backup brings your answers to a new phone', S.settings.goTos.guard === 'Half guard' && JSON.stringify(S.settings.goTos.picks) === JSON.stringify(ALL))
newPhone(); await load()
await save({ ...S.settings, weeklyTarget: 5 })
await exportBackup()
const older = shared.file
await say('Half guard', ALL)
await importBackup(older)
check('a backup from before the questions restores and leaves them alone', S.settings.weeklyTarget === 5 && S.settings.goTos.picks.pass === 'c:knee-cut-pass')
done()
