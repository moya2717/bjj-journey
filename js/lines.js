// The sequences Live roll teaches. Each roll is built around one: where it starts, your moves, how they
// react, and why each move is the answer. They are standard, widely taught sequences written from general
// knowledge. No coach has checked them, so the game says so and lets you take one out.
//
// A step is ['me', library move, why it works] or ['them', what they do]. The moves have to be ones the
// game offers from that spot (js/sim.js), which the tests check. No leg locks: they need a coach in the room.

import { S } from './store.js'
import { MENU, key, menuFor } from './sim.js'
import { techById } from './model.js'
import { slug } from './util.js'

const me = (move, why) => ['me', move, why], them = what => ['them', what]

const LINES = [
  ['Hip bump to kimura', 'Closed guard|Bottom',
    me('Breaking posture', 'Pull with your legs and grips together. While their back is bent they can’t open your guard, and they have to do something about it.'),
    them('They pull back up and sit on their heels.'),
    me('Hip bump sweep', 'They’re already moving backward, so sit up with them and drive your hips the same way. You’re adding to their push, not fighting it.'),
    them('They post a hand on the mat behind them.'),
    me('Kimura', 'The posted arm is away from their ribs and holding their weight. Take the wrist, lock your own wrist over the arm, then lie back and turn it.')],
  ['Hip bump to guillotine', 'Closed guard|Bottom',
    me('Breaking posture', 'Bring their head down first. It makes them pull up, and that pull is what the hip bump uses.'),
    them('They pull back up and sit tall.'),
    me('Hip bump sweep', 'Sit up onto your elbow, then your hand, with your other arm over their shoulder. Even when it fails, that arm is in place.'),
    them('They drive forward into you to stop the sweep.'),
    me('Guillotine', 'Driving forward brings their neck to the arm you already have over the top. Wrap it, close your guard again and lift.')],
  ['Armbar, triangle, armbar', 'Closed guard|Bottom',
    me('Breaking posture', 'Bent over, they need a hand on you to push back up. You want that hand.'),
    them('They post a hand on your chest and push.'),
    me('Armbar from guard', 'A pushing arm is a straight arm. Pin the wrist to your chest, turn your hips out to the side and bring your leg over their head.'),
    them('They yank that arm out from between your legs.'),
    me('Triangle choke', 'One arm is out and the other is still in, which is the shape of a triangle. Lock your legs, then turn your body to the side before you squeeze.'),
    them('They stand their posture up to breathe.'),
    me('Triangle armbar', 'Your legs still hold the shoulder, and posturing up stretches the trapped arm. Keep the triangle locked and lift your hips under the elbow.')],
  ['When they stand in your guard', 'Closed guard|Bottom',
    me('Breaking posture', 'Hold them down as long as you can. Most people answer by standing up.'),
    them('They stand up to open your guard.'),
    me('Lumberjack sweep', 'Standing straight, they have nothing behind them. Hold both ankles, open your legs and push your hips into them so they sit down.'),
    me('Knee cut pass', 'They’ve just landed and their feet aren’t set. Come up and cut your knee through before there’s a guard to pass.')],
  ['Scissor sweep to armbar', 'Closed guard|Bottom',
    me('Breaking posture', 'The scissor needs their weight on you, so load them forward first.'),
    them('They lean their weight onto you.'),
    me('Scissor sweep', 'With their weight on your top shin, their knees are light. Pull the sleeve and collar toward you as your legs cut in opposite directions.'),
    me('High mount', 'Walk your knees up under their armpits. From there the bridge has little to lift, and their elbows can’t get back down.'),
    them('They push up on your chest with straight arms.'),
    me('Armbar from mount', 'Straight arms are far from the body. Pin one to your chest, turn your hips across and sit close to the shoulder.')],
  ['Stand, open, pass', 'Closed guard|Top',
    me('Posture in closed guard', 'Straight back, hips under you, hands on their hips. Everything they want from here starts with bending you.'),
    them('They keep their ankles locked.'),
    me('Standing guard break', 'On your feet, their legs carry their own weight. That opens the ankles far better than pulling at them from your knees.'),
    them('Their guard opens, and their feet look for your hips.'),
    me('Torreando pass', 'Feet in the air can be steered. Hold the legs, move them to one side and step around the other before they square up.')],
  ['Out of the bottom, onto the back', 'Half guard|Bottom',
    me('Knee shield', 'Your shin across their body keeps their chest off yours and gets you onto your side. Flat on your back, nothing works.'),
    them('They reach over your shield to flatten you.'),
    me('Dogfight', 'Reaching over leaves the armpit open. Take the underhook and come up to your knees next to them.'),
    them('They clamp down with a whizzer.'),
    me('Back take from dogfight', 'That overhook is the only thing holding you in front of them. Slip the arm out and go behind before they can turn to face you.'),
    me('Seatbelt control', 'One arm over the shoulder, one under the armpit, chest glued to their back. Hold them first, choke second.'),
    me('Rear naked choke', 'With your chest tight they can’t turn into you. Slide the choking hand under the chin, then hide the other hand behind their head.')],
  ['Knee cut to americana', 'Half guard|Top',
    me('Crossface and underhook', 'Your shoulder turns their face away and the underhook lifts the far side. Flat, they can’t come up on you.'),
    me('Knee cut pass', 'With their shoulders flat, their hips can’t follow you. Slide your knee across the thigh to the mat and keep your chest heavy.'),
    me('Crossface control', 'Three points win nothing if they turn back in. Settle your weight before you hunt for anything.'),
    them('They shove at your face, and the arm ends up on the mat beside their head.'),
    me('Americana', 'The hand is already where you need it. Pin the wrist to the mat, drag the elbow down toward the hip, then lift the elbow.')],
  ['When they reach for the underhook', 'Half guard|Top',
    me('Crossface and underhook', 'Win the inside first. The good player underneath will turn to their side and fight to take it back.'),
    them('They turn onto their side and reach for the underhook.'),
    me('D’arce choke', 'Their own arm is now up next to their neck. Thread yours under the armpit and across the throat, lock your hands, and squeeze with your chest heavy on their shoulder.')],
  ['Torreando to leg drag', 'Open guard|Top',
    me('Headquarters', 'Sit your weight over one of their legs. You’re safe from most sweeps here, and you can pass to either side.'),
    them('They pull their knees in and put both feet on your hips.'),
    me('Torreando pass', 'Both feet are in front of you, so both can be moved. Push them to one side and step to the other.'),
    them('They swing their legs back across to face you.'),
    me('Leg drag pass', 'Their leg is already crossing your body. Help it along, pin it across your hip, and bring your shoulder to their chest before they square up.')],
  ['Snap down to the back', 'Standing|Neutral',
    me('Collar tie', 'Where the head goes, the body follows. Keep your elbow in and your forehead close.'),
    them('They push back into you with their head low.'),
    me('Snap down', 'They’re already leaning forward, so step back and take the head down with them.'),
    me('Chin strap control', 'Hold under the chin, with your chest on the back of their head. They have to carry you to stand up.'),
    them('They put both hands on the mat to get up.'),
    me('Go-behind from front headlock', 'Hands on the mat aren’t holding you. Move around toward their hips while they’re busy pushing up.'),
    me('Seatbelt back take', 'Chest on their back first. Then the hooks go in as they try to move.')],
  ['Arm drag to single leg', 'Standing|Neutral',
    me('Arm drag', 'Pull the arm across and past you, so you’re looking at their side, where they have no arms to stop you.'),
    them('They step the near foot forward to catch their balance.'),
    me('Single leg', 'That step just handed you the leg. Hug it to your chest, head up on the inside, and turn the corner.'),
    me('Knee cut pass', 'Keep moving as they land. The first seconds after a takedown are the easiest time to pass.')],
  ['Collar and sleeve to triangle', 'Open guard|Bottom',
    me('Collar sleeve guard', 'One hand on the collar, one on the sleeve, feet on them. You decide the distance.'),
    them('They lean in, and their free arm goes past your leg.'),
    me('Triangle choke', 'One arm is outside your legs and the one you hold is inside. Shoot your leg over the shoulder and lock it behind the other knee.')],
  ['Butterfly sweep', 'Butterfly guard|Bottom',
    me('Butterfly guard retention', 'Sit up with your head against their chest, one arm underneath theirs and the other holding their free arm. If you fall flat, the hooks stop working.'),
    them('They drive forward to flatten you.'),
    me('Butterfly sweep', 'Their weight is over your hooks. Fall toward the arm you’re holding, so they can’t catch themselves, and lift with the hook on your underhook side.'),
    me('Knee cut pass', 'You land on top with a leg already between theirs. Go straight through.')],
  ['Butterfly to the back', 'Butterfly guard|Bottom',
    me('Butterfly guard retention', 'Stay sitting up and close. They have to pick between driving in and backing off.'),
    them('They back off and hold you away with a straight arm.'),
    me('Butterfly back take', 'A straight arm can be dragged. Pull it across you and scoot your hips out to the side, behind their shoulder.'),
    me('Seatbelt control', 'Lock your chest to their back before you think about the neck.'),
    me('Rear naked choke', 'Hand under the chin, other hand behind the head, then squeeze your elbows together.')],
  ['De La Riva to tripod', 'De La Riva|Bottom',
    me('De La Riva hook', 'Your hook wraps their front leg while your hand holds that ankle. They can’t step without taking you along.'),
    them('They lean back to stay on their feet.'),
    me('Tripod sweep', 'Their weight is on their heels. Hold one ankle, push the hip with one foot and hook the other heel out, so there’s nowhere to step.'),
    me('Knee cut pass', 'Stand up as they sit down, holding the ankle until you’re past the feet.')],
  ['Knee on belly to far armbar', 'Side control|Top',
    me('Crossface control', 'Start settled. If they’re moving, stay heavy and wait.'),
    me('Side control to knee on belly', 'Your weight goes from wide to one small spot. It’s uncomfortable, and people push at what hurts.'),
    them('They reach across with the far arm to push your knee.'),
    me('Far-side armbar from knee on belly', 'Reaching across lifts the elbow off the mat. Hook that arm, step around the head and sit back.')],
  ['Side control back to guard', 'Side control|Bottom',
    them('They lift their hips to change position.'),
    me('Elbow-knee escape', 'Frames hold their weight while your hips move away. That gap at the hip is where your knee comes in.'),
    me('Knee shield', 'Get your shin across right away. Without it they simply flatten you again.'),
    them('They back off to start their pass over.'),
    me('Shrimp to guard recovery', 'When they give you distance, use it. Move your hips back and bring both feet in front of you.')],
  ['Side control up to a single leg', 'Side control|Bottom',
    them('They reach for your far arm, and the space under theirs opens.'),
    me('Underhook escape to knees', 'The underhook stops them from squashing you flat again. Turn toward them, never away, and get your knees underneath you.'),
    me('Turtle to single leg', 'Don’t rest on your knees, because that’s where your back gets taken. You’re next to their legs, so take one and drive.')],
  ['Bridge, stand, pass', 'Mount|Bottom',
    them('They reach for your collar, and the hand ends up on your chest.'),
    me('Upa (bridge and roll)', 'Hold that arm and trap the foot on the same side. Now they can’t catch themselves there, so bridge over that shoulder.'),
    me('Posture in closed guard', 'You’ll land inside their guard. Sit up straight before they pull you down.'),
    them('They lock their ankles behind you.'),
    me('Standing guard break', 'Take the sleeve so they can’t grab your ankles, then stand up one foot at a time and let their weight hang.'),
    me('Torreando pass', 'As the feet come off, move them aside and go around.')],
  ['Elbow escape, then come up', 'Mount|Bottom',
    them('They spread their knees wide and stay low.'),
    me('Elbow-knee escape', 'A wide base is hard to bridge but leaves room under the thigh. Turn to your side, frame on the knee and pull yours through.'),
    me('Knee shield', 'Half guard is only better than mount if you’re on your side. The shield keeps you there.'),
    them('They drive in to flatten you.'),
    me('Underhook sweep', 'Their weight comes over you with the armpit open. Get under it, come up to your knees and keep driving.')],
  ['High mount to the back', 'Mount|Top',
    me('High mount', 'Knees up under the armpits. They can’t bridge well, so they start to turn.'),
    them('They turn onto their side to get out.'),
    me('Mount to back take', 'Turning gives you their back. Let them turn, follow with the seatbelt, and slide the bottom hook in.'),
    me('Seatbelt control', 'Don’t rush the neck. If your chest stays tight, you’ll have time.'),
    me('Rear naked choke', 'Under the chin, not over it. Pull your elbows back and expand your chest.')],
  ['High mount to cross choke', 'Mount|Top',
    me('High mount', 'Climb until their elbows are above your knees. They can’t help themselves without giving up something.'),
    them('They keep their elbows glued to their ribs.'),
    me('Cross collar choke from mount', 'Arms that guard the ribs aren’t guarding the neck. Get the first hand deep in the collar, then the second, and bring your chest down.')],
  ['Two hands on your choking arm', 'Back|Top',
    me('Seatbelt control', 'Over one shoulder, under the other arm, hands together. Your head goes next to theirs so they can’t turn.'),
    them('They grab your choking arm with both hands.'),
    me('Arm trap choke', 'Both of their hands are on one arm, so pin one with your leg. Now they’re defending a choke with a single hand.')],
  ['When the chin stays down', 'Back|Top',
    me('Seatbelt control', 'Get settled and feel what they protect.'),
    them('They tuck their chin and hide their neck.'),
    me('Bow and arrow choke', 'The collar fits under a chin that your arm can’t. Feed the lapel deep, take hold of their pants at the knee, and stretch them out.')],
  ['Turtle to the back', 'Turtle|Top',
    them('They lift their hips to start moving.'),
    me('Seatbelt back take', 'Hips up means there’s room between elbow and knee. Put your hook there while your chest stays on their back.'),
    me('Seatbelt control', 'Stay glued as you fall to the side. Losing your chest contact is how people lose the back.'),
    me('Rear naked choke', 'They’ll look at your hooks. That’s when the hand goes under the chin.')],
  ['Off your back', 'Back|Bottom',
    me('Two-on-one', 'The choke is the only emergency. Put both hands on the choking arm before you do anything else.'),
    them('They stop choking to fix their grip.'),
    me('Back escape (shoulder to the mat)', 'Slide down until your shoulders touch the mat. Their chest is off your back now, so clear the hook and turn in on top.')],
  ['Out of the front headlock', 'Front headlock|Bottom',
    me('Guillotine defense', 'Both hands on the choking wrist, chin tucked. Stop the choke before you try to leave.'),
    them('They loosen up to change their grip.'),
    me('Front headlock escape', 'The moment it’s loose, lift your head and circle to face them. Waiting lets them go behind you.')],
]

// Turns steps into something the game can walk: where each move happens, following the landings. Stops at
// the first move the game can't play from there, so a sequence of yours plays as far as it makes sense.
function walk(id, name, start, raw, extra) {
  let [pos, role] = start.split('|'), at = { pos, role }
  const steps = [], done = []
  const play = (id, where, setups) => MENU[key(where.pos, where.role)] && id && menuFor({ ...where, setups }, { [id]: 1 }).find(m => m.id === id)
  for (const [i, s] of raw.entries()) {
    if (s.who !== 'me') { steps.push(s); continue }
    const m = play(s.id, at, done)
    if (!m) break
    done.push(s.id)
    // When they react, the move usually hasn't landed: the next step answers from here. If it only makes
    // sense from where the move lands, they reacted a moment later.
    const reacts = raw[i + 1]?.who === 'them', answer = reacts && raw[i + 2]
    const lands = m.to && (!reacts || answer && !play(answer.id, at, done) && !!play(answer.id, m.to, []))
    steps.push({ ...s, at, ...(reacts && lands ? { lands } : {}) })
    if (lands) { at = m.to; done.length = 0 }
  }
  while (steps.at(-1)?.who === 'them') steps.pop()
  return { id, name, start, steps, ...extra }
}

export const TAUGHT = LINES.map(([name, start, ...steps]) => walk(slug(name), name, start,
  steps.map(([who, what, why]) => who === 'me' ? { who, id: 'c:' + slug(what), why } : { who, label: what })))
export const WRITTEN = Object.fromEntries(LINES.map(([name, , ...steps]) => [slug(name), steps.length])) // for the tests

// Your own sequences, each branch a line of its own: your words for the reactions, your notes for the why.
export function yours() {
  return S.seq.flatMap(seq => {
    const start = key(seq.position, seq.position === 'Standing' ? 'Neutral' : seq.role)
    const branches = (parent, path) => {
      const kids = seq.nodes.filter(n => (n.parentId || null) === parent)
      return kids.length ? kids.flatMap(n => branches(n.id, [...path, n])) : [path]
    }
    return branches(null, []).map(path => walk(`${seq.id}:${path.at(-1)?.id}`, seq.name, start,
      path.map(n => n.who === 'me' ? { who: 'me', id: n.techId, why: n.note || '' } : { who: 'them', label: n.label }), { mine: true }))
      .filter(l => l.steps.filter(s => s.who === 'me').length > 1 && l.steps.every(s => s.who === 'them' || techById(s.id)))
  })
}

export const allLines = () => [...TAUGHT, ...yours()]

// The next one: something you haven't rolled lately, from another position than last time. Yours come up
// about one roll in three. `from` keeps to some of your own sequences, by id.
export function pickLine({ start = '', seen = [], out = [], from = null } = {}) {
  const all = allLines(), pool = all.filter(l => !out.includes(l.id) && (!start || l.start === start) && (!from || from.includes(l.id.split(':')[0]))), last = all.find(l => l.id === seen.at(-1))
  if (!pool.length) return null
  const age = l => seen.lastIndexOf(l.id), oldest = Math.min(...pool.map(age))
  let choice = pool.filter(l => age(l) === oldest)
  const elsewhere = choice.filter(l => l.start !== last?.start)
  if (elsewhere.length) choice = elsewhere
  const own = choice.filter(l => l.mine), taught = choice.filter(l => !l.mine)
  if (own.length && taught.length) choice = Math.random() < 0.35 ? own : taught
  return choice[Math.floor(Math.random() * choice.length)]
}
