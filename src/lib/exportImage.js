import { copyExif } from './exif.js'

export const EXPORT_DEFAULTS = { type: 'image/jpeg', maxSide: 0, quality: 0.92, exif: true, removeLocation: true }

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' }

export function loadOptions() {
  try {
    return { ...EXPORT_DEFAULTS, ...JSON.parse(localStorage.getItem('film-sim-export')) }
  } catch {
    return EXPORT_DEFAULTS
  }
}

export async function encode(canvas, options, original) {
  const scale = options.maxSide ? Math.min(1, options.maxSide / Math.max(canvas.width, canvas.height)) : 1
  let source = canvas
  if (scale < 1) {
    source = document.createElement('canvas')
    source.width = Math.round(canvas.width * scale)
    source.height = Math.round(canvas.height * scale)
    const ctx = source.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(canvas, 0, 0, source.width, source.height)
  }

  let blob = await new Promise((done) => source.toBlob(done, options.type, options.quality))
  if (!blob) throw new Error('Gagal membuat file gambar.')
  if (blob.type === 'image/jpeg' && original && options.exif) {
    blob = await copyExif(original, blob, options.removeLocation)
  }
  // browser yang tidak bisa membuat WebP akan memberi PNG, jadi ikuti tipe aslinya
  return { blob, extension: EXTENSIONS[blob.type] ?? 'jpg' }
}
