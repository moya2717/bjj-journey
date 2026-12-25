// Logging a round: the moves each of you went for and how they ended, on one screen (board.js). That and how it went is
// all it asks. You can say it instead, and the app fills in the same lists from your words. Who it was with is one
// tap at the top, and everything else (where it happened, what went wrong, what's next) waits folded on one last screen.
// The class form does this for the rounds you pick, the roll form for a roll on its own. Each part is a question
// (data-ask); k prefixes its fields ("r2_"), and `it` is what the heading calls the round.
import { S } from './store.js'
import { BELTS, REASONS, SIZES, STYLES } from './vocab.js'
import { fixAt } from './fixes.js'
import { $, $$, esc, plural, trunc, uniq } from './util.js'
import { ask, chipsEl, field, selectEl, techSelect } from './sheet.js'
import { chainBuilder, loadChain, movesIn, readChain, setChainStart, usualSpots } from './picker.js'
import { chainSteps, fillDetails, hear, missChips } from './describe.js'
import { lessonsIn } from './lessons.js'
import { boardHtml, causesOf, seatBoard, verdictOf, wireBoards } from './board.js'
import { nodeDepth, partnerProfile, seqById, sizeLabel, treeOrder } from './model.js'
import { partnerPicker, recentPartners } from './partners.js'
import { cuesForRoll, spotOf } from './classnotes.js'
import { coachChips } from './views/classnotes.js'
import { title } from './views/baseline.js'
import { still } from './still.js'
import { unclear } from './where.js'

export const TAPS = { worked: 'Worked', partial: 'Partly', broke: 'Broke down' }
export const resultChips = (name, value = '') => `<div class="chips result-chips">${Object.entries(TAPS).map(([k, label]) =>
  `<label class="chip r-${k}"><input type="radio" name="${name}" value="${k}" ${k === value ? 'checked' : ''} data-untoggle><span>${label}</span></label>`).join('')}</div>`

const EXAMPLE = 'Rolled with Sam. He shot a double and I sprawled. I passed with a knee cut, my timing was good. Then he got me in a guillotine because I rushed it. Next time settle first.'
const QUESTIONS = { who: 'Who was it with?', where: 'Where it happened, and in what order', why: 'What went wrong?', next: 'What will you try next time?' }

export function stepOptions(seqId, selected, first = 'Whole sequence') {
  const seq = seqById(seqId)
  if (!seq) return '<option value="">Pick a sequence first</option>'
  return `<option value="">${esc(first)}</option>` + treeOrder(seq).map(n =>
    `<option value="${n.id}" ${n.id === selected ? 'selected' : ''}>${' '.repeat(nodeDepth(seq, n))}${n.who === 'them' ? 'They: ' : 'You: '}${esc(trunc(n.label, 60))}</option>`).join('')
}
const seqOptions = () => [{ value: '', label: 'None' }, ...S.seq.map(s => ({ value: s.id, label: s.name }))]

// An answer folds down to one line you can tap to change, and so does a question you haven't answered: none of these
// is needed to save.
const answers = {
  who: ({ partner, level, size }) => [partner, level && level !== 'Unknown' && level.toLowerCase() + ' belt', sizeLabel(size)].filter(Boolean).join(', ').replace(/^/, 'With ').replace(/^With $/, ''),
  where: ({ position, role, chain = [] }) => position ? `${position}${role && role !== 'Neutral' ? ', ' + role.toLowerCase() : ''}${chain.length > 1 ? `, ${chain.length} moves in order` : ''}` : '',
  why: ({ reasons = [] }) => reasons.length ? 'What went wrong: ' + reasons.join(', ').toLowerCase() : '',
  next: ({ tryNext }) => tryNext ? 'Next time: ' + tryNext : '',
}
const fold = (q, r, html, extra = '') => `<details class="tell-fold" data-fold-q="${q}" ${extra} ${answers[q](r) ? '' : 'data-empty'}><summary>${esc(answers[q](r) || QUESTIONS[q])}</summary><div>${html}</div></details>`

// Who it was, one tap: the people you roll with most lately, or a name.
const withRow = (k, name) => {
  const names = recentPartners().slice(0, 6)
  return `<div class="board-with" data-with-row="${k}"><div class="pick-chips partner-chips">${names.map(n => `<button type="button" class="pick-chip" data-with="${esc(n)}" aria-pressed="${n === name}">${esc(n)}</button>`).join('')}
    <button type="button" class="pick-chip more" data-with-new>${names.length ? 'Someone else' : 'Who was it with?'}</button></div>
    <input type="text" data-with-name list="partner-list" autocomplete="off" placeholder="Name or nickname" aria-label="Who was it with?" value="${esc(names.includes(name) ? '' : name)}" ${name && !names.includes(name) ? '' : 'hidden'}></div>`
}

// went is the "how did it go?" chips.
export function tellFields(k, r = {}, { it = '', hint = '', note = '', went = '' } = {}) {
  return {
    moves: ask(k + 'moves', `<div class="tell" data-told="${k}"><h3 class="tell-title">What happened${it && ' in ' + it}?</h3>
      ${withRow(k, r.partner || '')}
      <details class="say" ${r.what ? 'open' : ''}><summary>${r.what ? 'In your words' : 'Rather say it?'}</summary><div><textarea name="${k}what" rows="4" aria-label="What happened, in your words" placeholder="${esc(EXAMPLE)}">${esc(r.what)}</textarea>
        <p class="hint">Type it, or tap the mic on your keyboard. Your words are kept as the note.</p>
        <button type="button" class="btn sm" data-tell-again>Fill in the moves</button></div></details>
      <div data-describe="${k}" data-heard aria-live="polite"></div>
      ${boardHtml(k)}</div>`),
    went: ask(k + 'went', `<fieldset><legend>How did it go?</legend>${went}<p class="hint" data-guess="${k}" hidden>That’s my guess from the moves. Tap another to change it.</p></fieldset><div data-where="${k}"></div>`),
    rest: ask(k + 'rest', '<div class="tell-rest"><h3 class="tell-title">Anything else?</h3><p class="hint">Only if you want to. You can save any time.</p></div>'),
    who: ask(k + 'who', fold('who', r, `${partnerPicker(k, r.partner, { label: 'Name', note })}
      <div class="grid2">${field('Their belt', selectEl(k + 'level', BELTS, r.level || 'Unknown'))}${field('Their size', selectEl(k + 'size', [{ value: '', label: 'Not noted' }, ...SIZES], r.size || ''))}</div>`)),
    where: ask(k + 'where', fold('where', r, chainBuilder(k, r, hint, true))),
    why: ask(k + 'why', fold('why', r, chipsEl(k + 'reasons', REASONS, r.reasons || []), r.result === 'worked' ? 'hidden' : '')),
    next: ask(k + 'next', fold('next', r, `<textarea name="${k}tryNext" rows="2" aria-label="${QUESTIONS.next}" placeholder="Crossface first, then cut">${esc(r.tryNext)}</textarea><div data-cues>${cues(r)}</div>`)),
    more: `<details class="more" ${(r.styles || []).length || r.seqId || r.techId ? 'open' : ''}><summary>Their style, the sequence you ran</summary><div>
      <fieldset><legend>Their style</legend>${chipsEl(k + 'styles', STYLES, r.styles || [])}</fieldset>
      <div class="grid2">${field('Sequence you ran', selectEl(k + 'seqId', seqOptions(), r.seqId))}${field('Step it reached', `<select name="${k}nodeId">${stepOptions(r.seqId, r.nodeId)}</select>`)}</div>
      ${field('Main move (if not in a sequence)', techSelect(k + 'techId', r.techId || ''))}</div></details>`,
  }
}
const again = label => `<button type="button" class="btn sm ghost" data-tell-again>${label}</button>`

// Ready to tap as the thing to try: your instructor's cues for where it went wrong, then a fix or two for each cause.
const fixes = (reasons, k) => reasons.flatMap(x => (fixAt(x, k)?.cues || []).slice(0, reasons.length > 1 ? 1 : 3)).slice(0, 4).map(c => `<button type="button" class="pick-chip" data-cue="${esc(c)}">${esc(c)}</button>`).join('')
function cues(r) {
  const coach = coachChips(cuesForRoll(r)), app = fixes(r.reasons || [], spotOf(r))
  return coach + (coach && app ? '<p class="flow-sub">Or a general fix</p>' : '') + (app && `<div class="pick-chips">${app}</div>`)
}

const ASKED = ['who', 'where', 'why', 'next']
const boxOf = (form, k) => $(`[data-told="${k}"]`, form)
const chainOf = (form, k) => $(`[data-chain="${k}"]`, form)
const partOf = (form, k, q) => $(`[data-ask="${k}${q}"]`, form)

// Two screens: the moves and how it went, then everything you could add. When it worked there's nothing to fix, so
// those questions go away.
export const tellSteps = (form, k) => {
  const worked = form.elements[k + 'result'].value === 'worked'
  return [['moves', 'went'], ['rest', ...ASKED.filter(q => !(worked && (q === 'why' || q === 'next')))]].map(qs => qs.map(q => k + q))
}

const answersNow = (form, k) => {
  const fd = new FormData(form)
  return { ...readChain(chainOf(form, k)), partner: fd.get(k + 'partner')?.trim(), level: fd.get(k + 'level'), size: fd.get(k + 'size'), reasons: fd.getAll(k + 'reasons'), tryNext: fd.get(k + 'tryNext')?.trim() }
}

// Why something landed, when your words said so and there's only one move it can be about: the only one that landed in
// that sentence, or in the whole round.
function becauseOf(text, got) {
  const out = {}, about = (moves, said) => [['landed', said.wins], ['caughtBy', said.reasons]].forEach(([outcome, tags]) => {
    const ids = uniq(moves.filter(m => m.outcome === outcome).map(m => m.techId)), k = `${outcome} ${ids[0]}`
    if (ids.length === 1 && tags.length && !out[k]) out[k] = { tags, note: '' }
  })
  for (const { 0: words, index } of text.matchAll(/[^.!?\n]+/g)) about(got.chain.filter(m => m.span?.[0] >= index && m.span[0] < index + words.length), lessonsIn(words))
  if (!Object.keys(out).length) about(got.chain, got)
  return out
}

// Reads your words into the lists. Moves you counted by hand stay, unless you ask for them to be replaced.
function listen(form, k, replace = false) {
  const box = boxOf(form, k), text = form.elements[k + 'what'].value.trim(), heard = $('[data-heard]', box), chain = chainOf(form, k)
  if (text === box.dataset.read && !replace) return
  box.dataset.read = text
  heard.innerHTML = ''
  if (!text) return
  const got = hear(text), before = JSON.parse(box.dataset.filled || '{}'), found = got.chain.length + got.stops.length
  const now = () => JSON.stringify(movesIn(chain)), yours = !replace && movesIn(chain).moves.length && now() !== before.moves
  if ((got.position || found) && !yours) {
    loadChain(chain, { ...chainSteps(got), loose: got.stops.map(m => ({ techId: m.techId, outcome: 'stopped' })), because: becauseOf(text, got), brief: true })
    before.moves = now()
    $(`[data-board="${k}"]`, form).dataset.open = ''
    chain.closest('details.more')?.setAttribute('open', '')
  }
  fillDetails(form, k, got, before)
  box.dataset.filled = JSON.stringify(before)
  box.dataset.heardAt = Date.now()
  sumUp(form, k)
  heard.innerHTML = `<p class="tell-got">${yours && found ? 'I kept the moves you tapped in.' : found ? `<b>Here’s what I heard:</b> ${plural(found, 'move')}. Fix anything that’s off, then save.` : '<b>I kept your words,</b> but didn’t catch any moves in them. Tap them in below.'}</p>
    ${yours && found ? again('Use the moves from these words') : ''}${missChips(got)}`
}

// When the moves don't say where it happened, one tap does. The question stays, with your answer on it, until you move on.
function askWhere(form, k, now) {
  const at = spotOf(now), mine = !now.chain.length && at && at === boxOf(form, k).dataset.placed
  const q = unclear({ ...now, ...(mine ? { position: '', role: '' } : {}), result: form.elements[k + 'result'].value }, usualSpots())
  $(`[data-where="${k}"]`, form).innerHTML = q ? `<fieldset class="ask-where"><legend>${esc(q.text)} <span class="hint">Skip it if you like</span></legend>
    <div class="chips pics res-spots">${q.spots.map(x => `<button type="button" class="pill" data-spot="${esc(x)}" aria-pressed="${mine && x === at}">${still(x)}<span>${esc(title(x))}</span></button>`).join('')}</div></fieldset>` : ''
}

// Every fold's line, the ideas for next time, and my guess at how it went, after anything changes.
function sumUp(form, k) {
  const now = answersNow(form, k)
  guess(form, k, now.moves)
  askWhere(form, k, now)
  ASKED.forEach(q => { const d = $('details', partOf(form, k, q)), line = answers[q](now); $('summary', d).textContent = line || QUESTIONS[q]; d.toggleAttribute('data-empty', !line) })
  $('[data-cues]', partOf(form, k, 'next')).innerHTML = cues({ ...now, result: form.elements[k + 'result']?.value })
}

// How it went follows the moves until you tap an answer yourself.
function guess(form, k, moves) {
  const box = boxOf(form, k), value = form.elements[k + 'result'].value, mine = box.dataset.lastGuess || ''
  if (value !== mine) return
  const to = box.dataset.lastGuess = verdictOf(moves)
  setResult(form, k, to)
  $(`[data-guess="${k}"]`, form).hidden = !to
}

function setResult(form, k, to) {
  if (form.elements[k + 'result'].value === to) return
  const input = $$(`input[name="${k}result"]`, form).find(i => to ? i.value === to : i.checked)
  input.checked = !!to
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

// Words you typed and then went straight to Save: what was heard in them shows first. Returns the question to go to, if any.
export function unchecked(form) {
  const box = $$('[data-told]', form).find(b => Date.now() - (+b.dataset.heardAt || 0) < 600)
  return box ? box.dataset.told + 'moves' : ''
}

const tellOne = (form, k) => {
  seatBoard(form, k, form.elements[k + 'partner'].value.trim())
  sumUp(form, k)
}

export function wireTell(form) {
  wireBoards(form)
  $$('[data-told]', form).forEach(box => tellOne(form, box.dataset.told))
  form.addEventListener('told', e => tellOne(form, e.target.dataset.told)) // a round that joined the form later
  form.addEventListener('moves', e => {
    const k = e.target.dataset.chain
    if (!boxOf(form, k)) return
    // What let a move through is also what went wrong.
    const causes = causesOf(readChain(e.target).because), was = JSON.parse(boxOf(form, k).dataset.causes || '[]')
    $$(`input[name="${k}reasons"]`, form).forEach(i => { if (causes.includes(i.value)) i.checked = true; else if (was.includes(i.value)) i.checked = false })
    boxOf(form, k).dataset.causes = JSON.stringify(causes)
    sumUp(form, k)
  })
  form.addEventListener('change', e => {
    const [, k = '', name] = /^(r\d+_)?(what|result|went|reasons|partner|level|size|tryNext|seqId)$/.exec(e.target.name) || [], value = e.target.value
    const typed = e.target.matches('[data-with-name]') && e.target.closest('[data-with-row]').dataset.withRow
    if (typed || typed === '') return setPartner(form, typed, value.trim())
    if (!name || !boxOf(form, k)) return
    if (name === 'what') return listen(form, k)
    if (name === 'result') {
      const now = form.elements[k + 'result'].value
      $('details', partOf(form, k, 'why')).hidden = now === 'worked'
      $$(`input[name="${k}went"]`, form).forEach(i => i.checked = i.value === now)
      if (now !== (boxOf(form, k).dataset.lastGuess || '')) $(`[data-guess="${k}"]`, form).hidden = true
    }
    // In the class form each round has its tap up in the list; the one on this screen is the same answer.
    if (name === 'went') setResult(form, k, e.target.checked ? value : '')
    if (name === 'partner') { fillFromPartner(form, k, value); showWith(form, k, value.trim()); seatBoard(form, k, value.trim()) }
    if (name === 'seqId') {
      const seq = seqById(value)
      form.elements[k + 'nodeId'].innerHTML = stepOptions(value, '')
      if (seq) setChainStart(chainOf(form, k), seq.position, seq.role)
    }
    sumUp(form, k)
  })
  form.addEventListener('click', e => {
    const cue = e.target.closest('[data-cue]'), redo = e.target.closest('[data-tell-again]'), spot = e.target.closest('[data-spot]'), row = e.target.closest('[data-with-row]')
    if (cue) { const box = $('textarea', cue.closest('.ask-part')); box.value = cue.dataset.cue; box.dispatchEvent(new Event('change', { bubbles: true })) }
    if (spot) {
      const { where: k } = spot.closest('[data-where]').dataset, to = spot.getAttribute('aria-pressed') === 'true' ? '' : spot.dataset.spot
      boxOf(form, k).dataset.placed = to
      setChainStart(chainOf(form, k), ...(to ? to.split('|') : ['', '']))
    }
    if (redo) { const k = redo.closest('[data-told]').dataset.told; listen(form, k, true); delete boxOf(form, k).dataset.heardAt }
    if (row && e.target.closest('[data-with]')) { const { with: name } = e.target.closest('[data-with]').dataset, k = row.dataset.withRow; setPartner(form, k, form.elements[k + 'partner'].value === name ? '' : name) }
    if (row && e.target.closest('[data-with-new]')) { const input = $('[data-with-name]', row); input.hidden = false; input.focus() }
  })
}

function setPartner(form, k, name) {
  const input = form.elements[k + 'partner']
  if (input.value === name) return
  input.value = name
  input.dispatchEvent(new Event('change', { bubbles: true }))
}
function showWith(form, k, name) {
  const row = $(`[data-with-row="${k}"]`, form), chips = $$('[data-with]', row), known = chips.some(b => b.dataset.with === name), input = $('[data-with-name]', row)
  chips.forEach(b => b.setAttribute('aria-pressed', b.dataset.with === name))
  input.value = known ? '' : name
  input.hidden = known || !name
}

export function fillFromPartner(form, k, name) {
  // Someone new keeps the belt you picked for them, but never the last partner's.
  const known = partnerProfile(name), box = partOf(form, k, 'who'), p = known || {}
  if (!known && !box.dataset.filled) return
  box.dataset.filled = known ? '1' : ''
  form.elements[k + 'level'].value = p.level || 'Unknown'
  form.elements[k + 'size'].value = p.size || ''
  $$(`input[name="${k}styles"]`, form).forEach(c => c.checked = (p.styles || []).includes(c.value))
}

// What you told, as a roll's own fields. Anything you left alone stays blank.
export function readTell(fd, form, k, result) {
  const g = name => String(fd.get(k + name) || '').trim(), { position, role, moves, chain, because } = readChain(chainOf(form, k))
  return {
    level: g('level') || 'Unknown', size: g('size'), styles: fd.getAll(k + 'styles'), position, role, moves, chain, because, result,
    seqId: g('seqId'), nodeId: g('seqId') ? g('nodeId') : '', techId: g('techId'), reasons: result === 'worked' ? [] : fd.getAll(k + 'reasons'),
    what: g('what'), tryNext: g('tryNext').replace(/\s+/g, ' '),
  }
}
