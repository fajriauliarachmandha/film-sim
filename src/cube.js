// Membaca file LUT 3D berformat .cube
const MAX_SIZE = 129

export function parseCube(text) {
  let size = 0
  const values = []

  // \r saja juga dianggap ganti baris
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    if (line.startsWith('LUT_1D_SIZE')) {
      throw new Error('File ini LUT 1D. Yang didukung hanya LUT 3D.')
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      size = Number(line.split(/\s+/)[1])
    } else if (/^[-+.\d]/.test(line)) {
      const rgb = line.split(/\s+/).map(Number)
      if (rgb.length === 3) values.push(...rgb)
    }
  }

  if (!size) {
    throw new Error('Baris LUT_3D_SIZE tidak ditemukan. Pastikan ini file .cube asli, bukan zip atau halaman web yang diganti namanya.')
  }
  if (!Number.isInteger(size) || size < 2 || size > MAX_SIZE) {
    throw new Error(`Ukuran LUT ${size} tidak didukung (2 sampai ${MAX_SIZE}).`)
  }
  if (values.length !== size ** 3 * 3) {
    throw new Error(`Isi file tidak lengkap: seharusnya ${size ** 3} baris warna, terbaca ${values.length / 3}.`)
  }
  if (values.some(Number.isNaN)) {
    throw new Error('Ada nilai warna yang bukan angka di dalam file.')
  }

  const data = Uint8Array.from(values, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255))
  return { size, data }
}

// Kebalikan parseCube: LUT dijadikan isi file .cube
export function toCube({ size, data }) {
  const lines = [`LUT_3D_SIZE ${size}`]
  for (let i = 0; i < data.length; i += 3) {
    lines.push([0, 1, 2].map((k) => (data[i + k] / 255).toFixed(6)).join(' '))
  }
  return lines.join('\n') + '\n'
}
