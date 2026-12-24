// node tests/run-tell.js [-v]: what a told round says besides its moves: who, why it went wrong and what's next.
import { CATALOG } from '../js/catalog.js'
import { lessonsIn } from '../js/lessons.js'
import { parseClass, parseRoll } from '../js/parse.js'
import { check, done } from './phone.js'

const hear = (text, partners = []) => { const { story, ...said } = lessonsIn(text); return { ...parseRoll(story, { techs: CATALOG, partners }), ...said } }
const names = got => got.chain.map(m => CATALOG.find(t => t.id === m.techId).name)
const why = text => lessonsIn(text).reasons.join()

// ---------- What you'll try next stays out of the moves ----------
let r = hear('he passed my guard with a knee cut and i got tired next time i need to try the scissor sweep earlier')
check('the plan is picked up without its lead-in', r.tryNext === 'Try the scissor sweep earlier')
check('a move you mean to try isn’t one you did', names(r).join() === 'Knee cut pass')
check('a plan in the middle leaves the rest of the story', names(hear('Got swept with a scissor sweep. Next time post earlier. Then I swept him with a flower sweep.')).join() === 'Scissor sweep,Flower sweep')
check('a plan stops where the story picks up', hear('I need to frame earlier but he took mount and got an armbar').tryNext === 'Frame earlier' && names(hear('I need to frame earlier but he took mount and got an armbar')).includes('Armbar from mount'))
check('"should have" keeps its words', lessonsIn('I should’ve gone for the kimura.').tryNext === 'Should’ve gone for the kimura')
check('"next time he passed" is story, not a plan', !lessonsIn('I swept him, next time he passed me').tryNext)
check('no plan, none made up', !lessonsIn('I got to side control and had to work hard').tryNext)

// ---------- Why it went wrong ----------
check('grips', why('he kept breaking my grips') === 'Grips')
check('tired', why('i was completely gassed') === 'Cardio')
check('their tiredness isn’t yours', !why('he was gassed and I got the tap'))
check('good cardio isn’t a problem', !why('my cardio was good today'))
check('two at once', why('I rushed it and my posture was terrible') === 'Posture,Rushed it')
check('outsized', why('he was just too strong') === 'Size / strength')
check('a big partner alone is no reason', !why('rolled with a big purple belt'))
check('lost for a next step', why('didn’t know what to do from there') === 'Didn’t know the next step')
check('framing late', why('i didnt frame in time') === 'Frames')
check('a good round has no reasons', !why('hit a scissor sweep to mount and got the armbar'))

// ---------- Who, and how it went ----------
check('a name after "against"', hear('went against Luis today').partner.name === 'Luis')
check('a partner you know, said in small letters, gets their full name', hear('rolled with sam and hit a triangle', ['Sam Ortiz', 'Mike']).partner.name === 'Sam Ortiz')
check('two Sams: it doesn’t guess', hear('rolled with Sam', ['Sam Ortiz', 'Sam Lee']).partner.name === 'Sam')
check('a new name doing something to you', hear('Luis took my back').partner.name === 'Luis' && !hear('Finally got my guard back').partner.name)
check('the one you tapped isn’t the one who did it', hear('Tapped Jess with a triangle', ['Jess']).result === 'worked')
check('tapping with no move named', hear('he tapped me twice').result === 'broke' && hear('I choked him out').result === 'worked')
check('nobody tapped is nobody’s win', !hear('nobody tapped').result)
check('no finish: whose passes and sweeps landed', hear('I swept him with a flower sweep and time ran out').result === 'worked' && hear('he passed with a knee cut').result === 'broke')
r = hear('i passed with a knee cut then he swept me from half guard took my back')
check('"swept me from half guard" turns you over there', r.steps.some(s => s.pos === 'Half guard' && s.role === 'Bottom') && r.result === 'partial')
check('a plain armbar isn’t a flying one', !names(hear('he went to turtle and i tried an armbar')).some(n => /Flying|Inverted|Spinning/.test(n)))
r = hear('I was in bottom half guard, got flattened by the crossface, then they passed to mount')
check('"bottom half guard" is one place, not two', r.position === 'Half guard' && r.role === 'Bottom' && !r.steps.some(s => s.pos === 'Closed guard'))
check('"off guard" isn’t a guard', !hear('he caught me off guard').position)
check('"defended the choke" isn’t your choke', !names(hear('he took my back and I defended the choke')).some(n => /choke/i.test(n)))
check('a loose word in class notes isn’t a move you drilled', !parseClass('worked on finishing the choke', { techs: CATALOG }).moves.length)

// ---------- What they tried and you stopped ----------
const stops = text => hear(text).stops.map(m => CATALOG.find(t => t.id === m.techId).name).join()
check('a double you sprawled on', stops('He shot a double, I sprawled and went to the front headlock') === 'Double leg')
check('one they went for', stops('she went for a triangle but I postured up and passed with a knee cut') === 'Triangle choke' && names(hear('she went for a triangle but I postured up and passed with a knee cut')).join() === 'Knee cut pass')
check('a finish you got out of', stops('he got a guillotine but I escaped') === 'Guillotine' && !names(hear('he got a guillotine but I escaped')).length)
check('"caught me" had you', !stops('He caught me in a guillotine, I popped my head out and pulled guard'))
check('two in one breath', stops('I defended the triangle and the armbar') === 'Triangle choke,Armbar from guard')
check('went for it and got it', !stops('he went for an armbar and got it') && hear('he went for an armbar and got it').chain[0].outcome === 'caughtBy')
check('went for it and you tapped', !stops('he went for a kimura and I tapped') && hear('he went for a kimura and I tapped').result === 'broke')
check('a pass that landed before you got out isn’t stopped', !stops('he passed with a knee cut and I recovered guard'))
check('nothing they tried, nothing stopped', !stops('I hit a scissor sweep to mount and got the armbar'))

// ---------- What made it work ----------
const wins = text => lessonsIn(text).wins.join()
check('good timing', wins('hit the knee cut, my timing was perfect') === 'Timing')
check('their mistake', wins('he left his arm out and I got the armbar') === 'Their mistake')
check('set up', wins('I set it up with the collar drag') === 'Set up by another move')
check('bad timing is no win', !wins('my timing was off'))
check('nothing said, nothing made up', !wins('hit a scissor sweep and he passed me'))

check('nothing to hear', hear('it was fun').chain.length === 0 && hear('').chain.length === 0)
done()
