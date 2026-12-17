// Kurva halus yang melewati 5 titik (monoton di tiap ruas, tidak "melompat")
export function curveTable(ys) {
  const step = 0.25
  const slopes = ys.slice(1).map((y, i) => (y - ys[i]) / step)
  const tangent = ys.map((_, i) => {
    const a = slopes[i - 1] ?? slopes[0]
    const b = slopes[i] ?? slopes[i - 1]
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })

  return Array.from({ length: 256 }, (_, n) => {
    const x = n / 255
    const i = Math.min(3, Math.floor(x / step))
    const t = (x - i * step) / step
    const t2 = t * t
    const t3 = t2 * t
    const y = (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * step * tangent[i]
      + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * step * tangent[i + 1]
    return Math.min(1, Math.max(0, y))
  })
}
