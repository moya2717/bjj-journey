// What you say about a round besides the moves: why it went wrong ("I was gassed", "lost my grips") and what
// you'll do about it ("next time get the angle first"). The next-time part comes out of the story before the moves
// are read, so a move you mean to try isn't logged as one you did.
// Pure: lessonsIn(text) returns { reasons, tryNext, story }, story being your words with the plan blanked out.

const plain = s => ' ' + s.toLowerCase().replace(/[’‘'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' '

// Each cause you can tick, and how it's said. "He was gassed" isn't yours, so tiredness needs to be about you.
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
const THEIRS = / (he|she|they|hes|shes|theyre) (was |were |is |are |got |looked |seemed )?(so |too |really |pretty |completely |totally |getting )*(gassed|tired|exhausted|winded|spent|out of breath|out of gas) /g
const FINE = / my (cardio|conditioning|gas tank) (was|felt|is|feels) (really |pretty )?(good|great|better|fine|solid) /g

// "Next time …", "I need to …", "should have …", up to where the story picks up again.
const END = String.raw`(?=[.!?\n]|,? (?:but|and then|then|and|because|cause|so) (?:he|she|they|i|we|overall)\b|,? (?:anyway|after that|overall)\b|$)`
const PLANS = [
  new RegExp(String.raw`\bnext (?:time|round|roll)\b[,:]?\s+(?!(?:i|he|she|they|we)\s+(?:passed|swept|got|hit|took|went|tried|caught|tapped|landed)\b)(\S.*?)${END}`, 'is'),
  new RegExp(String.raw`\b((?:i )?(?:(?:really|just|still|probably) )?(?:need to|gotta|have to|want to (?:try|work on)|(?:need|got) to (?:work on|remember|stop|keep)|should have|should['’]?ve|must remember to)\s+\S.*?)(?:,? (?:the )?next time)?${END}`, 'is'),
]
const LEAD = /^(?:(?:i|i['’]?ll|i['’]?m|im|we|really|just|still|probably|maybe|definitely)\s+)*(?:(?:need|want|have|got|going|try)\s+to|gotta|gonna|wanna|should(?!\s+have|['’]?ve)|will|must|remember\s+to)\s+(?:try\s+to\s+)?/i

export function lessonsIn(text) {
  const words = String(text || ''), hit = PLANS.map(re => re.exec(words)).find(Boolean)
  const said = plain(words).replace(THEIRS, ' ').replace(FINE, ' ')
  const reasons = Object.keys(CAUSES).filter(k => new RegExp(` (?:${CAUSES[k].source})`).test(said))
  if (!hit) return { reasons, tryNext: '', story: words }
  const plan = hit[1].replace(LEAD, '').replace(/^i\s+(?=should)/i, '').replace(/\s+/g, ' ').trim()
  return { reasons, tryNext: plan && plan[0].toUpperCase() + plan.slice(1), story: words.slice(0, hit.index) + ' '.repeat(hit[0].length) + words.slice(hit.index + hit[0].length) }
}
