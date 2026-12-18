// Semua angka adalah pendekatan "gaya" film, bukan profil resmi Kodak/Fujifilm.
const base = {
  exposure: 0, contrast: 0, saturation: 1, temp: 0, tint: 0, fade: 0,
  shadow: [0, 0, 0], highlight: [0, 0, 0],
  mono: 0, mix: [0.3, 0.59, 0.11], grain: 0, vignette: 0,
  halation: 0, leak: 0,
  leakX: 0, leakY: 0.3, leakSize: 0.75, leakColor: [1, 0.38, 0.08], // posisi (0-1, 0,0 = kiri atas), ukuran, warna
  curve: [0, 0.25, 0.5, 0.75, 1], // tinggi 5 titik tone curve
  hsl: Array.from({ length: 8 }, () => [0, 0, 0]), // [hue, saturasi, terang] per warna
  stamp: false, frame: 'none', logo: 'auto',
  info: { model: '', focal: '', aperture: '', shutter: '', iso: '' }, // isian manual bingkai Info
}

const make = (id, name, values, group = 'film') => ({ ...base, ...values, id, name, group })
// digicam dan gaya Jepang tetap satu kelompok dengan film (hanya dipisah di kode agar mudah dicari)
const digicam = (id, name, values) => make(id, name, values)
const jepang = (id, name, values) => make(id, name, values)

export const GROUPS = [['film', 'Film Simulation']]

// kunci yang ikut disimpan saat preset bawaan disetel ulang
export const TUNABLE = ['exposure', 'contrast', 'saturation', 'temp', 'tint', 'fade', 'shadow', 'highlight', 'mono', 'mix',
  'grain', 'vignette', 'halation', 'leak', 'leakX', 'leakY', 'leakSize', 'leakColor', 'curve', 'hsl']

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
  // --- digicam: kesan kamera saku era CCD (pendekatan gaya) ---
  digicam('ixus', 'Canon IXUS CCD', {
    exposure: 0.1, contrast: 0.18, saturation: 1.18, temp: 0.05,
    shadow: [0, 0.01, 0.03], highlight: [0.03, 0.02, 0], grain: 0.12, vignette: 0.08,
  }),
  digicam('finepix', 'Fujifilm FinePix CCD', {
    exposure: 0.05, contrast: 0.2, saturation: 1.22, temp: -0.05, tint: -0.03,
    shadow: [-0.01, 0.015, 0.03], grain: 0.1,
  }),
  digicam('cybershot', 'Sony Cyber-shot', {
    exposure: 0.15, contrast: 0.15, saturation: 1.1, temp: -0.12, fade: 0.02,
    shadow: [-0.01, 0, 0.03], highlight: [0, 0.01, 0.03], grain: 0.1,
  }),
  digicam('exilim', 'Casio Exilim', {
    exposure: 0.25, contrast: 0.25, saturation: 1.05, temp: 0.08,
    highlight: [0.02, 0.02, 0.01], vignette: 0.1, grain: 0.1,
  }),
  digicam('coolpix', 'Nikon Coolpix', {
    exposure: 0.05, contrast: 0.1, saturation: 1.1, temp: 0.12, tint: 0.05, fade: 0.03,
    shadow: [0.01, 0.015, 0], grain: 0.15,
  }),
  digicam('easyshare', 'Kodak EasyShare', {
    contrast: 0.12, saturation: 1.25, temp: 0.15, tint: 0.02,
    shadow: [0, 0.015, 0], highlight: [0.03, 0.015, -0.02], grain: 0.15,
  }),
  digicam('grpositive', 'Ricoh GR Positive', {
    exposure: -0.03, contrast: 0.32, saturation: 1.15, temp: -0.02,
    shadow: [-0.01, 0, 0.02], grain: 0.22, vignette: 0.12,
  }),
  digicam('flash', 'Digicam Flash', {
    exposure: 0.2, contrast: 0.3, saturation: 0.95, temp: -0.02,
    highlight: [0.02, 0.02, 0.02], vignette: 0.35, grain: 0.18,
  }),

  // --- gaya Jepang: terang, lembut, warna bersih (pendekatan gaya) ---
  jepang('tokyo', 'Tokyo Airy', {
    exposure: 0.3, contrast: -0.15, saturation: 0.85, temp: -0.1, tint: -0.03, fade: 0.08,
    shadow: [0, 0.015, 0.03], highlight: [0.01, 0.015, 0.02], grain: 0.1,
  }),
  jepang('kyoto', 'Kyoto Fade', {
    exposure: 0.1, contrast: -0.05, saturation: 0.8, temp: 0.12, fade: 0.07,
    shadow: [0, 0.015, 0], highlight: [0.03, 0.02, -0.01], grain: 0.2,
  }),
  jepang('shonan', 'Shonan Summer', {
    exposure: 0.15, contrast: 0.05, saturation: 1.15, temp: -0.15,
    shadow: [0, 0.02, 0.03], highlight: [0.02, 0.02, 0.02], grain: 0.1,
  }),
  jepang('showa', 'Showa Retro', {
    contrast: 0.05, saturation: 0.85, temp: 0.25, fade: 0.1,
    shadow: [0.02, 0.01, -0.01], grain: 0.4, vignette: 0.2, leak: 0.25, leakX: 1, leakY: 0.15, leakSize: 0.6,
  }),
  jepang('neon', 'Tokyo Night Neon', {
    contrast: 0.25, saturation: 1.2, temp: -0.2, tint: 0.1,
    shadow: [0.02, -0.01, 0.05], highlight: [0.03, 0, 0.02], halation: 0.7, grain: 0.35, vignette: 0.2,
  }),
  jepang('harajuku', 'Harajuku Pastel', {
    exposure: 0.25, contrast: -0.2, saturation: 0.9, temp: 0.02, tint: 0.1, fade: 0.08,
    highlight: [0.03, 0, 0.02], shadow: [0.01, 0, 0.02], grain: 0.08,
  }),
  jepang('kanto', 'Kanto Clear', {
    exposure: 0.08, contrast: 0.03, saturation: 1, temp: -0.04, tint: -0.02,
    shadow: [0, 0.01, 0.015], grain: 0.1,
  }),
  jepang('hokkaido', 'Hokkaido Snow', {
    exposure: 0.3, contrast: 0.05, saturation: 0.8, temp: -0.2, fade: 0.04,
    shadow: [0, 0.01, 0.04], highlight: [0, 0.01, 0.03], grain: 0.08,
  }),
]
