// Garmin's "export your data" zip. Of everything in it, only the activity lists are opened: the files with
// "summarizedActivities" in their name, up to a thousand activities each. The rest is personal data the
// journal has no use for, so it stays shut.
import { norm, round2, sportOf } from './garmin.js'
import { isZip, readZip } from './zip.js'

const KM_PER_MILE = 1.609344, FEET = 3.28084
const isList = name => /summarized_?activities.*\.json$/i.test(name)
const isExport = entries => entries.some(e => isList(e.name) || /(^|\/)DI_CONNECT\//i.test(e.path))
// File names in the export hold your email address, so it's never shown.
const plain = path => path.replace(/[^/\s]*@[^/\s_]*/g, '…')

// Garmin's own words for a few kinds, so an answer you gave for the CSV holds here too.
const TYPES = { indoor_cardio: 'Cardio', mixed_martial_arts: 'Mixed Martial Arts', resort_skiing_snowboarding_ws: 'Resort Skiing' }
const typeName = t => TYPES[t] || String(t || 'Other').split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')

const first = (a, ...names) => names.map(n => a[n]).find(v => v != null && v !== '')
const amount = (a, ...names) => { const n = +first(a, ...names); return n > 0 ? n : 0 }
const median = list => [...list].sort((a, b) => a - b)[list.length >> 1] || 0

// "2026-12-01T18:34:10" by the clock where you trained. The local time is stored as if it were UTC.
// Without it, the phone's own time zone has to do.
const pad = n => String(n).padStart(2, '0')
function startOf(a) {
  const local = first(a, 'startTimeLocal'), other = first(a, 'startTimeGmt', 'startTimeGMT', 'beginTimestamp')
  if (typeof local === 'string' && /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d/.test(local)) return local.slice(0, 19).replace(' ', 'T')
  if (+local > 0) return new Date(+local).toISOString().slice(0, 19)
  if (!(+other > 0)) return ''
  const d = new Date(+other)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

// The export counts in milliseconds, centimeters and kilojoules, and nothing in it says so. So each is
// checked against what's possible: nobody's usual activity lasts a day, or their usual run goes 100 mph.
function scales(list) {
  const time = median(list.map(a => amount(a, 'duration', 'elapsedDuration')).filter(Boolean)) > 86400 ? 60000 : 60
  const minutes = a => amount(a, 'duration', 'elapsedDuration') / time
  const speeds = list.filter(a => /run|cycl|walk/i.test(typeKey(a)) && minutes(a) && amount(a, 'distance')).map(a => amount(a, 'distance') / minutes(a))
  const burn = list.filter(a => minutes(a) && amount(a, 'calories')).map(a => amount(a, 'calories') / minutes(a))
  return { time, length: speeds.length && median(speeds) < 1000 ? 1 : 100, energy: median(burn) > 18 ? 4.184 : 1 }
}
const typeKey = a => String(a.activityType?.typeKey ?? a.activityType ?? '')

// The lists as text, in; the same shape readGarmin gives for a CSV, out.
export function readLists(texts, unit = 'mi') {
  const list = texts.flatMap(text => [JSON.parse(text)].flat()).flatMap(part => part?.summarizedActivitiesExport || (part?.activityId ? [part] : []))
  const { time, length, energy } = scales(list), items = [], unread = []
  const far = m => m ? round2(m / 1000 / (unit === 'mi' ? KM_PER_MILE : 1)) : '', high = m => m ? Math.round(m * (unit === 'mi' ? FEET : 1)) : '', whole = n => n ? Math.round(n) : ''
  list.forEach(a => {
    const key = startOf(a), total = amount(a, 'duration', 'elapsedDuration') / time, moving = amount(a, 'movingDuration') / time
    if (!key || !total) { unread.push(a); return }
    const type = typeName(typeKey(a)), title = String(first(a, 'name', 'activityName') ?? '').trim(), sport = sportOf(norm(type), norm(title))
    items.push({
      key, date: key.slice(0, 10), time: key.slice(11, 16), type, title, sport, unit, minutes: round2(sport === 'Skiing' && moving || total),
      distance: far(amount(a, 'distance') / length), avgHr: whole(amount(a, 'avgHr', 'averageHR')), maxHr: whole(amount(a, 'maxHr', 'maxHR')), calories: whole(amount(a, 'calories') / energy),
      climb: high(amount(a, 'elevationGain') / length), descent: high(amount(a, 'elevationLoss') / length),
    })
  })
  const has = k => items.some(g => g[k])
  return { items, unread, headers: [...new Set(list.slice(0, 50).flatMap(Object.keys))], noLocal: list.some(a => !first(a, 'startTimeLocal')),
    missing: items.length ? [['avgHr', 'heart rate'], ['distance', 'distance']].filter(([k]) => !has(k)).map(([, word]) => word) : [] }
}

// null when it isn't Garmin's. `lists` is how many activity lists it held, and `others` what stayed shut.
export async function readGarminZip(file, unit) {
  if (!isZip(file)) {
    if (!isList(file.name)) return null
    return { ...readLists([await file.text()], unit), lists: 1, others: [] }
  }
  let entries = await readZip(file)
  if (!isExport(entries)) return null
  // The lists sit in the zip itself. If they ever move into a zip inside it, look there too.
  if (!entries.some(e => isList(e.name))) {
    for (const inner of entries.filter(e => isZip(e) && !/upload/i.test(e.path))) entries = entries.concat(await inner.blob().then(readZip).catch(() => []))
  }
  const lists = entries.filter(e => isList(e.name)), texts = []
  for (const e of lists) texts.push(await (await e.blob()).text())
  return { ...readLists(texts, unit), lists: lists.length, others: [...new Set(entries.filter(e => !isList(e.name)).map(e => plain(e.path)))] }
}
