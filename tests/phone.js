// A stand-in phone for the tests: just enough IndexedDB to load, save, fill up and be wiped.
const later = fn => setTimeout(fn, 0)
const ask = (work, tx) => { const r = {}; if (tx) tx.open++; later(() => { if (tx) tx.open--; try { r.result = work(); r.onsuccess?.() } catch (e) { r.error = e; r.onerror?.(); if (tx) tx.failed = e } }); return r }

export function newPhone() {
  const stores = {}, phone = { full: false }
  const objectStore = (name, tx) => ({
    put: rec => ask(() => { if (phone.full) throw new Error('QuotaExceededError'); stores[name].set(rec.id, rec) }, tx),
    delete: id => ask(() => stores[name].delete(id), tx), clear: () => ask(() => stores[name].clear(), tx),
    get: id => ask(() => stores[name].get(id)), getAll: () => ask(() => [...stores[name].values()].map(r => ({ ...r }))),
  })
  const db = {
    createObjectStore: name => { stores[name] = new Map() },
    transaction: () => { const tx = { open: 0 }; tx.objectStore = name => ({ ...objectStore(name, tx), transaction: tx }); const end = () => tx.open ? later(end) : tx.failed ? (tx.error = tx.failed, tx.onabort?.()) : tx.oncomplete?.(); setTimeout(end, 2); return tx },
  }
  globalThis.indexedDB = { open: () => { const r = { result: db }; later(() => { if (!stores.records) r.onupgradeneeded?.(); r.onsuccess?.() }); return r } }
  return phone
}

// The share sheet hands the backup straight back to the test.
export const shared = {}
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { canShare: () => true, share: async d => { shared.file = d.files[0] } } })

let failed = 0, passed = 0
export function check(what, ok) { ok ? passed++ : failed++; if (!ok || process.argv.includes('-v')) console.log((ok ? 'ok   ' : 'FAIL ') + what) }
export function done() { console.log(`${passed} passed, ${failed} failed`); process.exitCode = failed ? 1 : 0 }
export const pause = () => new Promise(r => setTimeout(r, 4))
