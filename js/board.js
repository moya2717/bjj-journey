// The round board: your moves on one side, your partner's on the other, and how each one ended. A tap on Landed or
// Stopped is one attempt, so nothing is entered twice and what you tried is simply the two together. A move that
// landed asks what made it work, one tap, skip it if you like. The counts live with the chain (picker.js), which
// can put them in order when you remember it. Nothing here says anything about order.
import { $, byDateDesc, esc, slug, topKeys } from './util.js'
import { givesTop, myTechs, profileByName, profileOf, rollMoves, sparred, stoppedMoves, techById } from './model.js'
import { countMove, findMove, movesIn, setBecause, uncountMove, unsureIn } from './picker.js'
import { saidMoves } from './known.js'
import { whyLine, whySaid, whysFor } from './why.js'

// yes landed, no didn't. A move of yours that got stopped is "tried" in a roll's moves, as it always was.
const SIDES = { me: { yes: 'landed', no: 'tried' }, them: { yes: 'caughtBy', no: 'stopped' } }
const ROWS = 4 // a side, so both fit on a phone
const ASK = { me: 'What made it work?', them: 'What let it through?' }

// Before you've logged any: what gets tried most in anyone's rounds.
const COMMON = {
  me: ['Knee cut pass', 'Double leg', 'Scissor sweep', 'Rear naked choke', 'Armbar from guard'],
  them: ['Knee cut pass', 'Double leg', 'Triangle choke', 'Rear naked choke', 'Guillotine'],
}

const sideMoves = { me: r => rollMoves(r).filter(m => m.outcome !== 'caughtBy'), them: r => [...rollMoves(r).filter(m => m.outcome === 'caughtBy'), ...stoppedMoves(r)] }
const isWith = name => { const p = profileByName(name), key = name.trim().toLowerCase(); return r => p ? profileOf(r) === p : (r.partner || '').trim().toLowerCase() === key }

// The moves you're likeliest to need: from your last 60 rolls, the ones with this partner counting most.
export function usualMoves(side, partner = '', n = ROWS) {
  const same = partner ? isWith(partner) : () => false, score = {}
  ;[...sparred()].sort(byDateDesc).slice(0, 60).forEach(r => new Set(sideMoves[side](r).map(m => m.techId)).forEach(id => score[id] = (score[id] || 0) + (same(r) ? 5 : 1)))
  const known = topKeys(score, n).filter(techById), rest = [...(side === 'me' ? [...saidMoves().map(s => s.techId), ...myTechs().filter(t => t.type !== 'Movement').map(t => t.id)] : []), ...COMMON[side].map(name => 'c:' + slug(name))]
  return [...new Set([...known, ...rest])].filter(techById).slice(0, n)
}

// How the round went, going by the moves alone: whoever finished, else whoever passed, swept or took down. '' when
// they don't say.
const SCORES = new Set(['Pass', 'Sweep', 'Takedown'])
export function verdictOf(moves) {
  const who = (outcome, test) => moves.some(m => m.outcome === outcome && techById(m.techId) && test(techById(m.techId)))
  for (const test of [t => t.type === 'Submission', t => SCORES.has(t.type) || /back take|to back$/i.test(t.name)]) {
    const mine = who('landed', test), theirs = who('caughtBy', test)
    if (mine || theirs) return mine && theirs ? 'partial' : mine ? 'worked' : 'broke'
  }
  return ''
}

// ---------- On screen ----------
// data-rows keeps which moves each side shows, so nothing moves under your thumb. data-open is the move being asked about.

export const boardHtml = k => `<div class="board" data-board="${esc(k)}"></div>`
const chainOf = (form, k) => $(`[data-chain="${k}"]`, form)
const rowsOf = board => JSON.parse(board.dataset.rows || '{"me":[],"them":[]}')

// Fresh rows for a partner. Whatever you've already counted stays.
export function seatBoard(form, k, partner = '') {
  const board = $(`[data-board="${k}"]`, form), { moves } = movesIn(chainOf(form, k)), rows = {}
  for (const side of ['me', 'them']) {
    const counted = moves.filter(m => Object.values(SIDES[side]).includes(m.outcome)).map(m => m.techId)
    rows[side] = [...new Set([...counted, ...usualMoves(side, partner)])].slice(0, Math.max(ROWS, new Set(counted).size))
  }
  board.dataset.rows = JSON.stringify(rows)
  board.dataset.partner = partner
  drawBoard(form, k)
}

export function drawBoard(form, k) {
  const board = $(`[data-board="${k}"]`, form)
  if (!board) return
  const { moves, because } = movesIn(chainOf(form, k)), rows = rowsOf(board), open = board.dataset.open || ''
  // A move that came in another way, from your words or the order, gets a row too.
  for (const side of ['me', 'them']) moves.filter(m => Object.values(SIDES[side]).includes(m.outcome) && !rows[side].includes(m.techId)).forEach(m => rows[side].push(m.techId))
  board.dataset.rows = JSON.stringify(rows)
  const n = (outcome, id) => moves.filter(m => m.techId === id && m.outcome === outcome).length
  board.innerHTML = unsureIn(chainOf(form, k)) + ['me', 'them'].map(side => sideHtml(side, rows[side], n, because, open, board.dataset.partner, board.dataset.fresh)).join('')
}

function sideHtml(side, ids, n, because, open, partner, fresh) {
  const { yes, no } = SIDES[side], total = o => ids.reduce((t, id) => t + n(o, id), 0), hit = total(yes), tried = hit + total(no)
  return `<section class="board-side ${side}"><div class="board-head"><h3>${side === 'me' ? 'Your moves' : partner ? `${esc(partner)}’s moves` : 'Their moves'}</h3><span aria-hidden="true">Landed</span><span aria-hidden="true">Stopped</span></div>
    ${ids.map(techById).filter(Boolean).map(t => {
      const key = `${yes} ${t.id}`, asks = side === 'me' || !givesTop(t), on = n(yes, t.id) + n(no, t.id), why = whyLine(yes, because[key])
      return `<div class="board-row ${on ? 'on' : ''}"><div class="board-name"><span>${esc(t.name)}</span>${asks && n(yes, t.id) && open !== key ? `<button type="button" class="link small" data-bd="ask" data-k="${esc(key)}">${esc(why || ASK[side])}</button>`
        : !on && fresh === t.id ? '<span class="small muted">Tap how it ended</span>' : ''}</div>${cell(yes, t, n(yes, t.id))}${cell(no, t, n(no, t.id))}</div>${asks && n(yes, t.id) && open === key ? askWhy(side, t, key, because[key]) : ''}`
    }).join('')}
    <div class="board-foot"><button type="button" class="link small" data-bd="find" data-side="${side}">+ Another move</button>${tried ? `<span class="small muted">${tried} tried, ${hit} landed</span>` : ''}</div></section>`
}

const LABEL = { landed: 'you landed it', tried: 'they stopped it', caughtBy: 'they landed it', stopped: 'you stopped it' }
const cell = (outcome, t, n) => `<div class="board-cell o-${outcome} ${n ? 'on' : ''}">${n ? `<button type="button" class="less" data-bd="less" data-o="${outcome}" data-id="${esc(t.id)}" aria-label="${esc(t.name)}, ${LABEL[outcome]}: one less">−</button>` : ''}<button type="button" class="more" data-bd="add" data-o="${outcome}" data-id="${esc(t.id)}" aria-label="${esc(t.name)}, ${LABEL[outcome]}${n ? `: ${n}` : ''}. Tap to add one">${n || '+'}</button></div>`

function askWhy(side, t, key, { tags = [], note = '' } = {}) {
  const outcome = key.split(' ')[0]
  return `<div class="board-why"><p class="small"><b>${ASK[side]}</b> <span class="muted">Skip it if you like.</span></p>
    <div class="pick-chips">${[...new Set([...whysFor(outcome, t.type), ...tags])].map(x => `<button type="button" class="pick-chip" data-bd="why" data-k="${esc(key)}" data-v="${esc(x)}" aria-pressed="${tags.includes(x)}">${esc(whySaid(outcome, x))}</button>`).join('')}</div>
    <input type="text" data-because="${esc(key)}" value="${esc(note)}" maxlength="120" placeholder="Or your own words" aria-label="${ASK[side]} In your own words" autocomplete="off"></div>`
}

export function wireBoards(form) {
  form.addEventListener('moves', e => drawBoard(form, e.target.dataset.chain))
  form.addEventListener('click', e => {
    const btn = e.target.closest('[data-bd]'), board = btn?.closest('[data-board]')
    if (!board) return
    const k = board.dataset.board, box = chainOf(form, k), { o, id, side, v } = btn.dataset
    switch (btn.dataset.bd) {
      case 'add':
        board.dataset.open = o === 'landed' || o === 'caughtBy' ? `${o} ${id}` : ''
        navigator.vibrate?.(8)
        return countMove(box, id, o)
      case 'less': return uncountMove(box, id, o)
      case 'ask': board.dataset.open = btn.dataset.k; return drawBoard(form, k)
      case 'why': {
        const { tags = [], note = '' } = movesIn(box).because[btn.dataset.k] || {}
        return setBecause(box, btn.dataset.k, { tags: tags.includes(v) ? tags.filter(x => x !== v) : [...tags, v], note })
      }
      case 'find': return findMove({ title: side === 'me' ? 'Which move did you try?' : 'Which move did they try?', onPick: id => {
        if (!id) return
        const rows = rowsOf(board)
        rows[side] = [id, ...rows[side].filter(x => x !== id)]
        Object.assign(board.dataset, { rows: JSON.stringify(rows), fresh: id, open: '' })
        drawBoard(form, k)
      } })
    }
  })
  // Kept as you type and without a redraw, so the next tap never lands on a button that just went away.
  form.addEventListener('input', e => {
    const key = e.target.dataset.because, board = key && e.target.closest('[data-board]')
    if (!board) return
    const box = chainOf(form, board.dataset.board), { tags = [] } = movesIn(box).because[key] || {}
    setBecause(box, key, { tags, note: e.target.value.trim() }, true)
  })
  form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-because]')) { e.preventDefault(); e.stopPropagation(); e.target.blur() } })
}

// The causes you gave for what landed on you: they count as what went wrong, so nobody asks twice.
export const causesOf = because => [...new Set(because.filter(b => b.outcome === 'caughtBy').flatMap(b => b.tags || []))]
