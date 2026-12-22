// node tests/run-gear.js [-v]: your fighter only grows from what you logged, and never shrinks. All entries are made up.
import { check, done, newPhone } from './phone.js'
import { S, load, save, saveMany } from '../js/store.js'
import { closest, earned, gear } from '../js/gear.js'
import { gainsOn, gameMap, pushes } from '../js/analysis.js'
import { daysAgo, isoDate, today, weekStart } from '../js/util.js'

const monday = back => { const d = weekStart(new Date()); d.setDate(d.getDate() - 7 * back); return n => { const x = new Date(d); x.setDate(x.getDate() + n); return isoDate(x) } }
const cls = (date, more) => ({ id: 's' + date + Math.random(), kind: 'session', type: 'Gi', date, minutes: 60, ...more })
newPhone()
await load()

check('an empty log has earned nothing', !earned().length)
check('an empty log still says what comes first', closest().length === 3 && closest()[0].k === 'room')
check('an empty map offers a way in on every side', gameMap().axes.every(a => pushes(a).length === 3 && pushes(a)[0].to > 0))

const old = monday(9)
await saveMany([0, 1, 2].map(n => cls(old(n))))
check('three classes in a week make one full week', gear().weeks.n === 1 && gear().room.n === 3)
await saveMany([3, 4, 5].map(n => cls(old(n))))
check('three more that week add no second one', gear().weeks.n === 1)
await save(cls(old(5)))
check('a second class in a day adds nothing', gear().room.n === 6)
const before = earned().length
await saveMany([0, 1, 2].map(n => cls(monday(5)(n))))
check('weeks off in between take nothing away', gear().weeks.n === 2 && earned().length > before)

await save(cls(old(6), { drilled: ['c:double-leg', 'c:double-leg'] }))
check('a drilled takedown sews on the patch, once', gear().patch0.got === 1 && gear().patch0.n === 1)
check('and shows as that day’s growth', gainsOn(old(6)).some(g => g.label === 'Takedowns' && g.from === 0 && g.to > 0))
const side = gameMap().axes[0], [next] = pushes(side)
check('landing it live comes first in what would grow it', next.tech.id === 'c:double-leg' && next.to > side.v)
await save({ id: 'r', kind: 'roll', date: old(6), position: 'Standing', role: 'Neutral', techId: 'c:double-leg', result: 'worked', level: 'White' })
check('and landing it gives exactly the score it promised', gameMap().axes[0].v === next.to)
await save({ id: 'c', kind: 'roll', date: old(6), position: 'Standing', role: 'Neutral', result: 'broke', moves: [{ techId: 'c:triangle-choke', outcome: 'caughtBy' }] })
check('being caught earns nothing', !gear().patch4.n && gear().books.n === 1)

await save({ ...S.settings, races: [{ id: 'a', distance: '10K', date: daysAgo(3), name: '' }, { id: 'b', distance: '10K', date: today(), name: '' }, { id: 'c', distance: '5K', date: daysAgo(-9), name: '' }] })
check('a bib goes up only once race day has passed', gear().bibs.n === 1)
await save({ ...S.profile, tournaments: [{ id: 't', date: daysAgo(30), name: 'Open', place: 'No medal' }, { id: 'u', date: daysAgo(-30), name: 'Later', place: '' }] })
check('a competition counts without a medal, and not before it happens', gear().medals.n === 1)
await save({ id: 'run', kind: 'activity', type: 'Running', date: daysAgo(2), minutes: 200, distance: 20, unit: 'mi', rpe: 10 })
check('a run day counts the same however long it was', gear().shoes.n === 1)
check('every earned thing has a name and a past date', earned().every(e => e.thing && !/undefined/.test(e.thing) && e.date <= today()))
done()
