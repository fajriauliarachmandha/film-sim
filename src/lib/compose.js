// Menambahkan bingkai dan cap tanggal di atas hasil olahan
export const FRAMES = [['none', 'Tanpa'], ['white', 'Putih'], ['black', 'Hitam'], ['polaroid', 'Instan'], ['info', 'Info']]

const MAX_AREA = 16_000_000 // batas canvas di Safari iPhone sekitar 16,7 juta piksel

// baris keterangan: nama kamera di kiri, logo dan data jepretan di kanan
function drawInfo(ctx, { top, width, height }, info, logo) {
  const pad = height * 0.32
  const title = info.model
  const specs = [info.focal, info.aperture, info.shutter, info.iso].filter(Boolean).join('  ')
  const logoH = logo ? height * 0.52 : 0
  const logoW = logo ? Math.min(height * 2.6, (logo.width / logo.height) * logoH) : 0
  const gap = height * 0.22
  const font = (weight, size) => `${weight} ${size}px -apple-system, "Segoe UI", Roboto, sans-serif`
  const titleSize = height * 0.27
  const specSize = height * 0.23

  // kecilkan semuanya kalau tidak muat (misalnya foto tegak)
  ctx.font = font(700, titleSize)
  const titleW = ctx.measureText(title).width
  ctx.font = font(500, specSize)
  const specW = ctx.measureText(specs).width
  const divider = logo && specs ? gap * 2 : 0
  const needed = titleW + specW + logoW + divider + gap * 2
  const fit = Math.min(1, (width - pad * 2) / needed)
  const middle = top + height / 2

  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#111'
  ctx.textAlign = 'left'
  ctx.font = font(700, titleSize * fit)
  ctx.fillText(title, pad, middle)

  ctx.textAlign = 'right'
  ctx.font = font(500, specSize * fit)
  ctx.fillText(specs, width - pad, middle)

  if (logo) {
    let right = width - pad - specW * fit
    if (specs) {
      right -= gap * fit
      ctx.fillStyle = '#c7c7cc'
      ctx.fillRect(right, middle - height * 0.22, Math.max(1, height * 0.015), height * 0.44)
      right -= gap * fit
    }
    const w = logoW * fit
    const h = (logo.height / logo.width) * w
    ctx.drawImage(logo, right - w, middle - h / 2, w, h)
  }
}

export function compose(target, image, { frame, stamp }, date, info, logo) {
  const short = Math.min(image.width, image.height)
  const side = frame === 'none' || frame === 'info' ? 0 : short * 0.045
  const bottom = frame === 'polaroid' ? short * 0.2 : frame === 'info' ? short * 0.13 : side
  const width = image.width + side * 2
  const height = image.height + side + bottom
  const scale = Math.min(1, Math.sqrt(MAX_AREA / (width * height)))

  target.width = Math.round(width * scale)
  target.height = Math.round(height * scale)
  const ctx = target.getContext('2d')
  ctx.scale(scale, scale)
  if (frame !== 'none') {
    ctx.fillStyle = { black: '#0d0d0d', info: '#ffffff' }[frame] ?? '#f7f4ee'
    ctx.fillRect(0, 0, width, height)
  }
  ctx.drawImage(image, side, side)
  if (frame === 'info' && info) drawInfo(ctx, { top: image.height, width, height: bottom }, info, logo)

  if (stamp && date) {
    const size = short * 0.045
    ctx.font = `700 ${size}px "Courier New", monospace`
    ctx.textAlign = 'right'
    ctx.fillStyle = '#ff9b2f'
    ctx.shadowColor = 'rgb(255 80 0 / 0.8)'
    ctx.shadowBlur = size * 0.3 * scale
    ctx.fillText(date, side + image.width - size, side + image.height - size)
  }
}

// tanggal jepret dari EXIF; kalau tidak ada, pakai tanggal file
export async function photoDate(file) {
  const head = await file.slice(0, 131072).text()
  const match = head.match(/(\d{4}):(\d{2}):(\d{2}) \d{2}:\d{2}:\d{2}/)
  const d = new Date(file.lastModified)
  const [y, m, day] = match ? match.slice(1) : [d.getFullYear(), d.getMonth() + 1, d.getDate()]
  const two = (v) => String(v).padStart(2, '0')
  return `'${String(y).slice(-2)} ${two(m)} ${two(day)}`
}
