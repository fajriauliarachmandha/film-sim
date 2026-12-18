// Templat photostrip dan kolase. Semua ukuran memakai satuan "piksel logis";
// parameter scale hanya mengecilkan hasil (untuk thumbnail pilihan templat).

export const THEMES = {
  cream: { label: 'Krem', bg: '#f7f4ee', ink: '#2b2622', accent: ['#e8553d', '#f2b134', '#3a8f85'] },
  white: { label: 'Putih', bg: '#ffffff', ink: '#1d1d1f', accent: ['#e8553d', '#f2b134', '#3a8f85'] },
  black: { label: 'Hitam', bg: '#0d0d0d', ink: '#f2efe6', accent: ['#f0a030', '#e8553d', '#f2efe6'] },
  yellow: { label: 'Kuning', bg: '#ffd23f', ink: '#2b2622', accent: ['#ff7a59', '#ffffff', '#7a5cff'] },
  blue: { label: 'Biru', bg: '#4a7cff', ink: '#ffffff', accent: ['#ffd23f', '#ff7aa8', '#ffffff'] },
  purple: { label: 'Ungu', bg: '#b36bff', ink: '#ffffff', accent: ['#ffd23f', '#ff7aa8', '#ffffff'] },
  pink: { label: 'Pink', bg: '#ffd6e4', ink: '#7a2e4a', accent: ['#ff7aa8', '#ffffff', '#f2b134'] },
  green: { label: 'Hijau', bg: '#cfeccb', ink: '#2f5d3a', accent: ['#ffffff', '#ff9bb8', '#f2b134'] },
  sky: { label: 'Langit', bg: '#cfe6fb', ink: '#2c4f7a', accent: ['#ffd23f', '#ff9bb8', '#ffffff'] },
  peach: { label: 'Persik', bg: '#ffe2cc', ink: '#7a4a2e', accent: ['#ff9b6a', '#ffffff', '#7ac4a8'] },
}

// frame = ukuran satu foto; pad = ruang kiri/kanan; top/bottom = ruang atas/bawah (bawah untuk teks)
export const TEMPLATES = {
  classic: { label: 'Klasik', counts: [4, 3], cols: 1, frame: [1000, 760], pad: 70, gap: 50, top: 70, bottom: 230, shape: 'rect', border: 0, themes: ['cream', 'black', 'pink', 'sky'] },
  film: { label: 'Rol Film', counts: [4, 3], cols: 1, frame: [900, 680], pad: 150, gap: 90, top: 120, bottom: 150, shape: 'rect', border: 0, decor: 'film', themes: ['black', 'cream'] },
  thin: { label: 'Bingkai Tipis', counts: [3, 4], cols: 1, frame: [1000, 760], pad: 60, gap: 60, top: 60, bottom: 230, shape: 'rect', border: 8, themes: ['white', 'cream', 'black'] },
  booth: { label: 'Photobooth', counts: [4, 3], cols: 1, frame: [940, 700], pad: 90, gap: 70, top: 90, bottom: 250, shape: 'round', border: 10, decor: 'stickers', stickers: ['smiley', 'star', 'sparkle', 'heart'], themes: ['yellow', 'blue', 'purple'] },
  heart: { label: 'Hati', counts: [4, 3], cols: 1, frame: [860, 780], pad: 110, gap: 40, top: 90, bottom: 220, shape: 'heart', border: 0, decor: 'stickers', stickers: ['heart', 'sparkle'], themes: ['pink', 'green', 'sky'] },
  bunting: { label: 'Bendera Pesta', counts: [3, 4], cols: 1, frame: [940, 700], pad: 100, gap: 60, top: 260, bottom: 240, shape: 'round', border: 0, decor: 'bunting', themes: ['sky', 'peach', 'green'] },
  bloom: { label: 'Bunga', counts: [3, 4], cols: 1, frame: [820, 820], pad: 110, gap: 50, top: 90, bottom: 230, shape: 'circle', border: 0, decor: 'stickers', stickers: ['flower', 'sparkle', 'flower'], themes: ['green', 'pink', 'peach'] },
  wide: { label: 'Memanjang', counts: [4, 3], cols: 'n', frame: [700, 900], pad: 70, gap: 40, top: 70, bottom: 190, shape: 'rect', border: 0, themes: ['cream', 'black', 'white'] },
  grid: { label: 'Kisi 2×2', counts: [4], cols: 2, frame: [1100, 1100], pad: 60, gap: 40, top: 60, bottom: 200, shape: 'rect', border: 0, themes: ['cream', 'black', 'pink'] },
  duo: { label: 'Berdua', counts: [2], cols: 2, frame: [1000, 1400], pad: 60, gap: 40, top: 60, bottom: 200, shape: 'rect', border: 0, themes: ['cream', 'black', 'sky'] },
}

export const formatDate = (date = new Date()) =>
  date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })

function layoutOf(t, n) {
  const cols = t.cols === 'n' ? n : t.cols
  const rows = Math.ceil(n / cols)
  const [w, h] = t.frame
  return {
    width: t.pad * 2 + cols * w + (cols - 1) * t.gap,
    height: t.top + rows * h + (rows - 1) * t.gap + t.bottom,
    rects: Array.from({ length: n }, (_, i) => ({
      x: t.pad + (i % cols) * (w + t.gap),
      y: t.top + Math.floor(i / cols) * (h + t.gap),
      w, h,
    })),
  }
}

// ---------- bentuk ----------
function heartPath(ctx, x, y, w, h) {
  const p = (u, v) => [x + u * w, y + v * h]
  ctx.moveTo(...p(0.5, 0.26))
  ctx.bezierCurveTo(...p(0.5, 0.08), ...p(0.38, 0), ...p(0.25, 0))
  ctx.bezierCurveTo(...p(0.1, 0), ...p(0, 0.12), ...p(0, 0.3))
  ctx.bezierCurveTo(...p(0, 0.56), ...p(0.3, 0.76), ...p(0.5, 1))
  ctx.bezierCurveTo(...p(0.7, 0.76), ...p(1, 0.56), ...p(1, 0.3))
  ctx.bezierCurveTo(...p(1, 0.12), ...p(0.9, 0), ...p(0.75, 0))
  ctx.bezierCurveTo(...p(0.62, 0), ...p(0.5, 0.08), ...p(0.5, 0.26))
  ctx.closePath()
}

function shapePath(ctx, shape, x, y, w, h) {
  ctx.beginPath()
  if (shape === 'heart') heartPath(ctx, x, y, w, h)
  else if (shape === 'circle') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
  else if (shape === 'round') ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.08)
  else ctx.rect(x, y, w, h)
}

// ---------- stiker ----------
function star(ctx, cx, cy, r, points = 5, inner = 0.45) {
  ctx.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 ? r * inner : r
    const angle = -Math.PI / 2 + (i * Math.PI) / points
    ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
  }
  ctx.closePath()
}

function sparkle(ctx, cx, cy, r) {
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.quadraticCurveTo(cx, cy, cx + r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy + r)
  ctx.quadraticCurveTo(cx, cy, cx - r, cy)
  ctx.quadraticCurveTo(cx, cy, cx, cy - r)
  ctx.closePath()
}

function drawSticker(ctx, kind, cx, cy, r, theme, index) {
  const fill = theme.accent[index % theme.accent.length]
  ctx.save()
  ctx.lineWidth = Math.max(4, r * 0.08)
  ctx.strokeStyle = theme.ink
  ctx.lineJoin = 'round'
  if (kind === 'smiley') {
    ctx.fillStyle = '#ffd23f'
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    ctx.fillStyle = theme.ink
    for (const dx of [-0.35, 0.35]) { ctx.beginPath(); ctx.ellipse(cx + dx * r, cy - r * 0.2, r * 0.09, r * 0.15, 0, 0, Math.PI * 2); ctx.fill() }
    ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(cx, cy + r * 0.05, r * 0.55, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke()
  } else if (kind === 'star') {
    ctx.fillStyle = fill; star(ctx, cx, cy, r); ctx.fill(); ctx.stroke()
  } else if (kind === 'sparkle') {
    ctx.fillStyle = fill; sparkle(ctx, cx, cy, r); ctx.fill(); ctx.stroke()
  } else if (kind === 'heart') {
    ctx.fillStyle = fill; ctx.beginPath(); heartPath(ctx, cx - r, cy - r * 0.9, r * 2, r * 1.8); ctx.fill(); ctx.stroke()
  } else if (kind === 'flower') {
    ctx.fillStyle = fill
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3
      ctx.beginPath(); ctx.arc(cx + Math.cos(angle) * r * 0.55, cy + Math.sin(angle) * r * 0.55, r * 0.42, 0, Math.PI * 2); ctx.fill()
    }
    ctx.fillStyle = '#ffd23f'
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

// ---------- teks ----------
function fitText(ctx, text, x, y, maxWidth, size, weight, family) {
  ctx.font = `${weight} ${size}px ${family}`
  const width = ctx.measureText(text).width
  if (width > maxWidth) ctx.font = `${weight} ${Math.floor((size * maxWidth) / width)}px ${family}`
  ctx.fillText(text, x, y)
}

const ROUNDED = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif'
const PLAIN = 'system-ui, sans-serif'
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'

function drawFooter(ctx, t, theme, width, height, caption, date) {
  if (!caption && !date) return
  ctx.fillStyle = theme.ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const maxWidth = width - t.pad * 2
  const centerY = height - t.bottom / 2
  const playful = t.decor === 'stickers' || t.decor === 'bunting'
  const family = playful ? ROUNDED : PLAIN
  const weight = playful ? 800 : 600
  if (caption && date) {
    fitText(ctx, caption, width / 2, centerY - 28, maxWidth, 74, weight, family)
    fitText(ctx, date, width / 2, centerY + 52, maxWidth, 40, 500, MONO)
  } else if (caption) {
    fitText(ctx, caption, width / 2, centerY, maxWidth, 84, weight, family)
  } else {
    fitText(ctx, date, width / 2, centerY, maxWidth, 46, 500, MONO)
  }
}

// ---------- hiasan ----------
function drawFilmDecor(ctx, t, theme, width, height, rects) {
  ctx.fillStyle = theme.bg === '#0d0d0d' ? '#f2efe6' : '#0d0d0d'
  for (let y = 36; y < height - 40; y += 104) {
    for (const x of [(t.pad - 46) / 2, width - (t.pad - 46) / 2 - 46]) {
      ctx.beginPath(); ctx.roundRect(x, y, 46, 64, 12); ctx.fill()
    }
  }
  ctx.fillStyle = theme.accent[0]
  ctx.textBaseline = 'middle'
  ctx.font = `600 34px ${MONO}`
  ctx.textAlign = 'left'
  ctx.fillText('FILM SIM 400', t.pad, t.top / 2)
  rects.forEach((r, i) => {
    ctx.textAlign = 'left'
    ctx.fillText(`▸ ${i + 1}A`, r.x, r.y + r.h + t.gap / 2)
    ctx.textAlign = 'right'
    ctx.fillText(`${i + 1}`, r.x + r.w, r.y + r.h + t.gap / 2)
  })
}

function drawBunting(ctx, theme, width) {
  const sag = 70
  const y0 = 70
  ctx.strokeStyle = theme.ink
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(0, y0)
  ctx.quadraticCurveTo(width / 2, y0 + sag * 2, width, y0)
  ctx.stroke()
  const flags = 9
  for (let i = 0; i < flags; i++) {
    const u = (i + 0.5) / flags
    const x = u * width
    const y = y0 + 2 * sag * u * (1 - u) * 2 // titik di kurva kuadrat tali
    ctx.fillStyle = theme.accent[i % theme.accent.length]
    ctx.beginPath()
    ctx.moveTo(x - 52, y - 8); ctx.lineTo(x + 52, y - 8); ctx.lineTo(x, y + 112)
    ctx.closePath(); ctx.fill()
  }
}

function drawStickers(ctx, t, theme, rects) {
  const size = Math.min(t.frame[0], t.frame[1]) * 0.12
  rects.forEach((r, i) => {
    const kind = t.stickers[i % t.stickers.length]
    const right = i % 2 === 1
    drawSticker(ctx, kind, right ? r.x + r.w - size * 0.2 : r.x + size * 0.2, r.y + size * 0.55, size, theme, i)
  })
}

// ---------- utama ----------
// photos: canvas hasil olahan (diulang kalau kurang dari jumlah bingkai)
export function drawCollage(photos, templateId, options = {}, scale = 1) {
  const t = TEMPLATES[templateId] || TEMPLATES.classic
  const theme = THEMES[t.themes.includes(options.theme) ? options.theme : t.themes[0]]
  const n = t.counts.includes(options.count) ? options.count : t.counts[0]
  const { width, height, rects } = layoutOf(t, n)

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, width, height)

  if (t.decor === 'bunting') drawBunting(ctx, theme, width)
  if (t.decor === 'film') drawFilmDecor(ctx, t, theme, width, height, rects)

  rects.forEach((r, i) => {
    const photo = photos[i % photos.length]
    ctx.save()
    shapePath(ctx, t.shape, r.x, r.y, r.w, r.h)
    ctx.clip()
    const k = Math.max(r.w / photo.width, r.h / photo.height)
    const w = r.w / k
    const h = r.h / k
    ctx.drawImage(photo, (photo.width - w) / 2, (photo.height - h) / 2, w, h, r.x, r.y, r.w, r.h)
    ctx.restore()
    if (t.border) {
      shapePath(ctx, t.shape, r.x, r.y, r.w, r.h)
      ctx.lineWidth = t.border
      ctx.strokeStyle = theme.ink
      ctx.stroke()
    }
  })

  if (t.decor === 'stickers') drawStickers(ctx, t, theme, rects)
  drawFooter(ctx, t, theme, width, height, options.caption?.trim(), options.date)
  return canvas
}
