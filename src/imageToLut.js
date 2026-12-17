// Membuat LUT dengan memindahkan warna foto referensi ke foto sumber (di ruang warna Oklab)
const SIZE = 33
const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v))

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

function toOklab(r, g, b) {
  r = toLinear(r); g = toLinear(g); b = toLinear(b)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function toRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => toSrgb(clamp(v)))
}

// ringkasan warna sebuah foto
async function analyze(file) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: 256 })
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 0, 0)
  image.close()
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)

  const labs = []
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    labs.push(toOklab(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255))
  }

  const stat = (k) => {
    const mean = labs.reduce((sum, p) => sum + p[k], 0) / labs.length
    const std = Math.sqrt(labs.reduce((sum, p) => sum + (p[k] - mean) ** 2, 0) / labs.length)
    return { mean, std }
  }
  const sorted = labs.map((p) => p[0]).sort((x, y) => x - y)
  // 11 titik sebaran terang-gelap
  const tones = Array.from({ length: 11 }, (_, i) =>
    sorted[Math.round((0.01 + 0.098 * i) * (sorted.length - 1))])

  return { tones, a: stat(1), b: stat(2) }
}

// kurva terang-gelap: dibuat halus dan dibatasi agar tidak pecah
function toneCurve(from, to) {
  const points = [[0, clamp(to[0] - from[0], -0.1, 0.15)]]
  from.forEach((x, i) => {
    if (x > points.at(-1)[0] + 0.02 && x < 0.98) points.push([x, clamp(to[i] - x, -0.25, 0.25) * 0.8])
  })
  points.push([1, clamp(to[10] - from[10], -0.15, 0.05)])

  return (L) => {
    let i = 1
    while (i < points.length - 1 && L > points[i][0]) i++
    const [x0, y0] = points[i - 1]
    const [x1, y1] = points[i]
    return L + y0 + (y1 - y0) * clamp((L - x0) / (x1 - x0))
  }
}

// perkiraan foto "biasa", dipakai kalau belum ada foto sendiri
const NEUTRAL = {
  tones: [0.15, 0.25, 0.33, 0.41, 0.49, 0.56, 0.63, 0.7, 0.78, 0.86, 0.96],
  a: { mean: 0, std: 0.04 },
  b: { mean: 0.01, std: 0.05 },
}

export async function imageToLut(referenceFile, sourceFile) {
  const [ref, src] = await Promise.all([
    analyze(referenceFile),
    sourceFile ? analyze(sourceFile) : NEUTRAL,
  ])
  const curve = toneCurve(src.tones, ref.tones)
  const channel = (value, from, to) =>
    (value - from.mean) * clamp(to.std / (from.std + 1e-5), 0.6, 1.5) + to.mean

  const data = new Uint8Array(SIZE ** 3 * 3)
  let i = 0
  for (let b = 0; b < SIZE; b++) {
    for (let g = 0; g < SIZE; g++) {
      for (let r = 0; r < SIZE; r++) {
        const [L, A, B] = toOklab(r / (SIZE - 1), g / (SIZE - 1), b / (SIZE - 1))
        const rgb = toRgb(curve(L), channel(A, src.a, ref.a), channel(B, src.b, ref.b))
        for (const v of rgb) data[i++] = Math.round(clamp(v) * 255)
      }
    }
  }
  return { size: SIZE, data }
}
