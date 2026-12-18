// Semua file di src/assets/logos otomatis jadi pilihan. Nama file = nama pilihan.
const files = import.meta.glob('../assets/logos/*.{svg,png}', { eager: true, query: '?url', import: 'default' })

export const LOGOS = Object.entries(files)
  .map(([path, url]) => {
    const id = path.split('/').pop().replace(/\.\w+$/, '')
    return { id, url, name: id[0].toUpperCase() + id.slice(1) }
  })
  .sort((a, b) => a.name.localeCompare(b.name))

// kata lain di nama model yang menunjuk ke logo tertentu
const ALIASES = { fujifilm: ['fuji'], apple: ['iphone', 'ipad'], xiaomi: ['redmi', 'poco'] }

export function detectLogo(model = '') {
  const text = model.toLowerCase()
  return LOGOS.find(({ id }) => [id, ...(ALIASES[id] ?? [])].some((word) => text.includes(word)))?.id
}

// choice: 'auto' | 'none' | 'custom' | id logo
export const pickLogo = (images, choice, model) => images[choice === 'auto' ? detectLogo(model) : choice] ?? null
