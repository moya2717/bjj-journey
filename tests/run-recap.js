// node tests/run-recap.js [-v]: the year in the dojo, on days all through the year. All entries are made up.
import { check, done, newPhone } from './phone.js'
import { S, load, refresh, save, saveMany } from '../js/store.js'
import { latest, onHome, recap, years } from '../js/recap.js'
import { exampleRecords } from '../js/examples.js'

// The clock says what we tell it to.
const Real = Date
const on = day => { const [y, m, d] = day.split('-'); globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(+y, m - 1, +d, 12) } static now() { return Real.now() } }; refresh() }
const start = async (day, ...records) => { on(day); newPhone(); await load(); if (records.length) await saveMany(records) }

let n = 0
const cls = (date, more) => ({ id: 'c' + n++, kind: 'session', date, time: '18:30', type: 'Gi', minutes: 90, rounds: 5, drilled: [], ...more })
const act = (type, date, more) => ({ id: 'a' + n++, kind: 'activity', type, date, minutes: 40, ...more })
const run = (date, distance, more) => act('Running', date, { distance, unit: 'mi', ...more })
const roll = (date, techId, outcome = 'landed') => ({ id: 'r' + n++, kind: 'roll', date, partner: 'Made-up Partner', result: 'worked', moves: [{ techId, outcome }] })
const span = (from, count, make) => Array.from({ length: count }, (_, i) => { const d = new Real(from + 'T12:00'); d.setDate(d.getDate() + i * 7); return make(d.toISOString().slice(0, 10)) })
const mat = () => recap('2026').mat

// ---------- An empty log, and a few entries ----------
await start('2026-12-22'); check('nothing logged, no recap', !years().length && !latest() && !onHome())
await start('2026-12-22', cls('2026-12-20')); let r = recap('2026')
check('one class makes a small one', r.days === 1 && r.mat.classes === 1 && !r.miles && !r.moves && !r.week && !r.big.length && r.mat.busiest === -1)
check('but Home waits for more than that', !onHome() && latest() === '2026')

// ---------- A year from January ----------
const year = () => [...span('2025-11-03', 60, cls), ...span('2026-01-06', 50, d => run(d, 6)), run('2026-10-03', 13.2, { minutes: 125 }), run('2026-10-04', 10, { unit: 'km' }),
  act('Strength training', '2026-02-02'), act('Skiing', '2026-01-17', { minutes: 130 }), act('Skiing', '2026-01-17', { minutes: 60 }), cls('2026-03-14', { type: 'Competition' }),
  ...['2026-05-01', '2026-05-08', '2026-06-01'].map(d => roll(d, 'c:knee-cut-pass')), roll('2026-05-02', 'c:kimura'), roll('2026-05-03', 'c:guillotine', 'caughtBy'), roll('2025-12-30', 'c:kimura')]
await start('2026-12-22', ...year())
await save({ ...S.profile, id: 'profile_main', kind: 'profile', name: 'Made-up Name', promotions: [{ id: 'p', date: '2026-04-01', belt: 'Blue', stripes: 2 }, { id: 'q', date: '2024-04-01', belt: 'Blue', stripes: 0 }],
  tournaments: [{ id: 't', date: '2026-03-14', name: 'Made-up Open', place: 'Silver', wins: 2, losses: 1, matches: [{ result: 'Win', method: 'Submission', techId: 'c:kimura', opponent: 'Someone' }] }, { id: 'u', date: '2027-01-30', name: 'Next one', place: 'No medal' }] })
await save({ ...S.settings, races: [{ id: 'x', date: '2026-10-03', distance: 'Half marathon', name: '' }, { id: 'y', date: '2027-03-27', distance: 'Half marathon', name: '' }] })
r = recap('2026')
check('a competition isn’t also a class, but its mat time counts', r.mat.classes === S.session.filter(s => s.date.startsWith('2026') && s.date <= '2026-12-22' && s.type === 'Gi').length && r.mat.minutes === (r.mat.classes + 1) * 90)
check('miles add up, with kilometers turned into miles', Math.abs(r.miles.dist - (300 + 13.2 + 6.2137)) < .01 && r.miles.n === 52 && Math.round(r.miles.longest.dist * 10) === 132 && r.miles.halves === 24)
check('two ski entries in a day are one ski day', r.totals.some(([n, what]) => n === 1 && what === 'ski day'))
check('a move counts when you land it, a submission win too', r.moves.top[0].tech.id === 'c:knee-cut-pass' && r.moves.top[0].n === 3 && r.moves.top[1].tech.id === 'c:kimura' && r.moves.top[1].n === 2)
check('a move you were caught with is left out', r.moves.different === 2)
check('the biggest week is the longest one', r.week.from === '2026-01-12' && r.week.minutes === 90 + 40 + 130 + 60)
check('big days are this year’s, and none still ahead', r.big.map(b => b.date).join() === '2026-03-14,2026-04-01,2026-10-03' && r.big[0].medal === 'Silver')
check('with 2025 in the log, 2026 has no late start', !r.began && !r.mat.began)
check('but runs that begin in January say nothing either', !r.miles.began)
check('no name, partner or opponent anywhere in it', !/Made-up (Name|Partner)|Someone/.test(JSON.stringify(r)))
check('days count once', r.days < r.mat.classes + r.miles.n + 4 && r.days > 90)
check('each year has its own', years().join() === '2026,2025' && !recap('2025').open && recap('2025').mat.classes === 9 && recap('2025').to === '2025-12-31')

// ---------- When it shows ----------
on('2026-12-14'); check('Home waits for the middle of December', !onHome())
on('2026-12-15'); check('then shows this year', onHome() === '2026')
await save({ ...S.settings, recapAway: '2026-12' }); on('2026-12-31'); check('put away, it stays away in December', !onHome())
on('2027-01-01'); check('and comes back once the year is done', onHome() === '2026' && latest() === '2026' && !recap('2026').open && recap('2026').to === '2026-12-31')
await save(cls('2027-01-03')); on('2027-01-10'); check('a class in January doesn’t change what’s shown', latest() === '2026' && onHome() === '2026')
await save({ ...S.settings, recapAway: '2027-01' }); check('put away again', !onHome())
on('2027-01-16'); check('gone from Home after January 15', !onHome())
on('2027-02-01'); check('from February, You opens on the new year', latest() === '2027')
await saveMany(span('2027-02-01', 40, cls)); on('2027-12-20'); check('and next December it’s back', onHome() === '2027')

// ---------- A log that starts in September ----------
await start('2026-12-22', ...span('2026-09-14', 14, cls), ...span('2026-03-03', 30, d => run(d, 5)))
r = recap('2026')
check('it says when each kind begins', r.began === '2026-03-03' && r.mat.began === '2026-09-14' && r.miles.began === '2026-03-03')
check('months before that are blank, not zero', r.mat.months.slice(0, 8).every(m => m === null) && r.mat.months[8] === 3 && mat().months[11] === 2)
await start('2026-12-22', ...span('2026-09-14', 6, cls), cls('2026-12-01')); check('a month off in between is a zero', mat().months[10] === 0)
await start('2026-06-10', ...span('2026-01-05', 20, cls)); check('months still ahead are blank', mat().months.slice(6).every(m => m === null) && mat().months[0] === 4)
await start('2026-12-22', cls('2026-11-03'), cls('2026-12-01')); check('two months are too few for a busiest', mat().busiest === -1)

// ---------- Nothing twice ----------
const garmin = (date, time, more) => cls(date, { id: `session_garmin_${date.replace(/\D/g, '')}${time.replace(/\D/g, '')}`, time: time.slice(0, 5), createdAt: 1, notes: 'wrote here too', garmin: { key: `${date}T${time}`, minutes: 88 }, ...more })
await start('2026-12-22', cls('2026-12-01'), garmin('2026-12-01', '18:34:10'), garmin('2026-12-02', '12:00:00'))
check('a class and Garmin’s copy of it are one', mat().classes === 2 && mat().minutes === 180 && recap('2026').days === 2)
await start('2026-12-22', cls('2026-12-01'), garmin('2026-12-01', '18:34:10', { garmin: { key: '2026-12-01T18:34:10', minutes: 88, apart: true } }))
check('unless you said they’re two', mat().classes === 2)

// ---------- Moves you only drilled, and example entries ----------
await start('2026-12-22', ...span('2026-10-05', 5, d => cls(d, { drilled: ['c:kimura', 'c:kimura'] })))
check('with nothing landed, it’s the move you drilled', !recap('2026').moves.landed && recap('2026').moves.top[0].n === 5)
await start('2026-12-22', ...exampleRecords()); check('examples alone make a recap to look at', recap('2026').mat.classes > 5 && recap('2026').moves.landed)
await save(cls('2026-12-21')); check('and stop counting next to your own', mat().classes === 1 && !recap('2026').moves)
done()
