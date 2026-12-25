// Everything is kept on this device in IndexedDB: one store of records, one of photos.
// The whole journal is loaded into memory at launch; every change writes through.

import { addDays, daysAgo, parseD } from './util.js'

const DB_NAME = 'bjj-journey'
export const KINDS = ['session', 'roll', 'round', 'tech', 'seq', 'goal', 'link', 'activity', 'study', 'injury', 'partner', 'thought', 'lesson']

export const S = emptyState()

function emptyState() {
  return {
    ...Object.fromEntries(KINDS.map(k => [k, []])),
    settings: { id: 'settings_main', kind: 'settings', weeklyTarget: 3 },
    profile: emptyProfile(),
  }
}

function emptyProfile() {
  return { id: 'profile_main', kind: 'profile', name: '', gym: '', startDate: '', promotions: [], tournaments: [] }
}

const listeners = []
export const onChange = fn => listeners.push(fn)
const changed = () => { version++; listeners.forEach(fn => fn()) }

// Derived data (move lookups, usage counts, analysis) is computed once per change to the
// journal and reused until the next save. One rule, no invalidation to think about.
let version = 0, cacheVersion = -1, cache = new Map()
export function cached(key, compute) {
  if (cacheVersion !== version) { cache = new Map(); cacheVersion = version }
  if (!cache.has(key)) cache.set(key, compute())
  return cache.get(key)
}

// A new day changes what "this week" means without a save.
export const refresh = () => { version++ }

let db
const request = r => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
const finished = tx => new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = tx.onabort = () => reject(tx.error) })
const table = (name, mode = 'readonly') => db.transaction(name, mode).objectStore(name)

export async function load() {
  const open = indexedDB.open(DB_NAME, 1)
  open.onupgradeneeded = () => {
    open.result.createObjectStore('records', { keyPath: 'id' })
    open.result.createObjectStore('photos', { keyPath: 'id' })
  }
  db = await request(open)
  replaceAll(await request(table('records').getAll()))
  navigator.storage?.persist?.()
}

export function allRecords() {
  return [...KINDS.flatMap(k => S[k]), S.settings, ...(S.profile.createdAt ? [S.profile] : [])]
}

// Settings the app no longer uses (the old character, quests and shop) are dropped on load and
// restore, so they stop being saved and don't go into new backups.
const RETIRED = ['game', 'reviewedWeeks']

// What you were working on used to be kept in four places: your position, the pick from your weekly review, a gap from My
// game, and a plan for the next class. Now it's one, settings.focus. What was still on carries over in the order Home used
// it, and picks that had run out join your earlier focuses.
export function upgrade({ weekFocus, gameFocus, nextPlan, ...rec }) {
  const old = [nextPlan, weekFocus, gameFocus].filter(p => p?.text)
  if (rec.kind !== 'settings' || !old.length) return rec
  const at = p => p.set ? +parseD(p.set) + 432e5 : rec.updatedAt || Date.now(), on = p => !p.set || p.set >= daysAgo(13), have = rec.focus?.picks || []
  return {
    ...rec, focus: { ...rec.focus, picks: [...have, ...old.filter(p => on(p) && !have.some(h => h.text === p.text)).map(({ set, ...p }) => ({ ...p, at: at({ set }) }))] },
    focusLog: [...old.filter(p => !on(p)).map(p => ({ text: p.text, from: p.set, to: addDays(p.set, 13) })), ...(rec.focusLog || [])],
  }
}

function apply(rec) {
  if (rec.kind === 'settings') { RETIRED.forEach(k => delete rec[k]); S.settings = { ...S.settings, ...upgrade(rec) } }
  else if (rec.kind === 'profile') S.profile = { ...emptyProfile(), ...rec }
  else if (KINDS.includes(rec.kind)) {
    const list = S[rec.kind], i = list.findIndex(x => x.id === rec.id)
    if (i >= 0) list[i] = rec
    else list.push(rec)
  }
}

function unapply(rec) {
  if (rec.kind === 'profile') S.profile = emptyProfile()
  else if (KINDS.includes(rec.kind)) S[rec.kind] = S[rec.kind].filter(x => x.id !== rec.id)
}

function replaceAll(records) {
  version++
  Object.assign(S, emptyState())
  records.forEach(apply)
}

function stamp(rec) {
  rec.updatedAt = Date.now()
  rec.createdAt ||= rec.updatedAt
  return rec
}

export const save = rec => saveMany([rec])
export const saveMany = recs => write(recs.map(stamp))
export const saveSettings = patch => save({ ...S.settings, ...patch })
export const saveProfile = patch => save({ ...S.profile, ...patch, id: 'profile_main', kind: 'profile', example: false })
// Writes records as they are, keeping their own dates: for restores and for details filled in
// from Garmin, so neither one ever looks newer than something you typed.
export const keepMany = recs => write(recs)

const find = rec => rec.kind === 'settings' ? S.settings : rec.kind === 'profile' ? S.profile : S[rec.kind]?.find(x => x.id === rec.id)
const failures = []
export const onSaveFailed = fn => failures.push(fn)
let lastWrite = Promise.resolve()
// Resolves once the newest save is really on the phone, and rejects if it didn't make it.
export const written = () => lastWrite

// Memory changes first, so the screen never waits. If the phone refuses the write (it's full, say),
// memory goes back to what is really stored and the app says so.
function write(recs) {
  const before = recs.map(rec => [rec, find(rec)])
  return lastWrite = (async () => {
    try {
      const records = table('records', 'readwrite')
      recs.forEach(rec => { apply(rec); records.put(structuredClone(rec)) })
      changed()
      await finished(records.transaction)
    } catch (e) {
      before.forEach(([rec, old]) => old ? rec.kind === 'settings' ? S.settings = old : apply(old) : unapply(rec))
      changed()
      failures.forEach(fn => fn(e))
      throw e
    }
  })()
}

export const remove = rec => removeMany([rec])

export async function removeMany(recs) {
  const records = table('records', 'readwrite')
  recs.forEach(rec => { unapply(rec); records.delete(rec.id) })
  changed()
  await finished(records.transaction)
}

// Photos are stored as Blobs, referenced from sessions by id.
export async function putPhotos(photos) {
  const store = table('photos', 'readwrite')
  photos.forEach(p => store.put(p))
  await finished(store.transaction)
}
export const getPhoto = id => request(table('photos').get(id))
export const allPhotos = () => request(table('photos').getAll())
export async function deletePhotos(ids) {
  const store = table('photos', 'readwrite')
  ids.forEach(id => store.delete(id))
  await finished(store.transaction)
}

export async function eraseEverything() {
  const tx = db.transaction(['records', 'photos'], 'readwrite')
  tx.objectStore('records').clear()
  tx.objectStore('photos').clear()
  await finished(tx)
  replaceAll([])
  changed()
}
