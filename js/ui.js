import { today, ym } from './util.js'

// What's on screen right now. Not saved; resets on launch.
export const UI = {
  view: 'overview',
  calMonth: ym(new Date()),
  calDay: today(),
  journalQ: '',
  thoughtQ: '',
  rollPos: '',
  rollRes: '',
  seqSel: null,
  seqNode: null,
  gpPick: {}, // the move each Game plan gap's actions use
  gpAt: '', // the position a Game plan edge jumps to
  quiz: null,
  scenario: null,
  sim: null,
  simSetup: null,
  simLine: null, // the sequence the next roll is built around
  libQ: '',
  libGroup: '',
  libScope: 'mine',
  resQ: '', // the search in Resources
  recall: null, // the class you're bringing back, and your taps so far
  chart: null, // the flow chart you're following, and the steps so far
  studyAt: 0, // which position Study next shows
  partnerFilter: '', // Opponents: '' everyone, 'gym' or 'rival'
  loadBy: 'week',
  gear: '', // the piece you tapped in your fighter's room
  feat: '', // the achievement that's open
  form: null, // the form you're looking back at on the power page
  axis: '', // the side of your game map that's open
  moveList: 'used', // which list of your moves shows
  movesAll: false, // since you started, not just lately
  coachAt: 0, // which thing to work on shows
  week: null, // the week that's open in Stats, 0 for this one
  move: '', // the move that's open under Best moves
  sub: {}, // the sub-screen each screen shows, '' for its tiles
  more: {}, // how many items each long list shows
}
