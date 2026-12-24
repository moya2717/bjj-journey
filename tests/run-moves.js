// node tests/run-moves.js [-v]: rounds logged as counted moves, beside older ones: what they feed, what the coach makes of
// them, and that every backup still goes both ways. All entries are made up.
import { check, done, newPhone, shared } from './phone.js'
import { S, load, save, saveMany, written } from '../js/store.js'
import { exportBackup, importBackup } from '../js/backup.js'
import { DAYS, coaching, listOf, moveTally } from '../js/coach.js'
import { usualMoves, verdictOf } from '../js/board.js'
import { fromRolls } from '../js/flow.js'
import { gamePlan } from '../js/gameplan.js'
import { todaysFocus } from '../js/loop.js'
import { landedIds, looseMoves, rollMoves, stoppedMoves, techById } from '../js/model.js'
import { suggest, usualSpots } from '../js/picker.js'
import { opponents, scout, storyOf } from '../js/rivals.js'
import { myGame, spotFor } from '../js/sim.js'
import { skillTree } from '../js/skills.js'
import { sparring } from '../js/sparring.js'
import { studyNext } from '../js/studynext.js'
import { WHY } from '../js/why.js'
import { FIXES } from '../js/fixes.js'
import { REASONS, TECH_TYPES } from '../js/vocab.js'
import { daysAgo } from '../js/util.js'

const PULL = 'c:guard-pull', KNEE = 'c:knee-cut-pass', TRI = 'c:triangle-choke', DOUBLE = 'c:double-leg', SCISSOR = 'c:scissor-sweep', GUILLOTINE = 'c:guillotine', RNC = 'c:rear-naked-choke'
const KEY = { l: 'landed', t: 'tried', c: 'caughtBy', s: 'stopped' }
// 'l knee, s double' in short: [outcome letter, move, how many]
const moves = (...list) => list.flatMap(([o, techId, n = 1]) => Array(n).fill({ techId, outcome: KEY[o] }))
let n = 0
const roll = (ago, list, more = {}) => ({ id: 'm' + n++, kind: 'roll', date: daysAgo(ago), partner: '', level: 'Unknown', position: '', role: '', result: 'partial', reasons: [], chain: [], moves: list, because: [], ...more })
const fresh = async (...recs) => { newPhone(); await load(); if (recs.length) await saveMany(recs); return recs }
const kinds = () => coaching().map(c => c.kind).join()

// ---------- What a counted move is ----------
let [r] = await fresh(roll(1, moves(['l', KNEE, 2], ['t', KNEE], ['c', TRI], ['s', DOUBLE, 2]), { partner: 'Sam' }))
check('a move they tried and you stopped isn’t yours, and didn’t beat you', !rollMoves(r).some(m => m.techId === DOUBLE) && stoppedMoves(r).length === 2)
check('landing it twice in a round is one round it landed in', landedIds(r).join() === KNEE)
const count = id => moveTally().moves.find(x => x.id === id)
check('attempts are landed and stopped together', count(KNEE).used === 3 && count(KNEE).landed === 2 && count(DOUBLE).faced === 2 && count(DOUBLE).beat === 0 && count(TRI).beat === 1)
check('the four lists', listOf('used').map(x => x.id).join() === KNEE && listOf('landed').map(x => x.id).join() === KNEE && listOf('faced').map(x => x.id).join() === [DOUBLE, TRI].join() && listOf('beat').map(x => x.id).join() === TRI)
check('a stopped move never lights your skill tree', !skillTree().byId[DOUBLE].wins && !skillTree().byId[DOUBLE].caught && skillTree().byId[KNEE].wins === 1)

// ---------- No order is ever made up ----------
check('nothing says one move followed another', !fromRolls(KNEE).some(x => x.to))
check('a move with one place to start goes there', spotFor(r, { techId: SCISSOR, outcome: 'landed' }) === 'Closed guard|Bottom' && spotFor(r, { techId: SCISSOR, outcome: 'caughtBy' }) === 'Closed guard|Top')
check('a move with several stays unplaced', spotFor(r, { techId: KNEE, outcome: 'landed' }) === null && gamePlan().unplaced.some(u => u.techId === KNEE))
check('unless you said where the round was', spotFor({ ...r, position: 'Half guard', role: 'Top' }, { techId: KNEE, outcome: 'landed' }) === 'Half guard|Top')
check('and never somewhere it can’t start', spotFor({ ...r, position: 'Mount', role: 'Top' }, { techId: SCISSOR, outcome: 'landed' }) === 'Closed guard|Bottom')
await fresh(roll(1, moves(['l', SCISSOR], ['l', RNC])))
check('the next move offered doesn’t lean on a list with no order', suggest({ pos: 'Closed guard', role: 'Bottom' }, []).includes(SCISSOR) && usualSpots().length === 0)
check('a landed sweep is on the map where it starts, going where the table says', gamePlan().nodes['Closed guard|Bottom'].mine[SCISSOR].landed === 1)

// ---------- Older rounds beside new ones ----------
const chained = { id: 'chain', kind: 'roll', date: daysAgo(3), partner: 'Sam', level: 'Blue', position: 'Half guard', role: 'Top', result: 'worked', reasons: [], chain: [{ position: 'Half guard', role: 'Top', techId: KNEE, outcome: 'landed', who: 'me' }, { position: 'Side control', role: 'Top', techId: 'c:side-control-to-mount', outcome: 'landed', who: 'me' }], moves: moves(['l', KNEE], ['l', 'c:side-control-to-mount']) }
const listed = { id: 'list', kind: 'roll', date: daysAgo(4), partner: 'Sam', position: 'Closed guard', role: 'Bottom', result: 'broke', reasons: ['Grips'], moves: moves(['t', SCISSOR], ['c', KNEE]) }
const single = { id: 'single', kind: 'roll', date: daysAgo(5), partner: 'Mike', position: 'Half guard', role: 'Top', techId: KNEE, result: 'worked', reasons: [] }
await fresh(chained, listed, single)
const before = JSON.stringify([gamePlan().nodes['Half guard|Top'].mine[KNEE], myGame(), fromRolls(KNEE)])
check('a chain has nothing loose', !looseMoves(chained).length)
check('older rounds count too', count(KNEE).used === 2 && count(KNEE).landed === 2 && count(KNEE).beat === 1)
check('where a chained move led is still known', fromRolls(KNEE).some(x => x.to === 'Side control|Top'))
await save(roll(1, moves(['s', DOUBLE], ['c', GUILLOTINE]), { partner: 'Sam' }))
check('a new round changes nothing about what the older ones say', JSON.stringify([gamePlan().nodes['Half guard|Top'].mine[KNEE], { ...myGame(), caught: undefined }, fromRolls(KNEE)]) === JSON.stringify([JSON.parse(before)[0], { ...JSON.parse(before)[1], caught: undefined }, JSON.parse(before)[2]]))
await fresh(roll(1, moves(['l', KNEE], ['l', KNEE], ['l', SCISSOR]), { position: 'Half guard', role: 'Top', chain: [chained.chain[0]] }))
check('one move in order leaves the others loose', looseMoves(S.roll[0]).length === 2 && gamePlan().nodes['Half guard|Top'].mine[KNEE].landed === 2)

// ---------- Partners ----------
await fresh(roll(3, moves(['c', TRI, 2], ['s', DOUBLE]), { partner: 'Sam' }), roll(2, moves(['s', DOUBLE], ['l', TRI]), { partner: 'Sam' }), roll(1, moves(['l', KNEE]), { partner: 'Mike' }))
const sam = opponents().find(o => o.name === 'Sam'), story = storyOf(sam).map(x => x.scene + x.beats.join())
check('the brief says what you stopped', scout(sam).lines.them.some(l => l.text === 'You stopped: double leg in 2 rolls.'))
check('the story says it once', /Sam caught you with the triangle choke, you stopped the double leg/.test(story[0]) && /Payback/.test(story[1]))
const foe = sparring().find(p => p.name === 'Sam')
check('in Live roll Sam goes for it too', foe.stopped[DOUBLE] === 2 && !foe.goesFor[DOUBLE] && foe.goesFor[TRI] === 1)
check('the board starts with Sam’s moves', usualMoves('them', 'sam').slice(0, 2).sort().join() === [DOUBLE, TRI].join() && usualMoves('me', 'Mike')[0] === KNEE)
await fresh()
check('a new journal has moves to tap', usualMoves('me').length === 4 && usualMoves('them').length === 4)

// ---------- How it went, from the moves ----------
check('who finished decides', verdictOf(moves(['l', TRI], ['c', KNEE])) === 'worked' && verdictOf(moves(['l', KNEE], ['c', TRI])) === 'broke' && verdictOf(moves(['l', TRI], ['c', RNC])) === 'partial')
check('else who scored', verdictOf(moves(['l', KNEE])) === 'worked' && verdictOf(moves(['c', DOUBLE], ['l', KNEE])) === 'partial')
check('stopped or tried alone says nothing', verdictOf(moves(['s', TRI], ['t', KNEE])) === '' && verdictOf([]) === '')

// ---------- Why it landed ----------
check('every answer to what let it through is one of the causes', Object.values(WHY.caughtBy).flat().every(x => REASONS.includes(x) && FIXES[x]))
check('every kind of move has answers', TECH_TYPES.every(t => ['landed', 'caughtBy'].every(o => WHY[o][t] || ['Retention', 'Transition', 'Movement'].includes(t))))

// ---------- What the coach says, and when it says nothing ----------
await fresh(roll(2, moves(['c', KNEE], ['l', TRI])), roll(1, moves(['c', KNEE], ['t', SCISSOR])))
check('two rounds are too few for advice', kinds() === '')
const why = (id, outcome, ...tags) => ({ techId: id, outcome: KEY[outcome], tags, note: '' })
await fresh(...[9, 7, 5, 3].map(d => roll(d, moves(['c', KNEE], ['s', KNEE], ['t', TRI, 2], ['l', SCISSOR]), { because: [why(KNEE, 'c', 'Grips'), why(SCISSOR, 'l', 'Timing')] })), roll(1, moves(['c', DOUBLE], ['s', RNC, 4]), { because: [why(DOUBLE, 'c', 'Grips')] }))
const by = Object.fromEntries(coaching().map(c => [c.kind, c]))
check('one of each, the fix first', kinds() === 'fix,pattern,sharpen,build,steal')
check('the fix has its counts', by.fix.title === 'Stop the knee cut pass' && /beat you 4 times out of 8 tries, over 4 rounds in the last 60 days\. You noted “Lost my grips” 4 times/.test(by.fix.why))
check('and an answer that is yours to do from there', by.fix.tips.some(t => t.by === 'Answers to drill') && ['Escape', 'Retention'].includes(techById(by.fix.answer).type) && by.fix.at.endsWith('|Bottom'))
check('a reason that repeats', by.pattern.cause === 'Grips' && /all 5 reasons/.test(by.pattern.why))
check('one that isn’t landing', by.sharpen.id === TRI && by.sharpen.tips.some(t => t.by === 'Ask in class'))
check('one that is', by.build.id === SCISSOR && /all 4 times/.test(by.build.why) && /Good timing” 4 times/.test(by.build.why))
check('one to try yourself', by.steal.id === KNEE)
check('Home brings the fix to class', todaysFocus()[0].text === 'Stop the knee cut pass')
check('Study next opens where it comes from', studyNext()[0].k === by.fix.at && /Knee cut pass: it beat you/.test(studyNext()[0].why))
await fresh(...[50, 48, 46, 44, 42].map(d => roll(d, moves(['c', KNEE]))), ...[10, 9, 8, 7, 6].map(d => roll(d, moves(['s', KNEE]))))
check('less often than before, said with both counts', coaching().some(c => c.kind === 'cheer' && /beat you 5 times in 5 rounds the month before, and not once in 5 rounds since/.test(c.why)))
await fresh(...[50, 48, 46].map(d => roll(d, moves(['c', KNEE]))), roll(5, moves(['l', TRI])))
await fresh(...[9, 7, 5, 3].map(d => roll(d, moves(['c', PULL]))))
check('a partner pulling guard is a move you saw, not one that beat you', listOf('faced')[0].faced === 4 && !listOf('beat').length && !coaching().length)
await fresh(...[50, 48, 46].map(d => roll(d, moves(['c', KNEE]))), roll(5, moves(['l', TRI])))
check('no cheering on too few rounds', !coaching().some(c => c.kind === 'cheer'))
await fresh(...[90, 80, 70].map(d => roll(d, moves(['c', KNEE]))))
check('old trouble stays in the lists, not in the advice', !coaching().length && listOf('beat')[0].beat === 3 && !listOf('beat', daysAgo(DAYS - 1)).length)

// ---------- Backups, both ways ----------
const mine = roll(1, moves(['l', KNEE, 2], ['s', DOUBLE]), { because: [why(KNEE, 'l', 'Timing')], partner: 'Sam' })
await fresh(mine, chained, listed, single)
const picture = () => JSON.stringify(S.roll.map(({ updatedAt, createdAt, ...x }) => x).sort((a, b) => a.id.localeCompare(b.id)))
const was = picture(); await exportBackup(); await written()
await fresh(); await importBackup(shared.file); await written()
check('everything comes back, new and old', picture() === was)
await fresh(listed, chained); const old = picture(); await exportBackup(); await written()
await fresh(mine); await importBackup(shared.file); await written()
check('an older backup joins new rounds', S.roll.length === 3 && S.roll.find(x => x.id === mine.id).moves.length === 3)
await fresh(); await importBackup(shared.file); await written()
check('an older backup alone is unchanged', picture() === old)
done()
