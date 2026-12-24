// What you say about a round besides the moves: why it went wrong ("I was gassed", "lost my grips") and what
// you'll do about it ("next time get the angle first"). The next-time part comes out of the story before the moves
// are read, so a move you mean to try isn't logged as one you did.
// Also why it worked, when you say that ("my timing was perfect", "he left his arm out").
// Pure: lessonsIn(text) returns { reasons, wins, tryNext, story }, story being your words with the plan blanked out.

const plain = s => ' ' + s.toLowerCase().replace(/[’‘'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' '

// Each cause you can tick, and how it's said. NOT_WHY takes out what was theirs first.
const CAUSES = {
  'Grips': /(lost|losing) (my|the) grips?|my grips? (were|was|are|is|kept|got|broke|slipp)|(couldnt|didnt|never) (get|got|hold|keep|have) (a |an |my |any |the |good )*grips?|(bad|weak|no|poor) grips|(won|broke|stripped|breaking|stripping) (the |my |all my )(grips?|grip fight)/,
  'Posture': /(no|bad|poor|lost|losing|terrible) (my )?posture|(broke|breaking|broken) (my posture|me down)|posture (was|got) (bad|broken|terrible)|my head (was )?(down|too low)/,
  'Base': /(no|bad|poor|lost|losing) (my )?(base|balance)|off balance/,
  'Frames': /(no|lost|losing|bad|weak) (my )?frames?|(didnt|couldnt|not|never|forgot to|need to|should have|stop) (get |make |build |have |keep )?(my |a |any |good )*(frames?|framing|framed)|framed? (earlier|sooner|too late)|my frames? (were|was|got|collapsed)/,
  'Timing': /too (slow|late|early)|(bad|off|wrong) timing|timing (was|is) (off|bad|wrong)|hesitated|waited too long/,
  'Hip movement': /(didnt|couldnt|wasnt|not|never) (move|moving|get|use) my hips|my hips (were|was|got) (stuck|flat|pinned|heavy|too)|(couldnt|didnt) (shrimp|hip escape)|flat on my back|flattened (me )?out|got flattened/,
  'Didn’t read the reaction': /(didnt|never) (see|expect|read|notice|saw) (it|that|him|her|them|the)|(surprised|fooled|baited) me|caught me off guard|wasnt (ready|expecting)|fell for/,
  'Rushed it': /(i|just|too|and|kept) (rushed|rushing)|too fast|(forced|forcing) (it|the)|impatient|got sloppy/,
  'Didn’t know the next step': /(didnt|dont|not sure|wasnt sure|no idea) (really )?(know )?(what|how|where)( to| i| comes)|(i|just|kind of|kinda) (froze|blanked)|got lost|ran out of ideas/,
  'Size / strength': /(too|so|way|much) (big|bigger|strong|stronger|heavy|heavier|powerful)|(overpowered|muscled|outmuscled) me|got (overpowered|muscled)/,
  'Cardio': /(i|just|got|im|getting|and|was|so|too|completely|totally) (gassed|tired|exhausted|winded|spent)|out of (breath|gas|shape)|my (cardio|gas tank|conditioning)|(no|bad|terrible) cardio|burn(ed|t) out/,
}
// What made something of yours land. The names are the answers the round screen offers (js/why.js).
const WINS = {
  'Timing': /(good|great|perfect|nice) timing|timing (was|felt|is) (really |pretty |so )?(good|great|perfect|spot on|right|on point)|(right|perfect) (time|moment)|timed it/,
  'Grips': /(good|great|strong|solid|better) grips|(got|had|won) (my|the) grips?|grips (were|felt) (really |pretty )?(good|great|strong|solid)|won the grip/,
  'Set up by another move': /(set (it |that |this |him |her |them )?up (with|by|off)|(faked|baited|threatened) (a|an|the|with|him|her|them)|chained it|as a (fake|setup))/,
  'Their mistake': /(he|she|they) (left|gave|exposed|reached|overcommitted|over committed|forgot|stuck|made a mistake|messed up)|(his|her|their) mistake/,
  'Pressure': /(good|great|heavy|solid|lots of|my) pressure/,
  'Broke their balance': /(broke|took|got) (his|her|their) (balance|base)|(he|she|they) (was|were) off balance|off balanced (him|her|them)|kuzushi/,
  'Control first': /(settled|took my time|stayed patient|was patient|(got|had) (good )?control|locked (it )?(in|down)|controlled (him|her|them) first)/,
}

// Said about them, or about what went well: never why it went wrong for you. Their size is the exception, so
// "he was too heavy" stays.
const NOT_WHY = [
  / (he|she|they|hes|shes|theyre) (was |were |is |are |got |looked |seemed )?(so |too |really |pretty |completely |totally |getting )*(gassed|tired|exhausted|winded|spent|out of breath|out of gas|fast|slow|late|early|off balance|impatient|sloppy|lost) /g,
  / (he|she|they) (just |kind of |kinda )?(hesitated|froze|blanked|panicked|rushed|waited too long|fell for|(didnt|never|couldnt|wasnt) (really )?(see|saw|know|expect|expecting|read|notice|ready)) /g,
  / (he|she|they) (had|lost|kept|has) (no|bad|poor|weak|his|her|their)( \w+)? (base|balance|posture|frames?|grips?|timing|cardio) /g,
  / (got|had|knocked|pulled|took|kept|caught) (him|her|them) (off balance|off guard) /g,
  / i (won|broke|stripped|kept|got|had) (the |his |her |their |all the |my )?(first )?(grips?|grip fight) /g,
  / (im|i was|i am) (just |way |so |much )*too (big|strong|heavy|powerful) /g,
  / my (cardio|conditioning|gas tank|grips?|frames?|base|posture|timing|hips) (was|were|felt|is|are|feels) (so |really |pretty )*(good|great|better|fine|solid|strong|perfect|tight|on point) /g,
]

// "Next time …", "I need to …", "should have …", up to where the story picks up again.
const END = String.raw`(?=[.!?\n]|,? (?:but|and then|then|and|because|cause|so) (?:he|she|they|i|we|overall)\b|,? (?:anyway|after that|overall)\b|$)`
const PLANS = [
  new RegExp(String.raw`\bnext (?:time|round|roll)\b[,:]?\s+(?!(?:i|he|she|they|we)\s+(?:passed|swept|got|hit|took|went|tried|caught|tapped|landed)\b)(\S.*?)${END}`, 'is'),
  new RegExp(String.raw`\b((?:i )?(?:(?:really|just|still|probably) )?(?:need to|gotta|have to|want to (?:try|work on)|(?:need|got) to (?:work on|remember|stop|keep)|should have|should['’]?ve|must remember to)\s+\S.*?)(?:,? (?:the )?next time)?${END}`, 'is'),
]
const LEAD = /^(?:(?:i|i['’]?ll|i['’]?m|im|we|really|just|still|probably|maybe|definitely)\s+)*(?:(?:need|want|have|got|going|try)\s+to|gotta|gonna|wanna|should(?!\s+have|['’]?ve)|will|must|remember\s+to)\s+(?:try\s+to\s+)?/i

export function lessonsIn(text) {
  const words = String(text || ''), hit = PLANS.map(re => re.exec(words)).find(Boolean)
  const said = plain(words), mine = NOT_WHY.reduce((s, re) => s.replace(re, ' '), said)
  const reasons = Object.keys(CAUSES).filter(k => new RegExp(` (?:${CAUSES[k].source})`).test(mine))
  const wins = Object.keys(WINS).filter(k => new RegExp(` (?:${WINS[k].source})`).test(said))
  if (!hit) return { reasons, wins, tryNext: '', story: words }
  const plan = hit[1].replace(LEAD, '').replace(/^i\s+(?=should)/i, '').replace(/\s+/g, ' ').trim()
  return { reasons, wins, tryNext: plan && plan[0].toUpperCase() + plan.slice(1), story: words.slice(0, hit.index) + ' '.repeat(hit[0].length) + words.slice(hit.index + hit[0].length) }
}
