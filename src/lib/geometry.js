// Crop, putar, dan luruskan memakai canvas 2D
export const NO_GEOMETRY = { turns: 0, angle: 0, ratio: 'original', zoom: 1, x: 0, y: 0 }

export const RATIOS = { original: null, '1:1': 1, '4:5': 4 / 5, '3:2': 3 / 2, '2:3': 2 / 3, '9:16': 9 / 16, '16:9': 16 / 9 }

export function applyGeometry(image, g, maxSide = 8192) {
  const sideways = g.turns % 2 === 1
  const width = sideways ? image.height : image.width
  const height = sideways ? image.width : image.height
  const ratio = RATIOS[g.ratio] ?? width / height

  // kotak crop terbesar yang tetap di dalam foto setelah dimiringkan
  const rad = (g.angle * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.abs(Math.sin(rad))
  const cropH = Math.min(width / (ratio * cos + sin), height / (ratio * sin + cos)) / g.zoom
  const cropW = cropH * ratio

  const freeX = Math.max(0, width - (cropW * cos + cropH * sin)) / 2
  const freeY = Math.max(0, height - (cropW * sin + cropH * cos)) / 2
  const centerX = width / 2 + g.x * freeX
  const centerY = height / 2 + g.y * freeY

  const scale = Math.min(1, maxSide / Math.max(cropW, cropH))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(cropW * scale))
  canvas.height = Math.max(1, Math.round(cropH * scale))

  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(scale, scale)
  ctx.rotate(rad)
  ctx.translate(width / 2 - centerX, height / 2 - centerY)
  ctx.rotate((g.turns * Math.PI) / 2)
  ctx.drawImage(image, -image.width / 2, -image.height / 2)
  return canvas
}
