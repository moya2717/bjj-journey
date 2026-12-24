// Why a move landed: the few answers worth one tap, by the kind of move. For yours, what made it work. For theirs,
// what let it through, in the same words as "What went wrong?" (REASONS), so an answer here counts there too and
// brings up the same fixes and your instructor's cues.
export const WHY = {
  landed: {
    Takedown: ['Timing', 'Grips', 'Broke their balance', 'Set up by another move', 'Their mistake'],
    Pass: ['Pressure', 'Grips', 'Timing', 'Set up by another move', 'Their mistake'],
    Sweep: ['Broke their balance', 'Grips', 'Timing', 'Set up by another move', 'Their mistake'],
    Submission: ['Control first', 'Grips', 'Timing', 'Set up by another move', 'Their mistake'],
    Escape: ['Frames', 'Hip movement', 'Timing', 'Grips', 'Their mistake'],
    Control: ['Pressure', 'Grips', 'Timing', 'Set up by another move', 'Their mistake'],
  },
  caughtBy: {
    Takedown: ['Base', 'Grips', 'Timing', 'Didn’t read the reaction', 'Size / strength'],
    Pass: ['Frames', 'Hip movement', 'Grips', 'Timing', 'Didn’t read the reaction'],
    Sweep: ['Base', 'Posture', 'Grips', 'Didn’t read the reaction', 'Rushed it'],
    Submission: ['Didn’t read the reaction', 'Posture', 'Grips', 'Rushed it', 'Timing'],
    Escape: ['Base', 'Timing', 'Rushed it', 'Grips', 'Didn’t know the next step'],
    Control: ['Frames', 'Hip movement', 'Timing', 'Grips', 'Didn’t read the reaction'],
  },
}
const LIKE = { Retention: 'Escape', Transition: 'Control', Movement: 'Control' }

// How each answer reads on a button.
const SAID = {
  landed: { 'Broke their balance': 'Broke their balance', 'Set up by another move': 'Set it up first', 'Control first': 'Had control first', 'Hip movement': 'Moved my hips', Frames: 'Good frames', Grips: 'My grips', Timing: 'Good timing' },
  caughtBy: { Grips: 'Lost my grips', Timing: 'I was late', Base: 'Off balance', Frames: 'No frames', Posture: 'Bad posture', 'Hip movement': 'Hips stuck', 'Didn’t read the reaction': 'Didn’t see it coming', 'Rushed it': 'I rushed', 'Didn’t know the next step': 'Didn’t know what to do', 'Size / strength': 'Too strong' },
}

export const whysFor = (outcome, type) => WHY[outcome]?.[LIKE[type] || type] || WHY[outcome]?.Control || []
export const whySaid = (outcome, tag) => SAID[outcome]?.[tag] || tag
export const whyLine = (outcome, { tags = [], note = '' } = {}) => [...tags.map(t => whySaid(outcome, t)), note].filter(Boolean).join(', ')
