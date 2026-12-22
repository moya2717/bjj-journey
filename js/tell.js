// Telling about one round, once. You type or say what happened, the app fills in what it heard, you check it on one
// screen, and it asks only for what your words left out. Leave the box empty and it asks everything, to tap through.
// The class form does this for the rounds you pick, the roll form for a roll on its own. Each part is a question
// (data-ask); k prefixes its fields ("r2_"), and `it` is what the questions call the round.
import { S } from './store.js'
import { BELTS, REASONS, RESULTS, SIZES, STYLES } from './vocab.js'
import { FIXES } from './fixes.js'
import { $, $$, esc, trunc } from './util.js'
import { ask, chipsEl, field, selectEl, techSelect } from './sheet.js'
import { chainBuilder, loadChain, readChain, setChainStart } from './picker.js'
import { chainSteps, fillDetails, hear, missChips } from './describe.js'
import { nodeDepth, partnerProfile, seqById, sizeLabel, treeOrder } from './model.js'
import { partnerPicker } from './partners.js'
import { cuesForRoll } from './classnotes.js'
import { coachChips } from './views/classnotes.js'

export const TAPS = { worked: 'Worked', partial: 'Partly', broke: 'Broke down' }
export const resultChips = (name, value = '') => `<div class="chips result-chips">${Object.entries(TAPS).map(([k, label]) =>
  `<label class="chip r-${k}"><input type="radio" name="${name}" value="${k}" ${k === value ? 'checked' : ''} data-untoggle><span>${label}</span></label>`).join('')}</div>`

const EXAMPLE = 'Rolled with Sam, a blue belt. I pulled guard and hit a scissor sweep to mount, then he bridged and got me in a guillotine. I rushed it. Next time settle the mount first.'
const QUESTIONS = { who: 'Who was it with?', why: 'What went wrong?', next: 'What will you try next time?' }

export function stepOptions(seqId, selected, first = 'Whole sequence') {
  const seq = seqById(seqId)
  if (!seq) return '<option value="">Pick a sequence first</option>'
  return `<option value="">${esc(first)}</option>` + treeOrder(seq).map(n =>
    `<option value="${n.id}" ${n.id === selected ? 'selected' : ''}>${' '.repeat(nodeDepth(seq, n))}${n.who === 'them' ? 'They: ' : 'You: '}${esc(trunc(n.label, 60))}</option>`).join('')
}
const seqOptions = () => [{ value: '', label: 'None' }, ...S.seq.map(s => ({ value: s.id, label: s.name }))]

// An answer folds down to one line you can tap to change; a question with no answer yet stays open.
const answers = {
  who: ({ partner, level, size }) => [partner, level && level !== 'Unknown' && level.toLowerCase() + ' belt', sizeLabel(size)].filter(Boolean).join(', ').replace(/^/, 'With ').replace(/^With $/, ''),
  why: ({ reasons = [] }) => reasons.length ? 'What went wrong: ' + reasons.join(', ').toLowerCase() : '',
  next: ({ tryNext }) => tryNext ? 'Next time: ' + tryNext : '',
}
const fold = (q, r, html, extra = '') => `<details class="tell-fold" data-fold-q="${q}" ${extra} ${answers[q](r) ? '' : 'open'}><summary>${esc(answers[q](r) || QUESTIONS[q])}</summary><div>${html}</div></details>`

// went is the "how did it go?" chips; rated says you've already tapped it, so tapping through doesn't ask again.
export function tellFields(k, r = {}, { it = '', hint = '', note = '', went = '', rated = false } = {}) {
  return {
    tell: ask(k + 'tell', `<div class="tell" data-tell="${k}" ${rated ? 'data-rated' : ''}><label class="field"><span class="field-label">What happened${it && ' in ' + it}?</span><textarea name="${k}what" rows="6" placeholder="${esc(EXAMPLE)}">${esc(r.what)}</textarea></label>
      <p class="hint">Type it, or tap the mic on your keyboard and just say it. Who it was, where it started, what you hit, what caught you.</p>
      <button type="button" class="link small" data-answer data-tap-through>I’d rather tap through it</button></div>`),
    heard: ask(k + 'heard', `<div data-describe="${k}" data-heard aria-live="polite">${r.what && !r.chain?.length && !r.moves?.length ? again('Pick the moves out of your words') : ''}</div>`),
    went: ask(k + 'went', `<fieldset><legend>How did it go?</legend>${went}</fieldset>`),
    where: ask(k + 'where', `<fieldset><legend>Where did it turn?</legend>${chainBuilder(k, r, hint)}</fieldset>`),
    who: ask(k + 'who', fold('who', r, `${partnerPicker(k, r.partner, { label: 'Name', note })}
      <div class="grid2">${field('Their belt', selectEl(k + 'level', BELTS, r.level || 'Unknown'))}${field('Their size', selectEl(k + 'size', [{ value: '', label: 'Not noted' }, ...SIZES], r.size || ''))}</div>`)),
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
const fixes = reasons => reasons.flatMap(x => (FIXES[x]?.cues || []).slice(0, reasons.length > 1 ? 1 : 3)).slice(0, 4).map(c => `<button type="button" class="pick-chip" data-cue="${esc(c)}">${esc(c)}</button>`).join('')
function cues(r) {
  const coach = coachChips(cuesForRoll(r)), app = fixes(r.reasons || [])
  return coach + (coach && app ? '<p class="flow-sub">Or a general fix</p>' : '') + (app && `<div class="pick-chips">${app}</div>`)
}

const ASKED = ['where', 'who', 'why', 'next']
const boxOf = (form, k) => $(`[data-tell="${k}"]`, form)
const partOf = (form, k, q) => $(`[data-ask="${k}${q}"]`, form)

// What to ask, in order. After you've told it: one screen with everything it heard, then only what's missing.
// When it worked there's nothing to fix, so those questions go away.
export function tellSteps(form, k) {
  const box = boxOf(form, k), worked = form.elements[k + 'result'].value === 'worked', ask = qs => qs.filter(q => !(worked && (q === 'why' || q === 'next'))).map(q => [k + q])
  if (box.dataset.known == null) return [[k + 'tell'], ...('rated' in box.dataset ? [] : [[k + 'went']]), ...ask(['who', 'where', 'why', 'next'])]
  const known = box.dataset.known.split(' ')
  return [[k + 'tell'], ['heard', 'went', ...ASKED.filter(q => known.includes(q))].map(q => k + q), ...ask(ASKED.filter(q => !known.includes(q)))]
}

const answersNow = (form, k) => {
  const fd = new FormData(form)
  return { partner: fd.get(k + 'partner')?.trim(), level: fd.get(k + 'level'), size: fd.get(k + 'size'), reasons: fd.getAll(k + 'reasons'), tryNext: fd.get(k + 'tryNext')?.trim() }
}

// Reads your words into the form. Moves you put in or changed by hand stay, unless you ask for them to be replaced.
function listen(form, k, replace = false) {
  const box = boxOf(form, k), text = form.elements[k + 'what'].value.trim(), heard = $('[data-heard]', partOf(form, k, 'heard')), chain = $(`[data-chain="${k}"]`, form)
  if (text === box.dataset.read && !replace) return
  box.dataset.read = text
  if (!text) { delete box.dataset.known; heard.innerHTML = ''; return }
  const got = hear(text), before = JSON.parse(box.dataset.filled || '{}')
  const yours = !replace && readChain(chain).chain.length && chain.dataset.state !== before.chain
  if (got.position && !yours) {
    loadChain(chain, { ...chainSteps(got), brief: true })
    before.chain = chain.dataset.state
    chain.closest('details.more')?.setAttribute('open', '')
  }
  fillDetails(form, k, got, before)
  box.dataset.filled = JSON.stringify(before)
  const now = answersNow(form, k), known = ASKED.filter(q => q === 'where' ? readChain(chain).position : answers[q](now))
  box.dataset.known = known.join(' ')
  Object.keys(answers).forEach(q => { $('details', partOf(form, k, q)).open = !known.includes(q) })
  sumUp(form, k)
  heard.innerHTML = `<p class="tell-got">${known.length || got.result ? `<b>Here’s what I heard.</b> Fix anything that’s off, then save.${known.length < ASKED.length ? ' Next asks what you left out.' : ''}` : '<b>I kept your words,</b> but didn’t catch any moves in them. A few quick questions instead.'}</p>
    ${yours && got.chain.length ? again('Use the moves from these words') : ''}${missChips(got)}`
}

function sumUp(form, k) {
  const now = answersNow(form, k)
  Object.keys(answers).forEach(q => { $('summary', partOf(form, k, q)).textContent = answers[q](now) || QUESTIONS[q] })
  $('[data-cues]', partOf(form, k, 'next')).innerHTML = cues({ ...now, ...readChain($(`[data-chain="${k}"]`, form)), result: form.elements[k + 'result']?.value })
}

// Pressing Save on the telling screen shows what was heard first. Returns the question to go to, if any.
export function unchecked(form) {
  const box = $$('[data-asking] [data-tell]', form).find(b => b.dataset.known && !b.closest('[data-off]'))
  return box ? box.dataset.tell + 'heard' : ''
}

export function wireTell(form) {
  form.addEventListener('change', e => {
    const [, k = '', name] = /^(r\d+_)?(what|result|went|reasons|partner|level|size|tryNext|seqId)$/.exec(e.target.name) || [], value = e.target.value
    if (!name || !boxOf(form, k)) return
    if (name === 'what') return listen(form, k)
    if (name === 'result') {
      const now = form.elements[k + 'result'].value
      $('details', partOf(form, k, 'why')).hidden = now === 'worked'
      $$(`input[name="${k}went"]`, form).forEach(i => i.checked = i.value === now)
    }
    // In the class form each round has its tap up in the list; the one on this screen is the same answer.
    if (name === 'went') $$(`input[name="${k}result"]`, form).forEach(i => { if (i.checked !== (i.value === value && e.target.checked)) { i.checked = !i.checked; i.dispatchEvent(new Event('change', { bubbles: true })) } })
    if (name === 'partner') fillFromPartner(form, k, value)
    if (name === 'seqId') {
      const seq = seqById(value)
      form.elements[k + 'nodeId'].innerHTML = stepOptions(value, '')
      if (seq) setChainStart($(`[data-chain="${k}"]`, form), seq.position, seq.role)
    }
    sumUp(form, k)
  })
  form.addEventListener('click', e => {
    const cue = e.target.closest('[data-cue]'), redo = e.target.closest('[data-tell-again]')
    if (cue) { const box = $('textarea', cue.closest('.ask-part')); box.value = cue.dataset.cue; box.dispatchEvent(new Event('change', { bubbles: true })) }
    // Moves you tap in change what's worth trying next.
    if (e.target.closest('[data-ch],[data-go]')) $$('[data-tell]', form).forEach(box => sumUp(form, box.dataset.tell))
    if (redo) listen(form, redo.closest('[data-describe]').dataset.describe, true)
  })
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
  const g = name => String(fd.get(k + name) || '').trim(), { position, role, moves, chain } = readChain($(`[data-chain="${k}"]`, form))
  return {
    level: g('level') || 'Unknown', size: g('size'), styles: fd.getAll(k + 'styles'), position, role, moves, chain, result,
    seqId: g('seqId'), nodeId: g('seqId') ? g('nodeId') : '', techId: g('techId'), reasons: result === 'worked' ? [] : fd.getAll(k + 'reasons'),
    what: g('what'), tryNext: g('tryNext').replace(/\s+/g, ' '),
  }
}
