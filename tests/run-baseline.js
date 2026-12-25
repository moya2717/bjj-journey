// node tests/run-baseline.js [-v]: the moves you know, position by position. Which ones start where and why not, what
// your log ticks for you, and that none of it proves anything or gets lost in a backup. Made-up entries.
import { check, done, newPhone, shared } from './phone.js'
import { S, load, save, saveMany, saveProfile } from '../js/store.js'
import { exportBackup, importBackup } from '../js/backup.js'
import { choicesAt, finish, knownAt, left, shownAt, tick, totals, untick } from '../js/baseline.js'
import { verdict } from '../js/fits.js'
import { FLOW } from '../js/flow.js'
import { MAIN, gamePlan, tier } from '../js/gameplan.js'
import { masteryOf, techById } from '../js/model.js'
import { skillTree } from '../js/skills.js'
import { power } from '../js/power.js'
import { CATALOG } from '../js/catalog.js'
import { TABLE } from '../js/sim.js'
import { daysAgo } from '../js/util.js'
import { needsSetup } from '../js/ask.js'

const HALF = 'Half guard|Bottom', SIDE = 'Side control|Bottom'
let n = 0
const roll = (k, techId, outcome) => { const [position, role] = k.split('|'); return { id: 'r' + ++n, kind: 'roll', date: daysAgo(3), position, role, result: 'worked', reasons: [], moves: [{ techId, outcome }], chain: [{ who: 'me', techId, position, role, outcome }] } }
const why = (name, k) => { const t = CATALOG.find(t => t.name === name), v = verdict(t.id, k); return v.ok ? 'ok' : v.why || 'unknown' }
const proof = () => JSON.stringify([skillTree().score, skillTree().lit, power()])

// ---------- Does it start here? ----------
newPhone(); await load()
check('no move the app has from a position is ever refused there', Object.entries(FLOW).every(([id, starts]) => !techById(id) || starts.every(r => verdict(id, r.from).ok)))
check('the back from bottom half guard is real', why('Back take from half guard', HALF) === 'ok' && why('Back take from dogfight', HALF) === 'ok')
check('a kimura there is saved under its own name', techById(verdict('c:kimura', HALF).as)?.name === 'Kimura from half guard')
check('a choke from behind needs their back', /need their back/.test(why('Rear naked choke', HALF)))
check('you pass from on top', /on top of a guard/.test(why('Knee cut pass', HALF)) && /already past/.test(why('Knee cut pass', 'Mount|Top')) && /still locked/.test(why('Knee cut pass', 'Closed guard|Top')))
check('a sweep starts from guard', /starts from guard/.test(why('Scissor sweep', SIDE)) && /already on top/.test(why('Scissor sweep', 'Mount|Top')))
check('a takedown needs someone standing', /already on the ground/.test(why('Double leg', 'Mount|Top')))
check('a pairing the app just doesn’t have isn’t called wrong', why('Omoplata', 'Turtle|Bottom') === 'unknown')
await save({ id: 'mine', kind: 'tech', name: 'My sweep', type: 'Sweep', position: 'Mount' })
check('a move you added yourself is never refused', verdict('mine', 'Mount|Top').ok && !verdict('mine', SIDE).why)

// ---------- Ticking ----------
newPhone(); await load()
check('a new journal has nothing ticked and 14 positions to go through', !totals().moves && left().length === 14 && left()[0] === 'Standing|Neutral')
check('every position has moves to tick', Object.keys(TABLE).every(k => choicesAt(k).length > 1))
const before = proof(), rank = gamePlan().gaps.map(g => g.id)
await tick(HALF, 'c:old-school-sweep'); await tick(HALF, 'c:back-take-from-half-guard'); await tick(HALF, 'c:old-school-sweep')
check('ticks add up without doubles, and the position waits until you’re done with it', S.settings.knows[HALF].moves.length === 2 && knownAt(HALF).length === 2 && left().length === 14)
await untick(HALF, 'c:old-school-sweep')
check('and come off', knownAt(HALF).join() === 'c:back-take-from-half-guard')
await finish(SIDE)
check('none yet is an answer', S.settings.knows[SIDE].moves.length === 0 && !left().includes(SIDE))
const gap = id => gamePlan().gaps.find(g => g.id === id)
check('a position with none is a gap that says so', gap(SIDE + '|escape').none && gamePlan().gaps[0].id === SIDE + '|escape' && /you ticked none/.test(gap(SIDE + '|escape').why.join()))
await tick(HALF, 'c:old-school-sweep')
check('a ticked sweep still waits for a roll', gap(HALF + '|sweep').level === 'untested')
const mine = gamePlan().nodes[HALF].moves
check('ticked is in your game, never landed, tried or proven', mine.length === 2 && mine.every(m => m.known && !m.landed && !m.tried && tier(m) === 'seen' && !masteryOf(m.t).level))
check('skill tree and power don’t move', proof() === before)
await tick(SIDE, 'c:kimura')
check('what your coach showed you stays where you put it', knownAt(SIDE).includes('c:kimura') && choicesAt(SIDE).includes('c:kimura'))
await tick(SIDE, 'gone')
check('a move that no longer exists is left out', !knownAt(SIDE).includes('gone') && gamePlan().nodes[SIDE].moves.every(m => m.t))

// ---------- A journal with entries ----------
newPhone(); await load()
await saveMany([roll(HALF, 'c:old-school-sweep', 'landed'), roll(HALF, 'c:old-school-sweep', 'landed'), roll('Mount|Top', 'c:armbar-from-mount', 'tried'), roll('Mount|Bottom', 'c:triangle-choke', 'caughtBy'),
  { id: 'c:knee-cut-pass', kind: 'tech', mastery: 2 }, { ...S.settings, goTos: { guard: '', picks: { back: 'c:rear-naked-choke' } } }])
check('moves from your rolls are ticked before you start', shownAt(HALF)[0].landed === 2 && knownAt(HALF).join() === 'c:old-school-sweep' && knownAt('Mount|Top').join() === 'c:armbar-from-mount')
check('so are your go-tos and moves you marked as drilled', knownAt('Back|Top').includes('c:rear-naked-choke') && knownAt('Half guard|Top').includes('c:knee-cut-pass'))
check('a move that caught you isn’t yours', !knownAt('Mount|Bottom').length)
await saveMany([{ ...roll('Side control|Top', 'c:rear-naked-choke', 'landed'), chain: [] }])
check('an older roll’s finish isn’t ticked where it can’t start', !knownAt('Side control|Top').includes('c:rear-naked-choke'))
await tick(HALF, 'c:back-take-from-half-guard')
check('your ticks join them', knownAt(HALF).length === 2 && totals().landed === 2)
await untick('Half guard|Top', 'c:knee-cut-pass')
check('a drilled one you take off stays off', !knownAt('Half guard|Top').includes('c:knee-cut-pass'))
await saveMany([roll(HALF, 'c:back-take-from-half-guard', 'landed')])
check('a roll takes over from your word', shownAt(HALF).some(m => m.id === 'c:back-take-from-half-guard' && m.landed === 1))
check('your go-to answers are untouched', S.settings.goTos.picks.back === 'c:rear-naked-choke')

// ---------- Backups and new profiles ----------
await exportBackup()
const full = shared.file, knows = JSON.stringify(S.settings.knows)
newPhone(); await load()
check('a new journal offers to set up a profile', needsSetup())
await importBackup(full)
check('a restored journal isn’t a new one, and its moves are back', !needsSetup() && JSON.stringify(S.settings.knows) === knows && knownAt(HALF).length === 2)
newPhone(); await load()
await saveProfile({ name: 'Example' })
check('once it’s set up the offer goes away', !needsSetup())
await tick('Standing|Neutral', 'c:double-leg')
await importBackup(full)
check('ticks made before a restore are kept with the backup’s', knownAt('Standing|Neutral').includes('c:double-leg') && knownAt(HALF).includes('c:back-take-from-half-guard'))
newPhone(); await load()
await saveMany([roll(HALF, 'c:old-school-sweep', 'landed'), { ...S.settings, weeklyTarget: 5 }])
await exportBackup()
const older = shared.file
await tick(HALF, 'c:back-take-from-half-guard')
await importBackup(older)
check('a backup from before the list leaves your ticks alone', knownAt(HALF).length === 2 && S.settings.weeklyTarget === 5)
newPhone(); await load(); await importBackup(older)
check('and on a new phone it starts from its rolls', knownAt(HALF).join() === 'c:old-school-sweep' && left().length === MAIN.length)
done()
