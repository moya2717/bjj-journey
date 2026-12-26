// node tests/run-fightcard.js [-v]: what a fight card says before and after a tournament. All entries are made up.
import { check, done, newPhone } from './phone.js'
import { S, load, save } from '../js/store.js'
import { bill, wrap } from '../js/fightcard.js'
import { allTechs, currentRank } from '../js/model.js'

newPhone(); await load()
const profile = patch => save({ ...S.profile, id: 'profile_main', kind: 'profile', ...patch })
const event = more => ({ id: 'comp', date: '2025-06-14', name: 'Made-up Open', division: 'Adult Blue Gi', place: 'No medal', ...more })
const match = (result, method, more) => ({ result, method, opponent: '', mine: '', theirs: '', techId: '', notes: '', ...more })
await profile({ promotions: [{ id: 'b', date: '2025-01-10', belt: 'Blue', stripes: 1 }, { id: 'a', date: '2022-03-01', belt: 'White', stripes: 3 }] })

// Before.
const before = bill(event())
check('before the day it only announces', !before.done && !before.fought && !before.record && !before.medal && !before.matches.length)
check('an old event with nothing logged says nothing about results', !bill(event({ date: '2022-05-01' })).done)

// Afterward.
const move = allTechs().find(t => t.type === 'Submission')
const after = bill(event({ matches: [match('Win', 'Submission', { techId: move.id, opponent: 'Someone' }), match('Loss', 'Points', { mine: '2', theirs: '4' }), match('Draw', 'Points')] }))
check('every result is on it, in order', after.done && after.matches.map(m => m.result).join() === 'Win,Loss,Draw')
check('a submission goes by its name, points by the score', after.matches[0].how === move.name && after.matches[1].how === 'Points 2–4' && after.matches[2].how === 'Points')
check('the record counts draws too', after.record === '1 win, 1 loss, 1 draw' && after.fought === 3)
check('who you faced is kept apart from how it went', after.matches[0].opponent === 'Someone' && !after.matches[0].how.includes('Someone'))
const lost = bill(event({ matches: [match('Loss', 'Submission')] }))
check('a loss still counts as a match fought', lost.done && lost.fought === 1 && !lost.won && lost.record === '1 loss')
check('a move you’ve since deleted doesn’t break it', bill(event({ matches: [match('Win', 'Submission', { techId: 'gone' })] })).matches[0].how === 'Submission')
const numbers = bill(event({ wins: 2, losses: 1, place: 'Silver' }))
check('numbers alone fill it in', numbers.done && numbers.record === '2 wins, 1 loss' && numbers.medal === 'Silver' && !numbers.matches.length)
const many = n => bill(event({ matches: Array.from({ length: n }, () => match('Win', 'Points')) }))
check('six matches fit, and more are counted', many(6).matches.length === 6 && !many(6).more && many(9).matches.length + many(9).more === 9)

// What you wore.
check('the belt is the one you had that day', bill(event({ date: '2024-05-01', division: '' })).rank.belt === 'White' && bill(event({ division: '' })).rank.belt === 'Blue')
check('the belt in the division wins', bill(event({ division: 'Master 1 Purple, light' })).rank.belt === 'Purple')
check('before your first entry it’s that first one', currentRank('2020-01-01').belt === 'White' && currentRank().belt === 'Blue')
check('gi or no-gi follows the division', !bill(event()).nogi && ['Adult Blue No-gi', 'Blue nogi', 'No Gi absolute'].every(division => bill(event({ division })).nogi))
await save({ id: 's', kind: 'session', date: '2025-06-01', type: 'No-gi', minutes: 60 })
check('and what you train most when it doesn’t say', bill(event({ division: '' })).nogi && !bill(event()).nogi)
const width = t => [...t].length * 5
check('lines fit, long words are cut, blank lines stay', wrap('one two three\n\n' + 'x'.repeat(30), 50, width).every(l => width(l) <= 50) && wrap('a\n\nb', 50, width).join('|') === 'a||b')
done()
