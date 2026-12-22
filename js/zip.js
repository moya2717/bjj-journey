// A small reader for .zip files, so a whole exported folder (like myBJJ's "Media") can be
// imported in one go. On iPhone: Files app → long-press the folder → Compress → pick the .zip.
// Handles standard zips (stored or deflated), which is what iPhone, Mac and Windows create.

const u16 = (v, o) => v.getUint16(o, true)
const u32 = (v, o) => v.getUint32(o, true)
const u64 = (v, o) => u32(v, o) + u32(v, o + 4) * 2 ** 32

// DOS timestamps from the zip directory: when each file was last modified.
const dosDate = (date, time) => new Date(1980 + (date >> 9), ((date >> 5) & 15) - 1, date & 31, time >> 11, (time >> 5) & 63)

// ---------- Writing ----------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(bytes) {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

// Builds a .zip from [{ name, blob }]. Files are stored as-is (photos are already compressed),
// and each file is read once for its checksum, so even a large photo library never sits in
// memory as one big string.
export async function makeZip(files) {
  const parts = [], directory = []
  const now = new Date()
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  let offset = 0
  for (const { name, blob } of files) {
    const nameBytes = new TextEncoder().encode(name)
    const crc = crc32(new Uint8Array(await blob.arrayBuffer())), size = blob.size
    const local = new DataView(new ArrayBuffer(30))
    ;[[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, time, 2], [12, date, 2], [14, crc, 4], [18, size, 4], [22, size, 4], [26, nameBytes.length, 2], [28, 0, 2]]
      .forEach(([o, v, n]) => n === 4 ? local.setUint32(o, v, true) : local.setUint16(o, v, true))
    parts.push(local, nameBytes, blob)
    const central = new DataView(new ArrayBuffer(46))
    ;[[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, time, 2], [14, date, 2], [16, crc, 4], [20, size, 4], [24, size, 4], [28, nameBytes.length, 2], [42, offset, 4]]
      .forEach(([o, v, n]) => n === 4 ? central.setUint32(o, v, true) : central.setUint16(o, v, true))
    directory.push(central, nameBytes)
    offset += 30 + nameBytes.length + size
  }
  const dirSize = directory.reduce((n, p) => n + p.byteLength, 0)
  const end = new DataView(new ArrayBuffer(22))
  ;[[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, dirSize, 4], [16, offset, 4]]
    .forEach(([o, v, n]) => n === 4 ? end.setUint32(o, v, true) : end.setUint16(o, v, true))
  return new Blob([...parts, ...directory, end], { type: 'application/zip' })
}

export const isZip = file => /\.zip$/i.test(file.name) || file.type === 'application/zip'

// Returns [{ path, name, folders, modified, size, blob() }] for every file in the archive. Only the list of
// files is read up front, and each file when you ask for it, so a huge export never has to fit in memory.
export async function readZip(file) {
  const view = async (from, to) => new DataView(await file.slice(from, to).arrayBuffer())
  const tailAt = Math.max(0, file.size - 65557), tail = await view(tailAt, file.size)
  let end = tail.byteLength - 22
  while (end >= 0 && u32(tail, end) !== 0x06054b50) end--
  if (end < 0) throw new Error('Not a zip file')
  let size = u32(tail, end + 12), start = u32(tail, end + 16)
  // A very large zip keeps its real numbers in a second record, 64 bits wide.
  if (end >= 20 && u32(tail, end - 20) === 0x07064b50) {
    const at = u64(tail, end - 20 + 8), wide = await view(at, at + 56)
    size = u64(wide, 40); start = u64(wide, 48)
  }
  const list = await view(start, start + size), entries = []
  for (let p = 0; p + 46 <= list.byteLength && u32(list, p) === 0x02014b50;) {
    const method = u16(list, p + 10), time = u16(list, p + 12), date = u16(list, p + 14)
    const nameLength = u16(list, p + 28), extraLength = u16(list, p + 30), extra = p + 46 + nameLength
    const path = new TextDecoder().decode(new Uint8Array(list.buffer, p + 46, nameLength))
    let [packed, full, local] = [u32(list, p + 20), u32(list, p + 24), u32(list, p + 42)]
    for (let x = extra; x + 4 <= extra + extraLength; x += 4 + u16(list, x + 2)) {
      if (u16(list, x) !== 1) continue
      let at = x + 4
      const next = small => small === 0xffffffff ? u64(list, (at += 8) - 8) : small
      full = next(full); packed = next(packed); local = next(local)
    }
    p = extra + extraLength + u16(list, p + 32)
    if (path.endsWith('/') || /(^|\/)(__MACOSX|\.DS_Store)/.test(path)) continue
    const parts = path.split('/')
    entries.push({
      path, name: parts.at(-1), folders: parts.slice(0, -1), modified: dosDate(date, time), size: full,
      blob: async () => {
        const head = await view(local, local + 30), from = local + 30 + u16(head, 26) + u16(head, 28), raw = file.slice(from, from + packed)
        return method === 8 ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : raw
      },
    })
  }
  return entries
}
