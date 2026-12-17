// Membaca keterangan foto (EXIF) dan merapikannya untuk bingkai Info
import exifr from 'exifr'

export const NO_INFO = { model: '', focal: '', aperture: '', shutter: '', iso: '' }

const shutterText = (t) => (t >= 1 ? `${Number(t.toFixed(1))}s` : `1/${Math.round(1 / t)}s`)

export async function readInfo(file) {
  let tags = {}
  try {
    tags = (await exifr.parse(file, ['Make', 'Model', 'FocalLength', 'FNumber', 'ExposureTime', 'ISO'])) ?? {}
  } catch {
    // foto tanpa EXIF (PNG, hasil unduhan medsos) dibiarkan kosong
  }

  const make = String(tags.Make ?? '').trim()
  const model = String(tags.Model ?? '').trim()
  const brand = make.split(/[\s,]+/)[0]
  // beberapa model sudah memuat nama pabrikan, misalnya "PENTAX WG-1000"
  const hasBrand = /pentax/i.test(model) || (brand && model.toLowerCase().startsWith(brand.toLowerCase()))

  return {
    model: hasBrand ? model : [brand, model].filter(Boolean).join(' '),
    focal: tags.FocalLength ? `${Number(tags.FocalLength.toFixed(1))}mm` : '',
    aperture: tags.FNumber ? `f/${Number(tags.FNumber.toFixed(1))}` : '',
    shutter: tags.ExposureTime ? shutterText(tags.ExposureTime) : '',
    iso: tags.ISO ? `ISO${tags.ISO}` : '',
  }
}

// isian manual menimpa data EXIF
export const mergeInfo = (exif, manual) =>
  Object.fromEntries(Object.keys(NO_INFO).map((key) => [key, manual[key].trim() || exif?.[key] || '']))

export const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new Image()
  image.onload = () => resolve(image)
  image.onerror = reject
  image.src = src
})

// logo diperkecil agar muat disimpan di localStorage
export async function fileToLogo(file) {
  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url)
    const width = image.naturalWidth || 320
    const height = image.naturalHeight || 320
    const scale = Math.min(1, 320 / Math.max(width, height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
