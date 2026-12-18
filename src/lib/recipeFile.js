// Resep dibagikan sebagai file .json. Isi file dari orang lain diperiksa dulu.
import { PRESETS } from '../presets.js'

const toBase64 = (bytes) => {
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(text)
}
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

export function recipeToBlob({ name, settings, lut }) {
  const recipe = { name, settings, lut: lut && { name: lut.name, size: lut.size, data: toBase64(lut.data) } }
  return new Blob([JSON.stringify({ app: 'film-sim', version: 1, recipe })], { type: 'application/json' })
}

const number = (value, fallback) => (Number.isFinite(value) ? Math.min(3, Math.max(-3, value)) : fallback)

export function parseRecipe(text, base) {
  const file = JSON.parse(text)
  const recipe = file?.recipe
  const name = typeof recipe?.name === 'string' ? recipe.name.trim().slice(0, 40) : ''
  if (file?.app !== 'film-sim' || !name || !recipe.settings) throw new Error('Ini bukan file resep Film Sim.')

  const input = recipe.settings
  const settings = { ...base }
  for (const [key, value] of Object.entries(base)) {
    if (typeof value === 'number') settings[key] = number(input[key], value)
  }
  for (const key of ['shadow', 'highlight', 'mix', 'curve', 'leakColor']) {
    settings[key] = base[key].map((v, i) => number(input[key]?.[i], v))
  }
  settings.hsl = base.hsl.map((row, i) => row.map((v, k) => number(input.hsl?.[i]?.[k], v)))
  settings.stamp = input.stamp === true
  if (['none', 'white', 'black', 'polaroid', 'info'].includes(input.frame)) settings.frame = input.frame
  if (PRESETS.some((p) => p.id === input.id)) settings.id = input.id

  let lut = null
  if (recipe.lut) {
    const { size, data } = recipe.lut
    const bytes = fromBase64(String(data))
    if (!Number.isInteger(size) || size < 2 || size > 129 || bytes.length !== size ** 3 * 3) {
      throw new Error('LUT di dalam resep rusak.')
    }
    lut = { name: String(recipe.lut.name).slice(0, 80), size, data: bytes }
  }
  return { name, settings, lut }
}
