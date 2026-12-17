// Semua angka adalah pendekatan "gaya" film, bukan profil resmi Kodak/Fujifilm.
const base = {
  exposure: 0, contrast: 0, saturation: 1, temp: 0, tint: 0, fade: 0,
  shadow: [0, 0, 0], highlight: [0, 0, 0],
  mono: 0, mix: [0.3, 0.59, 0.11], grain: 0, vignette: 0,
  halation: 0, leak: 0,
  curve: [0, 0.25, 0.5, 0.75, 1], // tinggi 5 titik tone curve
  hsl: Array.from({ length: 8 }, () => [0, 0, 0]), // [hue, saturasi, terang] per warna
  stamp: false, frame: 'none',
  info: { model: '', focal: '', aperture: '', shutter: '', iso: '' }, // isian manual bingkai Info
}

const make = (id, name, values) => ({ ...base, ...values, id, name })

export const PRESETS = [
  make('original', 'Original', {}),
  make('portra', 'Kodak Portra 400', {
    exposure: 0.12, contrast: -0.1, saturation: 0.92, temp: 0.12, fade: 0.04,
    shadow: [0, 0.01, 0.02], highlight: [0.04, 0.015, -0.02], grain: 0.25,
  }),
  make('gold', 'Kodak Gold 200', {
    exposure: 0.08, contrast: 0.12, saturation: 1.12, temp: 0.28, tint: 0.03, fade: 0.03,
    shadow: [0.02, 0.005, -0.02], highlight: [0.05, 0.025, -0.04], grain: 0.3, vignette: 0.15,
  }),
  make('ektar', 'Kodak Ektar 100', {
    contrast: 0.25, saturation: 1.3, temp: 0.06,
    shadow: [-0.01, 0, 0.02], grain: 0.1,
  }),
  make('superia', 'Fuji Superia 400', {
    contrast: 0.12, saturation: 1.05, temp: -0.08, tint: -0.08, fade: 0.03,
    shadow: [-0.02, 0.025, 0.02], grain: 0.35,
  }),
  make('pro400h', 'Fuji Pro 400H', {
    exposure: 0.2, contrast: -0.18, saturation: 0.82, temp: -0.08, tint: -0.04, fade: 0.06,
    shadow: [-0.01, 0.02, 0.03], highlight: [0.01, 0.01, 0], grain: 0.2,
  }),
  make('velvia', 'Fuji Velvia 50', {
    exposure: -0.05, contrast: 0.35, saturation: 1.45, tint: 0.05,
    shadow: [0.01, -0.01, 0.03], grain: 0.08, vignette: 0.2,
  }),
  make('chrome', 'Fuji Classic Chrome', {
    contrast: 0.2, saturation: 0.72, temp: -0.03, fade: 0.02,
    shadow: [-0.015, 0.005, 0.025], highlight: [0.02, 0.01, -0.015], grain: 0.15,
  }),
  make('cinestill', 'CineStill 800T', {
    contrast: 0.1, saturation: 1.05, temp: -0.35, tint: 0.03, fade: 0.04,
    shadow: [-0.02, 0.01, 0.05], highlight: [0.05, 0, -0.01], grain: 0.5, vignette: 0.2, halation: 0.6,
  }),
  make('trix', 'Kodak Tri-X 400 (B&W)', {
    mono: 1, contrast: 0.35, grain: 0.6, vignette: 0.2, mix: [0.35, 0.5, 0.15],
  }),
  make('acros', 'Fuji Acros 100 (B&W)', {
    mono: 1, contrast: 0.2, grain: 0.15, mix: [0.25, 0.65, 0.1],
  }),
]
