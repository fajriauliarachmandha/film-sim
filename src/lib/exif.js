// Menyalin EXIF dari JPG asli ke JPG hasil, dengan penyesuaian:
// orientasi dinormalkan, thumbnail lama dibuang, lokasi GPS opsional dihapus.
const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }

async function readSegment(file) {
  const bytes = new Uint8Array(await file.slice(0, 262144).arrayBuffer())
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null

  let at = 2
  while (at + 10 < bytes.length && bytes[at] === 0xff) {
    const length = (bytes[at + 2] << 8) | bytes[at + 3]
    const isExif = bytes[at + 1] === 0xe1 && String.fromCharCode(...bytes.slice(at + 4, at + 8)) === 'Exif'
    if (isExif) return at + 2 + length <= bytes.length ? bytes.slice(at, at + 2 + length) : null
    if (bytes[at + 1] === 0xda) break
    at += 2 + length
  }
  return null
}

function clean(segment, removeLocation) {
  const tiff = segment.subarray(10) // setelah penanda, panjang, dan "Exif\0\0"
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength)
  const little = view.getUint16(0) === 0x4949
  const u16 = (o) => view.getUint16(o, little)
  const u32 = (o) => view.getUint32(o, little)

  const entries = (ifd) => Array.from({ length: u16(ifd) }, (_, i) => {
    const at = ifd + 2 + i * 12
    return { at, tag: u16(at), type: u16(at + 2), count: u32(at + 4) }
  })

  const ifd0 = u32(4)
  const main = entries(ifd0)

  for (const e of main) {
    if (e.tag === 0x0112) view.setUint16(e.at + 8, 1, little)

    if (e.tag === 0x8825 && removeLocation) {
      const gps = u32(e.at + 8)
      for (const g of entries(gps)) {
        const size = (TYPE_SIZE[g.type] ?? 1) * g.count
        if (size > 4) tiff.fill(0, u32(g.at + 8), u32(g.at + 8) + size)
      }
      tiff.fill(0, gps, gps + 2 + u16(gps) * 12)
    }
  }

  // thumbnail EXIF masih berisi foto asli (belum dipotong), jadi dikosongkan
  const nextAt = ifd0 + 2 + main.length * 12
  const ifd1 = u32(nextAt)
  if (ifd1) {
    const thumb = entries(ifd1)
    const offset = thumb.find((e) => e.tag === 0x0201)
    const length = thumb.find((e) => e.tag === 0x0202)
    if (offset && length) {
      const start = u32(offset.at + 8)
      tiff.fill(0, start, start + u32(length.at + 8))
    }
    view.setUint32(nextAt, 0, little)
  }
  return segment
}

export async function copyExif(original, jpeg, removeLocation) {
  try {
    const segment = await readSegment(original)
    if (!segment) return jpeg
    return new Blob([jpeg.slice(0, 2), clean(segment, removeLocation), jpeg.slice(2)], { type: 'image/jpeg' })
  } catch {
    return jpeg // EXIF rusak: lebih aman tidak disalin
  }
}
