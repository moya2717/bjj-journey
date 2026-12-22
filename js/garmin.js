// Garmin's activities, read into the journal: the CSV that Garmin Connect's website exports, or the zip with
// all your data (garminzip.js reads that one). Both end up as the same items, so either can come first.
// Everything Garmin knows about an activity sits in one field, `garmin`, on the entry it belongs to:
// a class you logged keeps your words and gains its heart rate, anything you didn't log becomes an entry.
// An activity is known by the second it started, so the same file can come in as often as you like. The two
// files can round that second differently, so a near miss with the same length is the same activity too.
import { S, cached, keepMany, removeMany, save, saveMany } from './store.js'
import { parseCSV, parseDate, parseTime, parseType } from './importer.js'
import { byDateDesc } from './util.js'

export const BJJ = 'BJJ', SKIP = 'skip'
const NEAR = 120          // minutes apart two start times can be and still be the same activity
const SAME_DISTANCE = 0.25 // a logged run this much longer or shorter is a different run

export const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const number = s => { const n = parseFloat(String(s ?? '').replace(/,/g, '')); return n > 0 ? n : '' }
// "01:28:40", "36:11" and "36:11.5" are hours:minutes:seconds, read from the right.
const clock = s => /\d:\d/.test(s ?? '') ? String(s).split(':').reduce((t, x) => t * 60 + (parseFloat(x) || 0), 0) / 60 : 0
export const round2 = n => Math.round(n * 100) / 100

// ---------- Reading the file ----------

export const isGarmin = text => {
  const head = String(text).split(/\r?\n/)[0].split(',').map(norm)
  return ['activity type', 'date', 'title'].every(h => head.includes(h))
}

const BJJ_WORDS = /\b(bjj|jiu ?jitsu|jiujitsu|grappling|no ?gi|gi|open mat|martial arts?|mma)\b/
const SPORTS = [
  [/\b(running|run)\b/, 'Running'],
  [/\bwater ?ski/, 'Other sport'], [/\b(ski|skiing|snowboard|snowboarding)\b/, 'Skiing'],
  [/\b(cycling|biking|bike|ride)\b/, 'Cycling'], [/\bswim/, 'Swimming'],
  [BJJ_WORDS, BJJ],
  [/\bstrength\b/, 'Strength training'], [/\byoga\b/, 'Yoga'], [/\b(pilates|stretching|mobility)\b/, 'Mobility / stretching'],
]
// The type decides when it's plain ("Running"). A vague one ("Cardio", "Other") is BJJ when the title says so.
const FIXED = ['Running', 'Skiing', 'Cycling', 'Swimming']
export function sportOf(type, title) {
  const byType = SPORTS.find(([re]) => re.test(type))?.[1]
  return !FIXED.includes(byType) && BJJ_WORDS.test(title) ? BJJ : byType || ''
}

export function readGarmin(text) {
  const rows = parseCSV(text), items = [], unread = []
  const headers = Object.keys(rows[0] || {}), column = name => headers.find(h => norm(h) === name)
  const starts = new Set()
  rows.forEach(row => {
    const get = name => row[column(name)], when = String(get('date') ?? '')
    const date = parseDate(when), time = parseTime(when), key = `${date}T${time}:${when.match(/:\d\d:(\d\d)/)?.[1] || '00'}`
    const total = clock(get('time')) || clock(get('elapsed time')), moving = clock(get('moving time'))
    if (!date || !time || !total || starts.has(key)) { unread.push(row); return }
    starts.add(key)
    const type = String(get('activity type') ?? '').trim(), title = String(get('title') ?? '').trim(), sport = sportOf(norm(type), norm(title))
    items.push({
      // A ski day counts the time you were moving, not the lifts and lunch.
      key, date, time, type, title, sport, minutes: round2(sport === 'Skiing' && moving || total),
      distance: number(get('distance')), avgHr: number(get('avg hr')), maxHr: number(get('max hr')), calories: number(get('calories')),
      climb: number(get('total ascent')), descent: number(get('total descent')),
    })
  })
  return { items, unread, headers, missing: ['time', 'avg hr', 'distance'].filter(h => !column(h)) }
}

// Looks for an activity that started at the same moment. Given lengths, it allows a minute and a half, so a
// false start and the run right after it stay two.
const CLOSE = 2, LOOSE = 90
const seconds = key => Date.parse(key + 'Z') / 1000
export function seenBefore(list = []) {
  const slots = new Map(), slot = key => Math.floor(seconds(key) / LOOSE)
  const alike = (a, b) => { const apart = Math.abs(seconds(a.key) - seconds(b.key)); return apart <= CLOSE || (apart <= LOOSE && a.minutes > 0 && b.minutes > 0 && Math.abs(a.minutes - b.minutes) <= Math.max(1, a.minutes * .05)) }
  const seen = {
    add: o => { const s = slot(o.key); slots.set(s, [...(slots.get(s) || []), o]); return o },
    has: o => [-1, 0, 1].some(d => slots.get(slot(o.key) + d)?.some(x => alike(o, x))),
  }
  list.forEach(seen.add)
  return seen
}
export const once = items => { const seen = seenBefore(); return items.filter(g => !seen.has(g) && seen.add(g)) }

// ---------- Matching what you already logged ----------

const everything = () => [...S.session, ...S.activity]
const sportOfEntry = x => x.kind === 'session' ? BJJ : x.type
const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5)
const gap = (g, x) => x.time ? Math.abs(mins(g.time) - mins(x.time)) : null
const sameDistance = (g, x) => !+g.distance || !+x.distance || Math.abs(g.distance - x.distance) <= SAME_DISTANCE * Math.max(g.distance, x.distance)

// Pairs one day's activities of one sport with the entries logged for it, one to one, nearest start first.
// A pair is `sure` when the times agree, or when no time was logged and there's only one of each.
// The class form fills in your last class's time, so for BJJ a time that's far off is a question, not a no.
function pairDay(garmin, logged) {
  const pairs = [], free = list => list.filter(o => !pairs.some(p => p.g === o || p.x === o))
  const candidates = garmin.flatMap(g => logged.filter(x => sameDistance(g, x)).map(x => ({ g, x, gap: gap(g, x) })))
  const take = (list, sure) => list.forEach(({ g, x }) => { if (!pairs.some(p => p.g === g || p.x === x)) pairs.push({ g, x, sure }) })
  take(candidates.filter(c => c.gap != null && c.gap <= NEAR).sort((a, b) => a.gap - b.gap), true)
  const left = candidates.filter(c => free(garmin).includes(c.g) && free(logged).includes(c.x) && (c.gap == null || c.g.sport === BJJ))
    .sort((a, b) => Math.abs(a.g.minutes - (+a.x.minutes || 0)) - Math.abs(b.g.minutes - (+b.x.minutes || 0)))
  take(left, left.length === 1 && left[0].gap == null)
  return pairs
}

function pairUp(garmin, logged) {
  const days = {}, day = o => days[o.date + (o.sport || sportOfEntry(o))] ||= { garmin: [], logged: [] }
  garmin.forEach(g => day(g).garmin.push(g))
  logged.forEach(x => day(x).logged.push(x))
  return Object.values(days).flatMap(d => d.garmin.length && d.logged.length ? pairDay(d.garmin, d.logged) : [])
}

// ---------- The plan: what an import would do, worked out before anything is saved ----------

// Garmin names a walk after the town, so a title that only repeats the type doesn't make a group of its own.
export const groupOf = g => { const type = norm(g.type), title = norm(g.title); return `${type}|${title.includes(type) ? type : title}` }

// `answers` says what a vague kind of activity is; `apart` holds the ones you said are not the class you logged.
export function planGarmin(items, answers = S.settings.garminTypes || {}, apart = new Set()) {
  const known = seenBefore(everything().map(x => x.garmin).filter(Boolean)), deleted = seenBefore((S.settings.garminSkip || []).map(key => ({ key })))
  const plan = { fresh: [], pairs: [], ask: {}, known: 0, deleted: 0, skipped: 0 }
  const open = []
  items.forEach(item => {
    if (known.has(item)) { plan.known++; return }
    if (deleted.has(item)) { plan.deleted++; return }
    const sport = item.sport || answers[groupOf(item)] || ''
    if (!item.sport) (plan.ask[groupOf(item)] ||= { type: item.type, title: item.title, answer: sport, items: [] }).items.push(item)
    if (sport === SKIP) plan.skipped++
    else if (sport) open.push({ ...item, sport })
  })
  plan.pairs = pairUp(open, everything().filter(x => !x.garmin))
  const same = plan.pairs.filter(p => !apart.has(p.g.key))
  plan.fills = same
  plan.fresh = open.filter(g => !same.some(p => p.g === g))
  return plan
}

const detailsOf = (g, batch) => Object.fromEntries(Object.entries({ key: g.key, batch, type: g.type, title: g.title, minutes: Math.round(g.minutes), avgHr: g.avgHr, maxHr: g.maxHr, calories: g.calories, climb: g.climb, descent: g.descent }).filter(([, v]) => v !== '' && v != null))

// Your entry with Garmin's details. Only blanks are filled in: what you typed always stays.
function fill(x, g, details, unit) {
  const blanks = { time: g.time, minutes: x.kind === 'activity' && x.type === 'Running' ? g.minutes : Math.round(g.minutes), ...(x.type === 'Running' && g.distance ? { distance: g.distance, unit } : {}) }
  const filled = Object.keys(blanks).filter(k => !x[k] || (k === 'unit' && !x.distance))
  return { ...x, ...Object.fromEntries(filled.map(k => [k, blanks[k]])), garmin: { ...details, ...(filled.length ? { filled } : {}) } }
}

const idOf = (kind, key) => `${kind}_garmin_${key.replace(/\D/g, '')}`

function entry(g, details, unit, classType) {
  const kind = g.sport === BJJ ? 'session' : 'activity', shared = { id: idOf(kind, g.key), kind, date: g.date, time: g.time, notes: '', garmin: details }
  if (kind === 'session') {
    const type = parseType(g.title)
    return { ...shared, type: type === 'Gi' && !/\bgi\b/i.test(g.title) ? classType : type, minutes: Math.round(g.minutes), rounds: 0, focus: [], drilled: [], reps: [], photos: [] }
  }
  // The CSV counts a swim in yards or meters, so only the zip's distance fits here.
  const measured = ['Running', 'Cycling'].includes(g.sport) || (g.sport === 'Swimming' && g.unit)
  return { ...shared, type: g.sport, minutes: g.sport === 'Running' ? g.minutes : Math.round(g.minutes), distance: measured ? g.distance : '', unit, intensity: '' }
}

export const usualClass = () => [...S.session].sort(byDateDesc)[0]?.type || 'Gi'

export async function importGarmin(plan, { unit: fileUnit = 'mi', classType = usualClass(), answers, apart = new Set() } = {}) {
  const batch = Date.now(), unit = plan.fresh.concat(plan.fills.map(p => p.g)).find(g => g.unit)?.unit || fileUnit
  await keepMany(plan.fills.map(({ x, g }) => fill(x, g, detailsOf(g, batch), g.unit || fileUnit)))
  await saveMany(plan.fresh.map(g => entry(g, { ...detailsOf(g, batch), ...(apart.has(g.key) ? { apart: true } : {}) }, g.unit || fileUnit, classType)))
  await save({ ...S.settings, distUnit: S.settings.distUnit || unit, ...(answers ? { garminTypes: { ...S.settings.garminTypes, ...answers } } : {}) })
  return { fresh: plan.fresh.length, fills: plan.fills.length }
}

// ---------- Looking after imported entries ----------

const made = x => x.garmin && x.id.includes('_garmin_')
const untouched = x => made(x) && x.createdAt === x.updatedAt && !S.roll.some(r => r.sessionId === x.id) && !S.round.some(r => r.sessionId === x.id)

// Entries Garmin made, paired with the ones you logged for the same thing.
function pairsLeft(copies = []) {
  const loose = everything().filter(x => made(x) && !copies.includes(x) && !x.garmin.apart)
  return pairUp(loose.map(x => ({ ...x.garmin, entry: x, date: x.date, time: x.garmin.key.slice(11, 16), sport: sportOfEntry(x), distance: x.distance, minutes: +x.minutes || 0 })), everything().filter(x => !x.garmin))
}
// The few that stayed two entries because you wrote in both. A total counts yours and leaves these out.
export const countedTwice = () => cached('countedTwice', () => new Set(pairsLeft().filter(p => p.sure).map(p => p.g.entry.id)))

// After a restore: a class you logged may come back beside the entry Garmin made for it. The two become
// one, unless you've written in Garmin's entry too. Those stay, and their dates come back in `check`.
export async function tidyGarmin() {
  const mine = seenBefore(everything().filter(x => x.garmin && !untouched(x)).map(x => x.garmin))
  const copies = everything().filter(x => untouched(x) && (mine.has(x.garmin) || !mine.add(x.garmin)))
  const pairs = pairsLeft(copies)
  const joined = pairs.filter(p => untouched(p.g.entry))
  if (joined.length) await keepMany(joined.map(({ x, g }) => {
    const { filled, ...details } = g.entry.garmin
    return fill(x, g, details, g.entry.unit)
  }))
  const gone = [...copies, ...joined.map(p => p.g.entry)]
  if (gone.length) await removeMany(gone)
  return { merged: gone.length, check: pairs.filter(p => !joined.includes(p)).map(p => p.x.date).sort() }
}

// A deleted activity stays deleted, even though next week's file lists it again.
export const forgetGarmin = rec => rec.garmin && save({ ...S.settings, garminSkip: [...(S.settings.garminSkip || []), rec.garmin.key] })

const newestBatch = () => Math.max(0, ...everything().map(x => x.garmin?.batch || 0))
export const lastGarmin = () => { const batch = newestBatch(); return batch ? { batch, n: everything().filter(x => x.garmin?.batch === batch).length } : null }

// Takes the newest import back out: entries it made go, and yours return to how you logged them.
// One you've written in since stays, as an entry of your own.
export async function undoGarmin() {
  const batch = newestBatch(), list = everything().filter(x => x.garmin?.batch === batch), gone = list.filter(untouched)
  await keepMany(list.filter(x => !gone.includes(x)).map(({ garmin, ...x }) => ({ ...x, ...Object.fromEntries((garmin.filled || []).map(k => [k, ''])) })))
  await removeMany(gone)
  return list.length
}

export const garminFacts = ({ garmin: g }) => !g ? '' : [g.avgHr && `${g.avgHr} avg${g.maxHr ? ` / ${g.maxHr} max` : ''} bpm`, g.descent && g.type && /ski|snowboard/i.test(g.type) && `${Math.round(g.descent).toLocaleString()} down`, g.calories && `${g.calories} cal`].filter(Boolean).join(' · ')
