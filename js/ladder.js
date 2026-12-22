// The people you roll with, and how each one looks on the mat. The ladder is beaten in order, each a
// little harder and each with a game of their own. The three practice partners are always open.
//
// you: added to your odds. counter: how often they punish a miss. finish: how often their submission
// finishes when you don't defend it. scramble: how often they wriggle out before you stabilize a score.
// hold: how often they stabilize theirs. sweep: seconds the marker takes to cross the bar when you tap
// in time. tight: how small they make the green. likes and weak are read against a move's name and type: what they go for, and what gets them.

export const LADDER = [
  { id: 'noodle', name: 'Noodle', belt: 'White', style: 'Brand new, all arms and legs', tip: 'Leaves everything open. Good for trying things.',
    you: 0.12, counter: 0.3, finish: 0.3, scramble: 0.08, hold: 0.6, sweep: 1.15, tight: 1, likes: /guillotine|headlock|double leg/i, weak: null,
    says: { hi: 'Is it my turn to tap already?', win: 'Wait, I won?', lose: 'Good one. Show me that?' },
    look: { gi: '#F2B93B', trim: '#B98212', skin: '#F0C6A0', hair: '#D9772B', bulk: 0.86 } },
  { id: 'pretzel', name: 'Pretzel', belt: 'Blue', style: 'Guard player who never lies still', tip: 'Weak to takedowns and heavy, tight passes.',
    you: 0.04, counter: 0.4, finish: 0.45, scramble: 0.18, hold: 0.7, sweep: 1.05, tight: 0.92, likes: /sweep|triangle|omoplata|bolo|guard|retention/i, weak: /takedown|smash|body lock|over-under|stack|pressure/i,
    says: { hi: 'I’ll be on my back. Come find me.', win: 'Never trust a leg you can’t see.', lose: 'Untangled. Rude.' },
    look: { gi: '#1FA99A', trim: '#0F6E64', skin: '#A9714B', hair: '#1D1410', bun: true, bulk: 0.94 } },
  { id: 'sandbag', name: 'Sandbag', belt: 'Blue', style: 'Heavy pressure, never in a hurry', tip: 'Slow to post. Sweeps catch them.',
    you: -0.02, counter: 0.48, finish: 0.5, scramble: 0.17, hold: 0.85, sweep: 0.98, tight: 0.85, likes: /pass|smash|crossface|americana|arm triangle|control/i, weak: /sweep/i,
    says: { hi: 'Get comfortable.', win: 'Still breathing under there?', lose: 'Hm. You moved me.' },
    look: { gi: '#3D6FE0', trim: '#234695', skin: '#E8B48A', hair: null, beard: '#6B3A1E', bulk: 1.28 } },
  { id: 'ankles', name: 'Ankles', belt: 'Purple', style: 'Leg locker. Hide your feet', tip: 'Dives for legs and leaves their back open.',
    you: -0.06, counter: 0.55, finish: 0.6, scramble: 0.22, hold: 0.8, sweep: 0.9, tight: 0.77, likes: /heel hook|ankle|toe hold|kneebar|leg x|ashi|imanari|shin-to-shin|calf/i, weak: /back|pass/i,
    says: { hi: 'Nice feet.', win: 'Should have worn shoes.', lose: 'You can have that one. I’ll take the next foot.' },
    look: { gi: '#F0743E', trim: '#A8421A', pants: '#2B2F3A', skin: '#7A4B2E', hair: '#0F0B0A', stripe: true, bulk: 0.98 } },
  { id: 'freight', name: 'Freight', belt: 'Brown', style: 'Wrestler. Shoots, then shoots again', tip: 'Leaves the neck out. Chokes and triangles catch them.',
    you: -0.09, counter: 0.6, finish: 0.6, scramble: 0.28, hold: 0.88, sweep: 0.84, tight: 0.7, likes: /takedown|double|single|front headlock|anaconda|d’arce|seatbelt|back/i, weak: /guillotine|choke|triangle/i,
    says: { hi: 'Standing up is optional for you.', win: 'All aboard.', lose: 'Okay. That was a good stop.' },
    look: { gi: '#D8433F', trim: '#8E1F22', skin: '#D9A074', hair: '#C9A24B', band: '#F4F3EE', bulk: 1.12 } },
  { id: 'professor', name: 'The Professor', belt: 'Black', style: 'Three moves ahead of you', tip: 'No weak spot. Take the position first, then attack.',
    you: -0.13, counter: 0.68, finish: 0.7, scramble: 0.3, hold: 0.92, sweep: 0.78, tight: 0.62, likes: /./, weak: null,
    says: { hi: 'Show me what you’ve been working on.', win: 'Good. Now again, slower.', lose: 'That’s the one. Remember how it felt.' },
    look: { gi: '#4A505E', trim: '#8D94A3', skin: '#C68E5E', hair: '#C9CCD2', beard: '#C9CCD2', bulk: 1.02 } },
]

export const PRACTICE = [
  { id: 'easy', name: 'A lower belt, a bit lighter', belt: 'White', you: 0.08, counter: 0.3, finish: 0.35, scramble: 0.1, hold: 0.7, sweep: 1.1, tight: 0.95, look: { gi: '#8FB6D9', trim: '#5B85AB', skin: '#E8B48A', hair: '#4A2C1A', bulk: 0.92 } },
  { id: 'even', name: 'Your belt, your size', belt: '', you: 0, counter: 0.45, finish: 0.5, scramble: 0.2, hold: 0.8, sweep: 0.98, tight: 0.82, look: { gi: '#3D6FE0', trim: '#234695', skin: '#A9714B', hair: '#1D1410', bulk: 1 } },
  { id: 'tough', name: 'A heavier, higher belt', belt: 'Brown', you: -0.1, counter: 0.6, finish: 0.65, scramble: 0.3, hold: 0.9, sweep: 0.84, tight: 0.68, look: { gi: '#5A6472', trim: '#8D94A3', skin: '#D9A074', hair: '#2A1D15', beard: '#2A1D15', bulk: 1.2 } },
]

export const PARTNERS = Object.fromEntries([...LADDER, ...PRACTICE].map(p => [p.id, p]))

// Who's next: the first on the ladder you haven't beaten, or null once you've cleared it.
export const nextUp = beaten => LADDER.find(p => !beaten.includes(p.id)) || null
export const isOpen = (id, beaten) => { const i = LADDER.findIndex(p => p.id === id); return i <= 0 || beaten.includes(id) || beaten.includes(LADDER[i - 1].id) }
