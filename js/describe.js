// Your words about a round, typed or said with the keyboard's mic, and what the app heard in them. All on the phone
// (parse.js, lessons.js), nothing sent anywhere. The chain builder is where you check the moves, and nothing is saved
// until you save the form. Positional rounds use the box below; a round you tell about has its own flow in tell.js.
import { S } from './store.js'
import { RESULTS } from './vocab.js'
import { $, $$, esc } from './util.js'
import { allTechs, partnerNames, sizeLabel, techUsage } from './model.js'
import { parseRoll } from './parse.js'
import { lessonsIn } from './lessons.js'
import { addChainStep, countMove, findMove, learnWord, loadChain } from './picker.js'

const EXAMPLE = 'Started in closed guard, hit a scissor sweep to mount, he bridged out to half guard, I passed with a knee cut and finished an arm triangle. Got caught in a triangle early on.'

// prefix names the roll's fields in a form with several ("g0_"), as the chain builder's does.
export const describeBox = prefix => `<div class="describe" data-describe="${esc(prefix)}">
  <label class="field"><span class="field-label">Describe the roll <span class="hint">Type it, or tap the mic on your keyboard and say it</span></span>
    <textarea rows="3" data-desc placeholder="${esc(EXAMPLE)}"></textarea></label>
  <div class="describe-go"><button type="button" class="btn sm" data-desc-build>Pick out the moves</button><span class="small muted">You can check them before you save.</span></div>
  <div data-desc-review aria-live="polite"></div>
</div>`

export function hear(text) {
  const { reasons, wins, tryNext, story } = lessonsIn(text)
  return { ...parseRoll(story, { techs: allTechs(), personal: S.settings.moveWords || {}, partners: partnerNames(), usage: techUsage() }), reasons, wins, tryNext }
}

export const chainSteps = got => ({ pos: got.position, role: got.role, steps: got.steps.map(({ span, ...s }) => s) })

// Words that sounded like a move and matched none. Anywhere inside a data-describe box, they find or drop it.
export const missChips = got => got.unmatched.length ? `<p class="field-label">Not matched</p><div class="miss-chips">${got.unmatched.map(u => `<span class="miss-chip" data-miss="${esc(JSON.stringify(u))}">“${esc(u.text)}” <button type="button" class="mini" data-desc-find>Find move</button><button type="button" class="mini" data-desc-ignore>Ignore</button></span>`).join('')}</div>` : ''

export function wireDescribe(form) {
  form.addEventListener('click', e => {
    const wrap = e.target.closest('[data-describe]')
    if (!wrap) return
    if (e.target.closest('[data-desc-build]')) build(form, wrap)
    const miss = e.target.closest('[data-miss]')
    if (!miss) return
    const u = JSON.parse(miss.dataset.miss)
    if (e.target.closest('[data-desc-ignore]')) miss.remove()
    if (e.target.closest('[data-desc-find]')) findMove({ title: `“${u.text}” is…`, onPick: id => {
      if (!id) return
      const box = $(`[data-chain="${wrap.dataset.describe}"]`, form)
      if ($(`[data-board="${wrap.dataset.describe}"]`, form)) countMove(box, id, 'landed')
      else addChainStep(box, id, 'me')
      learnWord(u.phrase, id)
      miss.remove()
    } })
  })
}

function build(form, wrap) {
  const text = $('[data-desc]', wrap).value.trim(), review = $('[data-desc-review]', wrap)
  if (!text) { review.innerHTML = '<p class="small muted">Write or say a sentence or two first.</p>'; return }
  const got = hear(text)
  if (!got.position) { review.innerHTML = '<p class="small muted">No moves or positions found in that. Name the moves, like “knee cut” or “armbar”.</p>'; return }
  loadChain($(`[data-chain="${wrap.dataset.describe}"]`, form), chainSteps(got))
  const filled = fillDetails(form, wrap.dataset.describe, got)
  const moves = got.chain.length, unsure = got.chain.filter(m => m.confidence < 0.75).length
  review.innerHTML = `<p class="desc-marks">${marked(text, got)}</p>
    <p class="small muted">${moves ? `${moves} move${moves > 1 ? 's' : ''} picked out${unsure ? `, ${unsure} to check` : ''}.` : 'Only the position this time.'} Tap a move to switch landed, tried or caught by.${filled.length ? ` Filled in: ${esc(filled.join(', '))}.` : ''}</p>
    ${missChips(got)}`
}

// Your words with each matched move marked and numbered in chain order, positions underlined.
function marked(text, got) {
  const spans = [...got.chain.map((m, i) => ({ s: m.span?.[0], e: m.span?.[1], cls: 'o-' + m.outcome + (m.confidence < 0.75 ? ' unsure' : ''), n: i + 1 })),
    ...got.positions.map(([s, e]) => ({ s, e, cls: 'pos' })), ...got.unmatched.map(u => ({ s: u.span[0], e: u.span[1], cls: 'miss' }))]
    .filter(x => x.s != null).sort((a, b) => a.s - b.s)
  let out = '', at = 0
  spans.forEach(x => {
    if (x.s < at) return
    out += esc(text.slice(at, x.s)) + `<mark class="${x.cls}">${esc(text.slice(x.s, x.e))}${x.n ? `<sup>${x.n}</sup>` : ''}</mark>`
    at = x.e
  })
  return out + esc(text.slice(at))
}

// What you said goes into the form's own fields. An answer you tapped yourself is never overruled: only a blank, or
// what the last telling put there (`before`, which it keeps up to date), changes. A partner you named brings their
// belt and size from last time first, and what you said about those wins.
export function fillDetails(form, prefix, got, before = {}) {
  const el = name => form.elements[prefix + name], p = got.partner, filled = []
  const changed = input => input.dispatchEvent(new Event('change', { bubbles: true }))
  const open = (name, now) => !now || now === before[name]
  if (p.name && el('partner') && open('partner', el('partner').value.trim())) {
    before.partner = el('partner').value = p.name
    changed(el('partner'))
    filled.push(p.name)
  }
  if (p.level && el('level')) { el('level').value = p.level; filled.push(p.level.toLowerCase() + ' belt') }
  if (p.size && el('size')) { el('size').value = p.size; filled.push(sizeLabel(p.size)) }
  const radio = got.result && form.querySelector(`input[name="${CSS.escape(prefix + 'result')}"][value="${got.result}"]`)
  if (radio && !radio.checked && open('result', el('result').value)) { before.result = got.result; radio.checked = true; changed(radio); filled.push(RESULTS[got.result].label.toLowerCase()) }
  const causes = $$(`input[name="${CSS.escape(prefix + 'reasons')}"]`, form)
  if (got.reasons.length && causes.length && open('reasons', causes.filter(c => c.checked).map(c => c.value).join())) {
    causes.forEach(c => c.checked = got.reasons.includes(c.value))
    before.reasons = causes.filter(c => c.checked).map(c => c.value).join()
    changed(causes[0])
  }
  if (got.tryNext && el('tryNext') && open('tryNext', el('tryNext').value.trim())) before.tryNext = el('tryNext').value = got.tryNext
  return filled
}
