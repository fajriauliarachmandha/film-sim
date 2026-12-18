// Ikon rol film buatan sendiri, dipakai saat belum ada foto
const ROLLS = {
  original: ['#8e8e93', '—'],
  portra: ['#c98b70', '400'],
  gold: ['#b7791f', '200'],
  ektar: ['#a8324a', '100'],
  superia: ['#1f8a8a', '400'],
  pro400h: ['#6b8fb5', '400'],
  velvia: ['#7b3fa0', '50'],
  chrome: ['#5f7161', 'CC'],
  cinestill: ['#3b4a8c', '800'],
  trix: ['#48484a', '400'],
  acros: ['#6e6e73', '100'],
  ixus: ['#2a6fb5', 'IXUS'], finepix: ['#2e8b57', 'FP'], cybershot: ['#3a3a8c', 'CS'], exilim: ['#c0392b', 'EX'],
  coolpix: ['#c99a1f', 'CP'], easyshare: ['#d9822b', 'ES'], grpositive: ['#4a4a4f', 'GR'], flash: ['#8e8e93', '⚡'],
  tokyo: ['#7fb5d9', '東京'], kyoto: ['#a88f6b', '京'], shonan: ['#2aa8b8', '湘'], showa: ['#b5651d', '昭'],
  neon: ['#c2185b', '夜'], harajuku: ['#e58fb0', '原'], kanto: ['#5b8c85', '関'], hokkaido: ['#9db8cf', '雪'],
  lut: ['#2f6fd6', 'LUT'],
}

export function FilmRoll({ id }) {
  const [color, text] = ROLLS[id] ?? ROLLS.lut
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="size-full">
      {/* ekor film */}
      <path d="M40 22h18v24H40z" fill="#5a4636" />
      {[24, 42].map((y) => [44, 49, 54].map((x) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="2.5" height="2" rx="0.5" fill="#f2f2f7" />
      )))}
      {/* tabung */}
      <rect x="19" y="5" width="10" height="7" rx="2" fill="#2c2c2e" />
      <rect x="9" y="11" width="32" height="46" rx="4" fill={color} />
      <rect x="7" y="10" width="36" height="7" rx="2" fill="#2c2c2e" />
      <rect x="7" y="51" width="36" height="7" rx="2" fill="#2c2c2e" />
      <rect x="12" y="25" width="26" height="18" rx="2" fill="#fff" />
      <text x="25" y="38" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1c1c1e">{text}</text>
    </svg>
  )
}
