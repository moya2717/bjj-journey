// Your thoughts as a small book: a PDF made on the phone, half-letter pages, so it reads well on a
// screen and prints two pages to a sheet. Each page is drawn on a canvas and stored as a picture,
// which is why accents and emoji come out exactly as you typed them.
import { byDateAsc, fmtTime, monthLabel, parseD, plural } from './util.js'

const PAGE = { w: 396, h: 612 }, SCALE = 2.6 // points, 72 to the inch; about 190 dots per inch on paper
const EDGE = { x: 46, y: 54 }, INK = '#1b1b1f', SOFT = '#6d6a73', RULE = '#c9c5cf'
const BODY = 11.5, LEADING = 17.5
const SERIF = 'ui-serif, "New York", Georgia, "Times New Roman", serif', HEAD = 'Archivo, "Helvetica Neue", Arial, sans-serif'

const byMoment = (a, b) => byDateAsc({ ...a, createdAt: 0 }, { ...b, createdAt: 0 }) || (a.time || '').localeCompare(b.time || '') || (a.createdAt || 0) - (b.createdAt || 0)
export const inPeriod = (thoughts, period) => thoughts.filter(t => t.date.startsWith(period)).sort(byMoment)
export const periodLabel = period => period.length === 4 ? period : monthLabel(period)

// Breaks text into lines that fit. A word longer than a line (a web address, say) is cut where it must be.
export function wrap(text, width, measure) {
  return String(text).split('\n').flatMap(paragraph => {
    const lines = []
    let line = ''
    paragraph.split(/\s+/).filter(Boolean).forEach(word => {
      if (measure(line ? line + ' ' + word : word) <= width) { line = line ? line + ' ' + word : word; return }
      if (line) lines.push(line)
      line = ''
      for (const c of word) { if (line && measure(line + c) > width) { lines.push(line); line = '' } line += c }
    })
    return [...lines, line]
  })
}

// Lays the entries out as pages, each a list of things to draw. Nothing here touches a canvas, so it can be tested.
export function layOut(thoughts, period, measure, name = '') {
  const list = inPeriod(thoughts, period), width = PAGE.w - 2 * EDGE.x, floor = PAGE.h - EDGE.y
  const pages = [[
    { kind: 'cover', title: periodLabel(period), name, note: plural(list.length, 'entry', 'entries') },
  ]]
  let page, y, month = '', date = ''
  const turn = () => { page = []; pages.push(page); y = EDGE.y }
  const room = h => { if (y + h > floor) turn() }
  const text = (line, x, font, color) => page.push({ kind: 'text', text: line, x, y, font, color })
  turn()
  list.forEach(t => {
    if (period.length === 4 && t.date.slice(0, 7) !== month) {
      month = t.date.slice(0, 7)
      if (page.length) turn()
      y += 26; text(parseD(t.date).toLocaleDateString(undefined, { month: 'long' }), EDGE.x, `800 24px ${HEAD}`, INK); y += 34
    }
    // A day's name never sits alone at the foot of a page.
    if (t.date !== date) {
      date = t.date
      if (y > EDGE.y) y += 20
      room(24 + 2 * LEADING); y += 13
      text(parseD(date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }), EDGE.x, `700 12.5px ${HEAD}`, INK)
      page.push({ kind: 'rule', x: EDGE.x, y: y + 6, w: width }); y += 11
    } else y += 6
    const several = list.filter(o => o.date === t.date).length > 1
    if (several && t.time) { room(3 * LEADING); y += 13; text(fmtTime(t.time), EDGE.x, `600 9px ${HEAD}`, SOFT) }
    wrap(t.text, width, measure).forEach(line => { room(LEADING); y += LEADING; if (line) text(line, EDGE.x, `${BODY}px ${SERIF}`, INK) })
  })
  return pages
}

function draw(ctx, items, number) {
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PAGE.w, PAGE.h)
  const put = (text, x, y, font, color, align = 'left') => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(text, x, y, PAGE.w - EDGE.x) }
  items.forEach(i => {
    if (i.kind === 'text') put(i.text, i.x, i.y, i.font, i.color)
    else if (i.kind === 'rule') { ctx.fillStyle = RULE; ctx.fillRect(i.x, i.y, i.w, .6) }
    else {
      put('Daily thoughts', PAGE.w / 2, 230, `600 13px ${HEAD}`, SOFT, 'center')
      put(i.title, PAGE.w / 2, 268, `800 32px ${HEAD}`, INK, 'center')
      ctx.fillStyle = RULE; ctx.fillRect(PAGE.w / 2 - 24, 288, 48, 1)
      put([i.name, i.note].filter(Boolean).join(' · '), PAGE.w / 2, 312, `12px ${SERIF}`, SOFT, 'center')
    }
  })
  if (number) put(String(number), PAGE.w / 2, PAGE.h - 26, `9px ${HEAD}`, SOFT, 'center')
}

// The smallest PDF there is: a catalog, a list of pages, and one picture filling each page.
export async function makePDF(pictures, title) {
  const parts = ['%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'].map(s => Uint8Array.from(s, c => c.charCodeAt(0))), at = []
  let size = parts[0].length
  const add = part => { const p = typeof part === 'string' ? new TextEncoder().encode(part) : part; parts.push(p); size += p.size ?? p.length }
  const object = (n, dict, stream) => { at[n] = size; add(`${n} 0 obj\n${dict}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n') } add('endobj\n') }
  // Titles go in as UTF-16, so any language works.
  const hex = [...'\ufeff' + title].flatMap(c => c.split('')).map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Count ${pictures.length} /Kids [${pictures.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`)
  object(3, `<< /Title <${hex}> >>`)
  pictures.forEach(({ blob, width, height }, i) => {
    const n = 4 + i * 3, show = `q ${PAGE.w} 0 0 ${PAGE.h} 0 0 cm /P Do Q`
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /XObject << /P ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`)
    object(n + 1, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${blob.size} >>`, blob)
    object(n + 2, `<< /Length ${show.length} >>`, show)
  })
  const start = size, count = 4 + pictures.length * 3
  add(`xref\n0 ${count}\n0000000000 65535 f \n${at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}

export async function makeBooklet(thoughts, period, name, onPage = () => {}) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')
  canvas.width = Math.round(PAGE.w * SCALE); canvas.height = Math.round(PAGE.h * SCALE)
  await Promise.all(['800 32px Archivo', '600 13px Archivo'].map(f => document.fonts.load(f)))
  const pages = layOut(thoughts, period, text => { ctx.font = `${BODY}px ${SERIF}`; return ctx.measureText(text).width }, name)
  const pictures = []
  for (const [i, items] of pages.entries()) {
    onPage(i + 1, pages.length)
    draw(ctx, items, i)
    const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', .82))
    if (!blob) throw new Error('No memory left for this page')
    pictures.push({ blob, width: canvas.width, height: canvas.height })
  }
  canvas.width = canvas.height = 0 // hands the memory back at once, which iPhones need
  const title = `Daily thoughts, ${periodLabel(period)}`
  return { file: new File([await makePDF(pictures, title)], `daily-thoughts-${period}.pdf`, { type: 'application/pdf' }), pages: pages.length, title }
}
