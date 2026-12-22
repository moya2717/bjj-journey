import { S, save, saveMany, remove } from '../store.js'
import { UI } from '../ui.js'
import { BELTS, POSITIONS, REASONS, RESULTS, SIZES, STYLES } from '../vocab.js'
import { FIXES } from '../fixes.js'
import { $, $$, byDateDesc, esc, fmtDate, fmtDateLong, newId, posRole, toast, today, trunc } from '../util.js'
import { ask, askOneByOne, field, selectEl, chipsEl, techSelect, openSheet, wireUntoggle } from '../sheet.js'
import { more, subOf } from './hub.js'
import { opponentList, opponentStory } from './opponents.js'
import { roundList } from './rounds.js'
import { chainBuilder, readChain, rollFlow, setChainStart } from '../picker.js'
import { describeBox } from '../describe.js'
import { hydratePhotos } from '../photos.js'
import { MOVE_OUTCOMES, logMode, nodeDepth, nodePath, partnerProfile, rollTechId, roundResults, seqById, sizeLabel, techById, treeOrder } from '../model.js'
import { noteFor, partnerDatalist, partnerLinker, partnerPicker } from '../partners.js'

// Rolls has a few sides: your roll notes, your opponents with their stories and matchups.
const sides = on => `<div class="seg roll-sides" role="group" aria-label="Show">${[['', 'Roll notes'], ['opponents', 'Opponents']].map(([k, label]) =>
  `<button data-act="open-sub" data-sub="${k}" aria-pressed="${k === on}">${label}</button>`).join('')}<button data-act="tab" data-view="matchups" aria-pressed="false">Matchups</button></div>`

export function view() {
  const sub = subOf('rolls')
  if (sub.startsWith('opp:')) return opponentStory(sub.slice(4))
  if (sub === 'opponents') return `${sides(sub)}<div class="page-head"><div><h1>Opponents</h1><p class="lede">Everyone you roll with: a scouting brief from your own rolls, your record, and the story of every roll.</p></div>
    <div class="head-actions"><button class="btn ghost" data-act="partner-edit">Add a partner</button></div></div>${opponentList()}`
  return `${sides(sub)}<div class="page-head"><div><h1>Rolling analysis</h1><p class="lede">One note per key exchange: where it started, where it broke down, and what you’ll try next.</p></div>
    <div class="head-actions"><button class="btn" data-act="new-roll">Log a roll</button><button class="btn ghost" data-act="new-round">Log a positional round</button></div></div>
    ${roundList()}
    ${S.roll.length ? `<div class="filters sticky-chips">
      ${field('Position', selectEl('', [{ value: '', label: 'All positions' }, ...POSITIONS], UI.rollPos, 'id="roll-pos"'))}
      ${field('Result', selectEl('', [{ value: '', label: 'All results' }, { value: 'broke', label: 'Broke down' }, { value: 'partial', label: 'Partly worked' }, { value: 'worked', label: 'Worked' }, { value: 'open', label: 'Has an untested “try next”' }], UI.rollRes, 'id="roll-res"'))}
    </div>` : ''}
    <div id="roll-list">${rollList()}</div>`
}

export function mount(root) {
  hydratePhotos(root)
  $('#roll-pos')?.addEventListener('change', e => { UI.rollPos = e.target.value; UI.more.rolls = 0; $('#roll-list').innerHTML = rollList() })
  $('#roll-res')?.addEventListener('change', e => { UI.rollRes = e.target.value; UI.more.rolls = 0; $('#roll-list').innerHTML = rollList() })
}

const isOpenExperiment = r => r.tryNext && (r.tryStatus || 'open') === 'open'

function rollList() {
  if (!S.roll.length) return `<div class="empty-state"><h2>No rolls logged yet</h2><p>Pick one exchange from your last roll that mattered. Note the position, what you tried, and where it fell apart.</p><button class="btn" data-act="new-roll">Log a roll</button></div>`
  const list = [...S.roll].sort(byDateDesc)
    .filter(r => !UI.rollPos || r.position === UI.rollPos)
    .filter(r => !UI.rollRes || (UI.rollRes === 'open' ? isOpenExperiment(r) : r.result === UI.rollRes))
  return list.length ? `<div class="stack">${more('rolls', list, 6, rollCard)}</div>` : '<p class="muted">No rolls match these filters.</p>'
}

export function rollCard(r) {
  const seq = seqById(r.seqId), tech = techById(rollTechId(r))
  const status = r.tryStatus || 'open'
  const statusLabel = { open: 'Not tested yet', worked: 'Tested, it worked', failed: 'Tested, didn’t work' }[status]
  const partnerBits = [r.partner && `with ${esc(r.partner)}`, r.level && r.level !== 'Unknown' && `${esc(r.level.toLowerCase())} belt`, r.size && esc(sizeLabel(r.size)), (r.styles || []).length && esc(r.styles.join(', ').toLowerCase())].filter(Boolean)
  return `<article class="roll ${esc(r.result)}">
    <div class="entry-top"><h3>${r.position ? posRole(r.position, r.role) : r.partner ? 'Roll with ' + esc(r.partner) : r.round ? 'Round ' + r.round : 'Roll'}</h3><span class="result ${esc(r.result)}">${esc(RESULTS[r.result]?.label || '')}</span></div>
    <p class="entry-meta">${[fmtDateLong(r.date), ...partnerBits].join(', ')}</p>
    ${seq ? `<p class="path">${esc(seq.name)}: ${nodePath(seq, r.nodeId).map(esc).join(' › ')}</p>` : tech ? `<p class="path">${esc(tech.name)}</p>` : ''}
    ${rollFlow(r) || movesUsed(r)}
    ${(r.reasons || []).length ? `<div class="tags">${r.reasons.map(x => `<button class="tag fix-tag" data-act="fix" data-reason="${esc(x)}" aria-label="How to fix: ${esc(x)}">${esc(x)} <span aria-hidden="true">›</span></button>`).join('')}</div>` : ''}
    ${r.what ? `<p style="margin-top:8px">${esc(r.what)}</p>` : ''}
    ${r.tryNext ? `<div class="trynext"><strong>Try next:</strong> ${esc(r.tryNext)} <span class="status ${status}">${statusLabel}</span>
      <div class="row-actions">
        ${status !== 'worked' ? `<button class="btn sm ghost" data-act="exp" data-id="${r.id}" data-status="worked">Tried it, worked</button>` : ''}
        ${status !== 'failed' ? `<button class="btn sm ghost" data-act="exp" data-id="${r.id}" data-status="failed">Tried it, didn’t work</button>` : ''}
        ${status !== 'open' ? `<button class="btn sm ghost" data-act="exp" data-id="${r.id}" data-status="open">Mark untested</button>` : ''}
        ${status === 'worked' && !r.promoted ? `<button class="btn sm" data-act="promote" data-id="${r.id}">Add to sequence</button>` : ''}
      </div>
      ${r.promoted && seqById(r.promoted.seqId) ? `<p class="promoted">Added to ${esc(seqById(r.promoted.seqId).name)}. <button class="link" data-act="open-seq" data-id="${r.promoted.seqId}">Open it</button></p>` : ''}
    </div>` : ''}
    <div class="row-actions"><button class="btn sm ghost" data-act="edit-roll" data-id="${r.id}">Edit</button></div>
  </article>`
}

// The "moves used" list, grouped by outcome: "Landed: Kimura, Armbar · Caught by: Triangle".
export function movesUsed(r) {
  const parts = Object.entries(MOVE_OUTCOMES).map(([k, label]) => [label, (r.moves || []).filter(m => m.outcome === k).map(m => techById(m.techId)).filter(Boolean)]).filter(([, list]) => list.length)
  return parts.length ? `<p class="moves-used">${parts.map(([label, list]) => `<span><strong>${label}:</strong> ${list.map(t => esc(t.name)).join(', ')}</span>`).join('')}</p>` : ''
}

export function stepOptions(seqId, selected, first = 'Whole sequence') {
  const seq = seqById(seqId)
  if (!seq) return '<option value="">Pick a sequence first</option>'
  return `<option value="">${esc(first)}</option>` + treeOrder(seq).map(n =>
    `<option value="${n.id}" ${n.id === selected ? 'selected' : ''}>${' '.repeat(nodeDepth(seq, n))}${n.who === 'them' ? 'They: ' : 'You: '}${esc(trunc(n.label, 60))}</option>`).join('')
}

export { partnerDatalist }

const seqOptions = () => [{ value: '', label: 'None' }, ...S.seq.map(s => ({ value: s.id, label: s.name }))]

// How a round went, in one tap.
export const TAPS = { worked: 'Worked', partial: 'Partly', broke: 'Broke down' }
export const resultChips = (name, value = '') => `<div class="chips result-chips">${Object.entries(TAPS).map(([k, label]) =>
  `<label class="chip r-${k}"><input type="radio" name="${name}" value="${k}" ${k === value ? 'checked' : ''} data-untoggle><span>${label}</span></label>`).join('')}</div>`

// ---------- Telling about one round ----------
// The class form asks this about the rounds you pick, the roll form about a roll on its own. Each part is a
// question; k prefixes its fields ("r2_") and `it` is what the questions call the round.

const WHAT = { worked: 'What made it work?', partial: 'What worked, and what didn’t?', broke: 'What happened?' }

export function tellFields(k, r = {}, { it = 'it', hint = '', note = '' } = {}) {
  return {
    who: ask(k + 'who', `${partnerPicker(k, r.partner, { label: `Who was ${it} with?`, note })}
      <div class="grid2">${field('Their belt', selectEl(k + 'level', BELTS, r.level || 'Unknown'))}${field('Their size', selectEl(k + 'size', [{ value: '', label: 'Not noted' }, ...SIZES], r.size || ''))}</div>`),
    where: ask(k + 'where', `<fieldset><legend>Where did ${it} turn?</legend>${chainBuilder(k, r, hint)}</fieldset>
      <details class="more"><summary>Rather tell it in your own words?</summary><div>${describeBox(k)}</div></details>`),
    what: ask(k + 'what', `<fieldset data-why ${r.result === 'worked' ? 'hidden' : ''}><legend>What went wrong?</legend>${chipsEl(k + 'reasons', REASONS, r.reasons || [])}</fieldset>
      <label class="field"><span class="field-label" data-what-label>${WHAT[r.result] || WHAT.broke}</span><textarea name="${k}what" rows="3" placeholder="Type it, or tap the mic on your keyboard and say it">${esc(r.what)}</textarea></label>`),
    next: ask(k + 'next', `${field('What will you try next time?', `<textarea name="${k}tryNext" rows="2" placeholder="Crossface first, then cut">${esc(r.tryNext)}</textarea>`)}<div class="pick-chips" data-cues>${cues(r.reasons || [])}</div>`),
    more: `<details class="more" ${(r.styles || []).length || r.seqId || r.techId ? 'open' : ''}><summary>Their style, the sequence you ran</summary><div>
      <fieldset><legend>Their style</legend>${chipsEl(k + 'styles', STYLES, r.styles || [])}</fieldset>
      <div class="grid2">${field('Sequence you ran', selectEl(k + 'seqId', seqOptions(), r.seqId))}${field('Step it reached', `<select name="${k}nodeId">${stepOptions(r.seqId, r.nodeId)}</select>`)}</div>
      ${field('Main move (if not in a sequence)', techSelect(k + 'techId', r.techId || ''))}</div></details>`,
  }
}

// When it worked there's nothing to fix, so the last question goes away.
export const tellSteps = (k, result) => ['who', 'where', 'what', ...(result === 'worked' ? [] : ['next'])].map(q => [k + q])

// A fix or two for each cause you tapped, ready to tap as the thing to try.
const cues = reasons => reasons.flatMap(x => (FIXES[x]?.cues || []).slice(0, reasons.length > 1 ? 1 : 3)).slice(0, 4).map(c => `<button type="button" class="pick-chip" data-cue>${esc(c)}</button>`).join('')

export function wireTell(form) {
  const part = (k, q, sel) => $(`[data-ask="${k}${q}"] ${sel}`, form)
  form.addEventListener('change', e => {
    const [, k = '', name] = /^(r\d+_)?(result|reasons|partner|seqId)$/.exec(e.target.name) || [], value = e.target.value
    if (!name || !part(k, 'what', '[data-why]')) return
    if (name === 'result') { part(k, 'what', '[data-why]').hidden = value === 'worked'; part(k, 'what', '[data-what-label]').textContent = WHAT[value] }
    if (name === 'reasons') part(k, 'next', '[data-cues]').innerHTML = cues(new FormData(form).getAll(k + 'reasons'))
    if (name === 'partner') fillFromPartner(form, k, value)
    if (name === 'seqId') {
      const seq = seqById(value)
      form.elements[k + 'nodeId'].innerHTML = stepOptions(value, '')
      if (seq) setChainStart($(`[data-chain="${k}"]`, form), seq.position, seq.role)
    }
  })
  form.addEventListener('click', e => {
    const cue = e.target.closest('[data-cue]')
    if (cue) $('textarea', cue.closest('.ask-part')).value = cue.textContent
  })
}

function fillFromPartner(form, k, name) {
  // Someone new keeps the belt you picked for them, but never the last partner's.
  const known = partnerProfile(name), box = $(`[data-ask="${k}who"]`, form), p = known || {}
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

function rollForm(id, preset = {}) {
  const session = preset.sessionId ? S.session.find(s => s.id === preset.sessionId) : null
  // A new roll starts where your last one did: most notes in a sitting are about the same position.
  const last = [...S.roll].sort(byDateDesc)[0]
  const r = id ? S.roll.find(x => x.id === id) : {
    date: session?.date || today(), sessionId: session?.id || '', partner: preset.partner || '', level: 'Unknown', size: '', styles: [],
    position: '', role: '', seqId: preset.seqId || '', nodeId: preset.nodeId || '', techId: '',
    result: '', reasons: [], what: '', tryNext: '', tryStatus: 'open',
  }
  if (!r) return
  const presetSeq = !id && seqById(preset.seqId)
  if (presetSeq) { r.position = presetSeq.position; r.role = presetSeq.role || r.role }
  // From a class whose rounds you tapped, it starts with which one. The ones you've told about are done.
  const told = session ? S.roll.filter(x => x.sessionId === session.id).map(x => x.round) : []
  const rounds = !id && session ? roundResults(session).map((result, i) => ({ n: i + 1, result })).filter(x => x.result && !told.includes(x.n)) : []
  const sessionOptions = [{ value: '', label: 'Not linked' }, ...[...S.session].sort(byDateDesc).slice(0, 60).map(s => ({ value: s.id, label: fmtDateLong(s.date) + ', ' + s.type }))]
  // Simple mode folds the position, moves and what to try away, and opens them when a roll already has some.
  const simple = logMode() === 'simple', detailed = id && (r.position || r.tryNext || r.seqId || r.techId || r.styles?.length)
  const tell = tellFields('', r, { hint: last?.position, note: id ? noteFor(r) : '' })

  openSheet(id ? 'Edit roll note' : 'Log a roll', `
    ${rounds.length ? ask('round', `<fieldset><legend>Which round taught you the most?</legend><div class="chips">${rounds.map(x => `<label class="chip"><input type="radio" name="round" value="${x.n}" data-result="${x.result}"><span>Round ${x.n} <span class="chip-hint">${TAPS[x.result].toLowerCase()}</span></span></label>`).join('')}</div></fieldset>`) : ''}
    ${ask('result', `<fieldset><legend>How did it go?</legend>${resultChips('result', r.result)}</fieldset>`)}
    ${tell.who}${simple ? tell.what : tell.where + tell.what + tell.next}
    ${simple ? `<details class="more" ${detailed ? 'open' : ''}><summary>Add more detail <span class="hint">position, moves, what to try next</span></summary><div>${tell.where}${tell.next}${tell.more}</div></details>` : tell.more}
    ${ask('when', `<div class="grid2">${field('Date', `<input type="date" name="date" id="r-date" value="${esc(r.date)}" required>`)}${field('Class', selectEl('sessionId', sessionOptions, r.sessionId, 'id="r-session"'))}</div>`)}
    ${partnerDatalist()}
    <p class="form-error" id="form-error"></p>`, {
    submitLabel: id ? 'Save changes' : 'Save roll',
    onDelete: id ? () => remove(r) : null,
    onMount: form => {
      wireTell(form)
      wireUntoggle(form)
      $('#r-session', form).addEventListener('change', e => { const s = S.session.find(x => x.id === e.target.value); if (s) form.elements.date.value = s.date })
      form.addEventListener('change', e => {
        const result = e.target.name === 'round' && $(`input[name="result"][value="${e.target.dataset.result}"]`, form)
        if (result) { result.checked = true; result.dispatchEvent(new Event('change', { bubbles: true })) }
      })
      if (!id && r.partner) fillFromPartner(form, '', r.partner)
      if (!id && S.settings.askOneByOne !== false) askOneByOne(form, () => {
        const steps = [[rounds.length ? 'round' : 'result'], ...tellSteps('', form.elements.result.value)]
        if (!session) steps.at(-1).push('when')
        return steps
      })
    },
    onSubmit: (fd, form) => {
      const date = fd.get('date'), result = fd.get('result')
      if (!date) { $('#form-error').textContent = 'Add the date of the roll.'; return false }
      if (!result) { $('#form-error').textContent = 'Tap how it went first.'; return false }
      const rollId = id || newId('roll'), partners = partnerLinker(), sessionId = fd.get('sessionId'), t = readTell(fd, form, '', result)
      const rec = {
        ...(id ? r : {}), id: rollId, kind: 'roll', date, sessionId, ...t,
        ...partners.link(fd, '', { ...t, date, refId: rollId }),
        tryStatus: t.tryNext ? (id && r.tryNext === t.tryNext ? (r.tryStatus || 'open') : 'open') : '',
        ...(fd.get('round') ? { round: +fd.get('round') } : {}),
      }
      // A round number only means something in the class it came from.
      if (sessionId !== r.sessionId) delete rec.round
      if (id && r.tryNext !== t.tryNext) { delete rec.promoted; delete rec.promoteSkip }
      saveMany([rec, ...partners.recs()])
      toast(id ? 'Roll saved' : 'Roll logged')
    },
  })
}

// The experiment loop: a "try next" that works becomes your answer in a sequence.
function promoteForm(rollId) {
  const r = S.roll.find(x => x.id === rollId)
  if (!r) return
  if (!S.seq.length) { toast('Create a sequence first, then add this to it.'); UI.view = 'sequences'; return }
  const start = seqById(r.seqId) || S.seq.find(s => s.position === r.position && s.role === r.role) || S.seq.find(s => s.position === r.position) || S.seq[0]
  const parentFor = seqId => seqId === r.seqId ? r.nodeId : ''
  openSheet('Add to a sequence', `
    <p class="hint">“${esc(r.tryNext)}” worked on ${fmtDate(r.date)}. Save it as your answer so the sequence matches what you actually do.</p>
    ${field('Sequence', selectEl('seqId', S.seq.map(s => ({ value: s.id, label: s.name })), start.id, 'id="p-seq"'))}
    ${field('It comes after', `<select name="parentId" id="p-parent">${stepOptions(start.id, parentFor(start.id), 'Start of the sequence')}</select>`)}
    ${field('Your answer', `<input type="text" name="label" id="p-label" value="${esc(r.tryNext)}" required>`)}
    ${field('Linked move', techSelect('techId', r.techId || ''))}
    <p class="form-error" id="form-error"></p>`, {
    submitLabel: 'Add to sequence',
    onMount: form => $('#p-seq', form).addEventListener('change', e => { $('#p-parent', form).innerHTML = stepOptions(e.target.value, parentFor(e.target.value), 'Start of the sequence') }),
    onSubmit: fd => {
      const label = fd.get('label').trim(), seq = seqById(fd.get('seqId'))
      if (!label || !seq) { $('#form-error').textContent = 'Describe your answer.'; return false }
      const node = { id: newId('n'), parentId: fd.get('parentId') || null, who: 'me', label, techId: fd.get('techId'), note: r.what ? `From your roll on ${fmtDate(r.date)}: ${r.what}` : '', fromRoll: r.id }
      saveMany([{ ...seq, nodes: [...seq.nodes, node] }, { ...r, tryStatus: 'worked', promoted: { seqId: seq.id, nodeId: node.id } }])
      UI.seqSel = seq.id
      toast('Added to ' + seq.name)
    },
  })
}

export const actions = {
  'new-roll': el => rollForm(null, { sessionId: el.dataset.session, partner: el.dataset.partner }),
  'edit-roll': el => rollForm(el.dataset.id),
  'log-node': el => rollForm(null, { seqId: el.dataset.seq, nodeId: el.dataset.id }),
  'exp': el => {
    const r = S.roll.find(x => x.id === el.dataset.id), status = el.dataset.status
    if (!r) return
    save({ ...r, tryStatus: status })
    if (status === 'worked' && !r.promoted && S.seq.length) promoteForm(r.id)
    else toast(status === 'open' ? 'Marked untested' : 'Experiment updated')
  },
  'promote': el => promoteForm(el.dataset.id),
  'promote-skip': el => { const r = S.roll.find(x => x.id === el.dataset.id); if (r) { save({ ...r, promoteSkip: true }); toast('Kept out of your sequences') } },
}
