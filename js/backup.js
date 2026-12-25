import { allPhotos, allRecords, keepMany, KINDS, putPhotos, saveSettings, upgrade } from './store.js'
import { tidyGarmin } from './garmin.js'
import { today } from './util.js'
import { isZip, makeZip, readZip } from './zip.js'

// A backup is a .zip: backup.json with every record, plus each photo as a real image file.
// Settings travel as a record too, so the words you taught the roll describer (settings.moveWords) come along.
// Restoring adds what's missing and never puts an older version over a newer one.
// It also reads older backups (one JSON file with photos inside) and exports from the
// earlier claude.ai version of the journal.

const RESTORED = [...KINDS, 'settings', 'profile']
const extension = blob => ({ 'image/png': 'png', 'image/heic': 'heic', 'image/webp': 'webp', 'image/gif': 'gif' }[blob.type] || 'jpg')
const MIME = { png: 'image/png', heic: 'image/heic', webp: 'image/webp', gif: 'image/gif', jpg: 'image/jpeg' }

export async function exportBackup() {
  const photos = await allPhotos()
  const index = photos.map(p => ({ id: p.id, addedAt: p.addedAt, file: `photos/${p.id}.${extension(p.blob)}` }))
  // The name inside the file, like the database's, is from before the app was renamed. Keep both: they hold your entries.
  const json = JSON.stringify({ app: 'losmoya-bjj-journey', version: 3, exportedAt: new Date().toISOString(), records: allRecords(), photos: index })
  const zip = await makeZip([
    { name: 'backup.json', blob: new Blob([json], { type: 'application/json' }) },
    ...photos.map((p, i) => ({ name: index[i].file, blob: p.blob })),
  ])
  const file = new File([zip], `ElMoyaFitnessApp-backup-${today()}.zip`, { type: 'application/zip' })
  if (!await shareFile(file, 'ElMoyaFitnessApp backup')) return false
  await saveSettings({ lastBackup: today() })
  return true
}

// On iPhone the share sheet lets you "Save to Files", print, AirDrop or email a file. False means you closed it.
export async function shareFile(file, title) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }) }
    catch (e) { if (e.name === 'AbortError') return false; throw e }
  } else {
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name })
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  return true
}

const fromDataURL = url => fetch(url).then(r => r.blob())

async function readBackup(file) {
  if (!isZip(file)) {
    const data = JSON.parse(await file.text())
    const photos = await Promise.all((data.photos || []).filter(p => p.data).map(async p => ({ id: p.id, addedAt: p.addedAt, blob: await fromDataURL(p.data) })))
    return { data, photos }
  }
  const entries = await readZip(file)
  const manifest = entries.find(e => e.name === 'backup.json')
  if (!manifest) throw new Error('No backup.json in this zip')
  const data = JSON.parse(await (await manifest.blob()).text())
  const byPath = Object.fromEntries(entries.map(e => [e.path, e]))
  const photos = []
  for (const p of data.photos || []) {
    const entry = byPath[p.file]
    if (entry) photos.push({ id: p.id, addedAt: p.addedAt, blob: new Blob([await entry.blob()], { type: MIME[p.file.split('.').pop()] || 'image/jpeg' }) })
  }
  return { data, photos }
}

// The version of a record to keep when the phone and the backup both have it: the one changed last.
// Garmin's details are filled in from either side, so neither order of restoring and importing loses them.
// Settings and profile keep whatever only one side has, and a phone set up after the backup was
// made is a new phone, so there the backup's choices win.
export function newest(mine, theirs) {
  if (!mine) return theirs
  const theirsWin = (theirs.updatedAt || 0) > (mine.updatedAt || 0)
  if (['settings', 'profile'].includes(mine.kind)) {
    const won = theirsWin || (mine.createdAt || 0) > (theirs.updatedAt || 0)
    const [first, last] = won ? [mine, theirs] : [theirs, mine], both = { ...first, ...last }
    // The moves you know are kept per position, so a position only one side went through isn't lost.
    return first.knows && last.knows ? { ...both, knows: { ...first.knows, ...last.knows } } : both
  }
  const [winner, other] = theirsWin ? [theirs, mine] : [mine, theirs]
  return other.garmin && !winner.garmin ? { ...winner, garmin: other.garmin } : winner
}

export async function importBackup(file) {
  const { data, photos } = await readBackup(file)
  const records = (Array.isArray(data) ? data : data.records || []).filter(r => r?.id && RESTORED.includes(r.kind)).map(upgrade)
  if (photos.length) await putPhotos(photos)
  const mine = new Map(allRecords().map(r => [r.id, r])), now = Date.now()
  const kept = records.map(r => newest(mine.get(r.id), r)).filter(r => r !== mine.get(r.id))
  // The earliest exports carry no dates, so those entries are dated now.
  await keepMany(kept.map(r => r.updatedAt ? r : { ...r, createdAt: r.createdAt || now, updatedAt: now }))
  const { merged, check } = await tidyGarmin()
  return { found: records.length, records: kept.filter(r => !['settings', 'profile'].includes(r.kind)).length, photos: photos.length, merged, check }
}
