// Does a move start from this position? Yes when the move table has it, and no only when the position itself rules it
// out: there's no guard to pass once you're past it. Anything else is "not that I know of", because jiu jitsu has far
// more routes than the table does, and what your coach showed you beats it.
import { FLOW, movesFrom } from './flow.js'
import { isCustom, techById } from './model.js'
import { GUARDS } from './sim.js'

const PINS = ['Side control', 'Mount', 'Knee on belly', 'North-south']
const guard = s => GUARDS.includes(s.pos), pin = s => PINS.includes(s.pos), top = s => s.role === 'Top', under = s => s.role === 'Bottom'
const named = re => t => re.test(t.name), type = kind => t => t.type === kind
const startsOf = t => (FLOW[t.id] || []).map(r => r.from)
const onlyFrom = role => t => startsOf(t).length > 0 && startsOf(t).every(k => k.endsWith('|' + role))
const all = (...tests) => x => tests.every(test => test(x)), any = (...tests) => x => tests.some(test => test(x))

// The first rule that covers a move and a position gives the reason. Each one says what is missing there.
const RULES = [
  [type('Movement'), () => true, 'That’s a drill you do on your own, not a move from a position.'],
  [named(/guard break|middle break/), s => s.pos !== 'Closed guard' || under(s), 'It opens a closed guard, so you have to be inside one, on top.'],
  [type('Pass'), all(guard, under), 'You pass from on top of a guard. Down here you’re the one playing guard, so sweep or get up first.'],
  [type('Pass'), all(any(pin, s => s.pos === 'Back'), under), 'You pass from on top of a guard. Here they’re controlling you, so get out first.'],
  [type('Pass'), all(any(pin, s => s.pos === 'Back'), top), 'There’s no guard left to pass here: you’re already past the legs.'],
  [type('Pass'), s => s.pos === 'Closed guard', 'Their legs are still locked around you. Open the guard first, and then you can pass.'],
  [type('Sweep'), all(any(guard, pin), top), 'A sweep takes you from the bottom to the top, and here you’re already on top.'],
  [type('Sweep'), all(pin, under), 'A sweep starts from guard, with your legs between you. Under a pin, you escape or reverse them instead.'],
  [named(/^guard pull|guard pull$|^jumping/i), all(guard, under), 'You pull guard from your feet, and here you’re already playing it.'],
  [named(/^guard pull|guard pull$|^jumping/i), all(pin, under), 'You pull guard from your feet. Under a pin, you get your guard back with an escape.'],
  [type('Takedown'), all(any(pin, s => ['Closed guard', 'Half guard'].includes(s.pos)), top), 'They’re already on the ground, so there’s nobody to take down.'],
  [type('Takedown'), all(pin, under), 'A takedown needs your feet or knees under you. Get out of the pin first.'],
  [named(/^(rear naked|short) choke$|from back$|^back triangle|^bow and arrow|^arm trap/i), under, 'You finish it from behind them, so you need their back first.'],
  [named(/^rear naked choke$/i), any(all(pin, top), all(guard, top)), 'You finish it from behind them, so you need their back first.'],
  [all(named(/mount/i), t => t.position === 'Mount', onlyFrom('Top')), under, 'It starts from on top in mount, and here you’re on the bottom.'],
  [all(named(/kesa gatame$|crossface|knee on belly control|north-south control|hip switch side|near-side underhook|flat half guard/i), onlyFrom('Top')), all(any(guard, pin), under), 'You hold them down with it from on top, and here you’re underneath.'],
  [all(type('Retention'), onlyFrom('Bottom'), t => t.name !== 'Shoulder crunch'), all(any(guard, pin), top), 'It keeps a guard you’re playing from the bottom, and here you’re on top.'],
  [all(type('Escape'), t => ['Side control', 'Mount', 'Back', 'Knee on belly', 'North-south'].includes(t.position), onlyFrom('Bottom')), all(any(guard, pin, s => s.pos === 'Back'), top), 'It gets you out from under them, and here nobody is holding you down.'],
  [named(/back take|to back\b|bolo$|kiss of the dragon/i), s => s.pos === 'Back' && top(s), 'You already have their back here.'],
]

// The same move often has a name per position: a kimura from half guard is filed as its own move.
const bare = name => name.replace(/ from .*| \(.*\)$/i, '').replace(/ choke$/i, '').toLowerCase()
const variant = (t, k) => { const id = movesFrom(k).find(id => bare(techById(id)?.name || '') === bare(t.name)); return id === t.id ? '' : id || '' }

// { ok } it starts here. { as } it does, under that name. { why } it can't. Otherwise neither the table nor a rule
// knows. `starts` is where the table has it.
export function verdict(id, k) {
  const t = techById(id), [pos, role] = k.split('|'), starts = startsOf(t)
  if (starts.includes(k) || (isCustom(t) && t.position === pos)) return { ok: true, starts }
  const as = variant(t, k)
  if (as) return { ok: true, as, starts }
  const rule = !isCustom(t) && RULES.find(([move, at]) => move(t) && at({ pos, role }))
  return { ok: false, why: rule ? rule[2] : '', starts }
}
