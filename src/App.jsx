import { useEffect, useMemo, useRef, useState } from 'react'
import { GROUPS, PRESETS, TUNABLE } from './presets.js'
import { parseCube, toCube } from './cube.js'
import { imageToLut } from './imageToLut.js'
import { createRenderer } from './renderer.js'
import { Check, Copy, Download, BookmarkPlus, FileUp, LayoutGrid, Redo2, Settings2, Share, Undo2, ImagePlus, Layers, RotateCcw, RotateCw, SquareSplitHorizontal, Trash2, WandSparkles, X } from 'lucide-react'
import { zip } from 'fflate'
import { deleteLut, deleteRecipe, getLuts, getRecipes, saveLut, saveRecipe } from '@/lib/lutStore'
import { applyGeometry, NO_GEOMETRY, RATIOS } from '@/lib/geometry'
import { compose, FRAMES, photoDate } from '@/lib/compose'
import { detectLogo, LOGOS, pickLogo } from '@/lib/logos'
import { fileToLogo, loadImage, mergeInfo, NO_INFO, readInfo } from '@/lib/meta'
import { Input } from '@/components/ui/input'
import { Params } from '@/components/Params'
import { ExportDialog } from '@/components/ExportDialog'
import { CollageDialog } from '@/components/CollageDialog'
import { useHistory } from '@/lib/history'
import { encode, loadOptions } from '@/lib/exportImage'
import { parseRecipe, recipeToBlob } from '@/lib/recipeFile'
import { drawCollage } from '@/lib/collage'
import { CurveEditor } from '@/components/CurveEditor'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { FilmRoll } from '@/components/FilmRoll'

const SLIDERS = [
  ['intensity', 'Kekuatan', 0, 1],
  ['exposure', 'Exposure', -1, 1],
  ['contrast', 'Kontras', -0.5, 0.8],
  ['saturation', 'Saturasi', 0, 2],
  ['temp', 'Suhu warna', -1, 1],
  ['tint', 'Tint', -1, 1],
  ['fade', 'Fade', 0, 0.25],
  ['grain', 'Grain', 0, 1],
  ['vignette', 'Vignette', 0, 1],
  ['halation', 'Halation', 0, 1],
  ['leak', 'Light leak', 0, 1],
  ['leakX', 'Posisi datar', 0, 1],
  ['leakY', 'Posisi tegak', 0, 1],
  ['leakSize', 'Ukuran leak', 0.2, 1.2],
]

const COLORS = [['Merah', '#ff453a'], ['Jingga', '#ff9f0a'], ['Kuning', '#ffd60a'], ['Hijau', '#30d158'],
  ['Toska', '#40c8e0'], ['Biru', '#0a84ff'], ['Ungu', '#bf5af2'], ['Magenta', '#ff375f']]

const LEAK_COLORS = [['Jingga', [1, 0.38, 0.08]], ['Merah', [0.95, 0.12, 0.15]], ['Kuning', [1, 0.8, 0.15]],
  ['Magenta', [0.9, 0.15, 0.55]], ['Biru', [0.2, 0.4, 1]], ['Putih', [1, 0.95, 0.85]]]
const LEAK_SPOTS = [['Kiri', 0, 0.5], ['Kanan', 1, 0.5], ['Atas', 0.5, 0], ['Bawah', 0.5, 1],
  ['Pojok kiri atas', 0, 0], ['Pojok kanan atas', 1, 0], ['Pojok kiri bawah', 0, 1], ['Pojok kanan bawah', 1, 1]]

const loadOverrides = () => {
  try { return JSON.parse(localStorage.getItem('film-sim-presets')) ?? {} } catch { return {} }
}

const settingsFrom = (preset) => ({ ...preset, intensity: 1 })
// bingkai dan cap tanggal tetap saat ganti film
const keepStyle = (next, { frame, stamp, info, logo }) => ({ ...next, frame, stamp, info, logo })

const INFO_FIELDS = [['model', 'Nama pabrikan dan model', 'PENTAX WG-1000'], ['focal', 'Focal length', '5mm'],
  ['aperture', 'Aperture', 'f/3.5'], ['shutter', 'Shutter speed', '1/500s'], ['iso', 'ISO', 'ISO100']]

const storedLogo = () => {
  try { return localStorage.getItem('film-sim-logo') } catch { return null }
}

const ORIGINAL = settingsFrom(PRESETS[0])
const NO_EDIT = { settings: ORIGINAL, lut: null, geom: NO_GEOMETRY }

// crypto.randomUUID tidak ada di http selain localhost (misalnya tes di HP lewat IP)
let lastId = 0
const lutLabel = (lut) => lut.name.replace(/\.cube$/i, '')

const saveFile = (blob, name) => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

// gambar kecil untuk daftar foto
async function makeThumb(file) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image', resizeWidth: 160, resizeQuality: 'medium' })
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d').drawImage(image, 0, 0)
  image.close()
  return canvas.toDataURL('image/jpeg', 0.7)
}

export default function App() {
  const canvasRef = useRef(null)
  const beforeRef = useRef(null)
  const engine = useRef(null) // { canvas, renderer } WebGL untuk pratinjau
  const drag = useRef(null)
  const [photos, setPhotos] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [draft, setDraft] = useState(NO_EDIT) // dipakai saat belum ada foto
  const [bulk, setBulk] = useState(false)
  const [checked, setChecked] = useState(() => new Set())
  const [bitmap, setBitmap] = useState(null)
  const [split, setSplit] = useState(false)
  const [position, setPosition] = useState(50)
  const [tab, setTab] = useState('film')
  const [colorIndex, setColorIndex] = useState(0)
  const [colorMode, setColorMode] = useState('hsl')
  const [recipes, setRecipes] = useState([])
  const [source, setSource] = useState(null) // foto setelah crop
  const [date, setDate] = useState('')
  const [exif, setExif] = useState(NO_INFO)
  const [logoUrl, setLogoUrl] = useState(storedLogo)
  const [logos, setLogos] = useState({}) // id -> gambar yang sudah dimuat
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const [thumbs, setThumbs] = useState({})
  const [savedLuts, setSavedLuts] = useState([])
  const [reference, setReference] = useState(null) // { file, url }


  // muat LUT yang tersimpan saat aplikasi dibuka
  useEffect(() => {
    getLuts().then(setSavedLuts).catch(() => setError('Gagal membaca LUT tersimpan.'))
  }, [])

  const history = useHistory()
  const [options, setOptions] = useState(loadOptions)
  const [showOptions, setShowOptions] = useState(false)
  const [collage, setCollage] = useState() // undefined = tertutup, null = memproses
  const active = photos.find((p) => p.id === activeId)
  const photo = active?.file
  const { settings, lut, geom } = active ?? draft
  const comparing = split && !!photo && tab !== 'crop'
  // foto yang terkena perubahan
  const targets = photos.filter((p) => p.id === activeId || (bulk && checked.has(p.id)))
  // preset bawaan yang sudah disetel ulang pengguna menimpa nilai aslinya
  const [overrides, setOverrides] = useState(loadOverrides)
  const presets = useMemo(() => PRESETS.map((p) => (overrides[p.id] ? { ...p, ...overrides[p.id] } : p)), [overrides])
  const preset = presets.find((p) => p.id === settings.id)
  const changed = JSON.stringify(settings) !== JSON.stringify(keepStyle(settingsFrom(preset), settings))

  // thumbnail tiap film memakai foto yang sedang dibuka
  useEffect(() => {
    if (!bitmap) return
    const canvas = document.createElement('canvas')
    let renderer
    try {
      renderer = createRenderer(canvas)
      renderer.setImage(bitmap, 180)
      const result = {}
      for (const item of presets) {
        renderer.render({ ...settingsFrom(item), grain: 0 })
        result[item.id] = canvas.toDataURL('image/jpeg', 0.8)
      }
      for (const item of savedLuts) {
        renderer.setLut(item)
        renderer.render(ORIGINAL)
        result[`lut:${item.name}`] = canvas.toDataURL('image/jpeg', 0.8)
      }
      setThumbs(result)
    } catch (e) {
      setError(e.message)
    } finally {
      renderer?.dispose()
    }
  }, [bitmap, savedLuts, presets])

  useEffect(() => {
    getRecipes().then(setRecipes).catch(() => setError('Gagal membaca resep.'))
  }, [])

  // muat foto aktif
  useEffect(() => {
    if (!photo) return
    let cancelled = false
    createImageBitmap(photo, { imageOrientation: 'from-image' })
      .then((result) => !cancelled && setBitmap(result))
      .catch(() => !cancelled && setError(`Gagal membuka ${photo.name}`))
    return () => { cancelled = true }
  }, [photo])

  useEffect(() => {
    if (!photo) return
    let cancelled = false
    setExif(NO_INFO)
    Promise.all([photoDate(photo), readInfo(photo)]).then(([d, info]) => {
      if (cancelled) return
      setDate(d)
      setExif(info)
    })
    return () => { cancelled = true }
  }, [photo])

  // muat semua logo sekali; logo unggahan sendiri memakai id 'custom'
  useEffect(() => {
    let cancelled = false
    const list = logoUrl ? [...LOGOS, { id: 'custom', url: logoUrl }] : LOGOS
    Promise.all(list.map(({ id, url }) => loadImage(url).then((image) => [id, image]).catch(() => null)))
      .then((loaded) => !cancelled && setLogos(Object.fromEntries(loaded.filter(Boolean))))
    return () => { cancelled = true }
  }, [logoUrl])

  // crop dan putar hanya dihitung ulang kalau foto atau potongannya berubah
  useEffect(() => {
    setSource(bitmap ? applyGeometry(bitmap, geom, 1600) : null)
  }, [bitmap, geom])

  // gambar ulang pratinjau
  useEffect(() => {
    if (!source) return
    try {
      if (!engine.current) {
        const canvas = document.createElement('canvas')
        engine.current = { canvas, renderer: createRenderer(canvas) }
      }
      const { canvas, renderer } = engine.current
      renderer.setImage(source)
      renderer.setLut(lut)
      renderer.render(settings)
      const info = mergeInfo(exif, settings.info)
      compose(canvasRef.current, canvas, settings, date, info, pickLogo(logos, settings.logo, info.model))
    } catch (e) {
      setError(e.message)
    }
  }, [source, settings, lut, date, exif, logos])

  // lapisan "sebelum" untuk perbandingan
  useEffect(() => {
    if (!source || !comparing) return
    const info = mergeInfo(exif, settings.info)
    compose(beforeRef.current, source, { frame: settings.frame }, date, info, pickLogo(logos, settings.logo, info.model))
  }, [source, comparing, settings.frame, settings.info, settings.logo, exif, logos])

  // Ctrl/Cmd+Z untuk undo, tambah Shift untuk redo
  useEffect(() => {
    function onKey(e) {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || e.target.matches('input[type=text], input:not([type])')) return
      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function changeOptions(next) {
    setOptions(next)
    try { localStorage.setItem('film-sim-export', JSON.stringify(next)) } catch { /* abaikan */ }
  }

  // ubah foto aktif, atau semua foto yang dicentang saat edit massal
  const snapshot = () => ({
    draft,
    edits: new Map(photos.map(({ id, settings, lut, geom }) => [id, { settings, lut, geom }])),
  })

  function restore(state) {
    setDraft(state.draft)
    setPhotos((list) => list.map((p) => ({ ...p, ...state.edits.get(p.id) })))
  }

  const undo = () => history.step('past', snapshot(), restore)
  const redo = () => history.step('future', snapshot(), restore)

  function applyEdit(change) {
    history.record(snapshot())
    const ids = new Set(targets.map((p) => p.id))
    setDraft((d) => ({ ...d, ...change(d) }))
    setPhotos((list) => list.map((p) => (ids.has(p.id) ? { ...p, ...change(p) } : p)))
  }

  function addPhotos(fileList) {
    const items = [...fileList]
      .filter((f) => f.type.startsWith('image/'))
      .map((file) => ({ id: ++lastId, file, settings, lut, geom: NO_GEOMETRY }))
    if (!items.length) return
    setError('')
    setPhotos((list) => [...list, ...items])
    setChecked((set) => new Set([...set, ...items.map((p) => p.id)]))
    setActiveId(items[0].id)
    if (photos.length + items.length > 1) setBulk(true)
    loadThumbs(items)
  }

  // satu per satu supaya memori tidak penuh
  async function loadThumbs(items) {
    for (const item of items) {
      try {
        const thumb = await makeThumb(item.file)
        setPhotos((list) => list.map((p) => (p.id === item.id ? { ...p, thumb } : p)))
      } catch {
        setError(`Gagal membuka ${item.file.name}`)
      }
    }
  }

  function toggleChecked(id) {
    setChecked((set) => {
      const next = new Set(set)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  function copyToTargets() {
    applyEdit(() => ({ settings, lut, geom }))
  }

  function removeActive() {
    const i = photos.findIndex((p) => p.id === activeId)
    const rest = photos.filter((p) => p.id !== activeId)
    setPhotos(rest)
    setActiveId(rest[Math.min(i, rest.length - 1)]?.id ?? null)
    if (rest.length < 2) setBulk(false)
    if (!rest.length) {
      setBitmap(null)
      setThumbs({})
    }
  }

  async function loadCube(event) {
    const files = [...event.target.files]
    event.target.value = ''
    const failed = []

    for (const file of files) {
      try {
        const item = { ...parseCube(await file.text()), name: file.name }
        chooseLut(item)
        await saveLut(item)
        // nama yang sama ditimpa
        setSavedLuts((list) => [...list.filter((l) => l.name !== item.name), item])
      } catch (e) {
        failed.push(`${file.name}: ${e.message}`)
      }
    }
    setError(failed.join(' '))
    navigator.storage?.persist?.()
  }

  function chooseLut(item) {
    applyEdit((e) => ({ lut: item, settings: keepStyle(ORIGINAL, e.settings) }))
  }

  // bebaskan memori pratinjau saat referensi diganti atau ditutup
  useEffect(() => {
    if (reference) return () => URL.revokeObjectURL(reference.url)
  }, [reference])

  function pickReference(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setError('')
    setReference({ file, url: URL.createObjectURL(file) })
  }

  // ambil warna dari foto referensi, disesuaikan dengan foto yang sedang dibuka
  async function extractLut() {
    const { file } = reference
    setBusy('Membuat LUT...')
    try {
      const base = `Dari ${file.name.replace(/\.\w+$/, '')}`
      let name = base
      for (let n = 2; savedLuts.some((l) => l.name === name); n++) name = `${base} ${n}`

      const item = { ...(await imageToLut(file, photo)), name }
      chooseLut(item)
      await saveLut(item)
      setSavedLuts((list) => [...list, item])
    } catch {
      setError(`Gagal membuat LUT dari ${file.name}`)
    } finally {
      setReference(null)
      setBusy('')
    }
  }

  async function removeLut(name) {
    if (!window.confirm(`Hapus LUT "${name}"?`)) return
    try {
      await deleteLut(name)
      setSavedLuts((list) => list.filter((l) => l.name !== name))
      const clear = (e) => (e.lut?.name === name ? { ...e, lut: null } : e)
      setDraft(clear)
      setPhotos((list) => list.map(clear))
    } catch {
      setError('Gagal menghapus LUT.')
    }
  }

  function changeOverrides(next) {
    setOverrides(next)
    try { localStorage.setItem('film-sim-presets', JSON.stringify(next)) } catch { /* abaikan */ }
  }

  // simpan setelan sekarang sebagai versi baru dari preset yang sedang dipakai
  function savePreset() {
    changeOverrides({ ...overrides, [settings.id]: Object.fromEntries(TUNABLE.map((key) => [key, settings[key]])) })
  }

  function resetPreset() {
    const { [settings.id]: _, ...rest } = overrides
    changeOverrides(rest)
    const original = PRESETS.find((p) => p.id === settings.id)
    applyEdit((e) => ({ settings: keepStyle(settingsFrom(original), e.settings) }))
  }

  function choosePreset(preset) {
    applyEdit((e) => ({ lut: null, settings: keepStyle(settingsFrom(preset), e.settings) }))
  }

  const setSetting = (key, value) => applyEdit((e) => ({ settings: { ...e.settings, [key]: value } }))
  const setGeom = (change) => applyEdit((e) => ({ geom: { ...e.geom, ...change } }))
  const setHsl = (channel, value) => applyEdit((e) => ({
    settings: {
      ...e.settings,
      hsl: e.settings.hsl.map((c, i) => (i === colorIndex ? c.map((v, k) => (k === channel ? value : v)) : c)),
    },
  }))

  async function changeLogo(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    try {
      const url = await fileToLogo(file)
      setLogoUrl(url)
      setSetting('logo', 'custom')
      localStorage.setItem('film-sim-logo', url)
    } catch {
      setError('Logo gagal dibuka atau disimpan.')
    }
  }

  function removeLogo() {
    setLogoUrl(null)
    setSetting('logo', 'auto')
    try { localStorage.removeItem('film-sim-logo') } catch { /* abaikan */ }
  }

  async function storeRecipe() {
    const name = window.prompt('Nama resep:')?.trim()
    if (!name) return
    if (recipes.some((r) => r.name === name) && !window.confirm(`Timpa resep "${name}"?`)) return
    const recipe = { name, settings: { ...settings, info: NO_INFO }, lut }
    try {
      await saveRecipe(recipe)
      setRecipes((list) => [...list.filter((r) => r.name !== name), recipe])
    } catch {
      setError('Gagal menyimpan resep.')
    }
  }

  async function removeRecipe(name) {
    if (!window.confirm(`Hapus resep "${name}"?`)) return
    try {
      await deleteRecipe(name)
      setRecipes((list) => list.filter((r) => r.name !== name))
    } catch {
      setError('Gagal menghapus resep.')
    }
  }

  async function importRecipe(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    try {
      if (file.size > 12_000_000) throw new Error('File terlalu besar.')
      const recipe = parseRecipe(await file.text(), ORIGINAL)
      const base = recipe.name
      for (let n = 2; recipes.some((r) => r.name === recipe.name); n++) recipe.name = `${base} ${n}`
      await saveRecipe(recipe)
      setRecipes((list) => [...list, recipe])
      setError('')
    } catch (e) {
      setError(e instanceof SyntaxError ? 'Ini bukan file resep Film Sim.' : e.message)
    }
  }

  // geser foto langsung di pratinjau saat tab Potong
  const panHandlers = tab === 'crop' && photo ? {
    onPointerDown: (e) => {
      drag.current = { px: e.clientX, py: e.clientY, x: geom.x, y: geom.y }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e) => {
      const d = drag.current
      if (!d) return
      const clamp = (v) => Math.min(1, Math.max(-1, v))
      setGeom({
        x: clamp(d.x - ((e.clientX - d.px) / e.currentTarget.clientWidth) * 3),
        y: clamp(d.y - ((e.clientY - d.py) / e.currentTarget.clientHeight) * 3),
      })
    },
    onPointerUp: () => (drag.current = null),
    onPointerCancel: () => (drag.current = null),
  } : {}

  // satu foto diolah penuh: potong, warna, lalu (opsional) bingkai
  async function renderPhoto(renderer, canvas, item, { framed = true, maxSide } = {}) {
    const image = await createImageBitmap(item.file, { imageOrientation: 'from-image' })
    renderer.setImage(applyGeometry(image, item.geom, maxSide))
    renderer.setLut(item.lut)
    renderer.render(item.settings)
    image.close()

    const output = document.createElement('canvas')
    const info = mergeInfo(await readInfo(item.file), item.settings.info)
    const style = framed ? item.settings : { frame: 'none', stamp: item.settings.stamp }
    compose(output, canvas, style, await photoDate(item.file), info, pickLogo(logos, item.settings.logo, info.model))
    return output
  }

  // lebih dari satu foto dijadikan ZIP
  async function exportPhotos(items) {
    const canvas = document.createElement('canvas')
    const files = {}
    const failed = []
    let renderer
    try {
      renderer = createRenderer(canvas)
      for (const [i, item] of items.entries()) {
        setBusy(`${i + 1}/${items.length}`)
        try {
          const output = await renderPhoto(renderer, canvas, item)
          const { blob, extension } = await encode(output, options, item.file)
          const base = `${item.file.name.replace(/\.\w+$/, '')}-${item.lut ? lutLabel(item.lut) : item.settings.id}`
          let name = `${base}.${extension}`
          for (let n = 2; files[name]; n++) name = `${base}-${n}.${extension}`
          files[name] = new Uint8Array(await blob.arrayBuffer())
        } catch {
          failed.push(item.file.name)
        }
      }

      const names = Object.keys(files)
      if (names.length === 1 && items.length === 1) {
        saveFile(new Blob([files[names[0]]]), names[0])
      } else if (names.length) {
        setBusy('ZIP...')
        // level 0: gambar sudah terkompres
        const data = await new Promise((resolve, reject) =>
          zip(files, { level: 0 }, (err, out) => (err ? reject(err) : resolve(out))))
        saveFile(new Blob([data], { type: 'application/zip' }), 'film-sim.zip')
      }
      setError(failed.length ? `Gagal memproses: ${failed.join(', ')}` : '')
    } catch (e) {
      setError(e.message)
    } finally {
      renderer?.dispose()
      setBusy('')
    }
  }

  async function openCollage() {
    const items = photos.filter((p) => targets.includes(p)).slice(0, 4)
    setCollage(null)
    const canvas = document.createElement('canvas')
    let renderer
    try {
      renderer = createRenderer(canvas)
      const rendered = []
      for (const item of items) {
        rendered.push(await renderPhoto(renderer, canvas, item, { framed: false, maxSide: 1600 }))
      }
      setCollage(rendered)
    } catch {
      setCollage(undefined)
      setError('Gagal membuat kolase.')
    } finally {
      renderer?.dispose()
    }
  }

  async function downloadCollage(template, collageOptions) {
    setBusy('Membuat...')
    try {
      const output = drawCollage(collage, template, collageOptions)
      const { blob, extension } = await encode(output, options)
      saveFile(blob, `film-sim-${template}.${extension}`)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  const picker = (e) => { addPhotos(e.target.files); e.target.value = '' }
  return (
    <div
      className="flex h-dvh flex-col overflow-hidden"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); addPhotos(e.dataTransfer.files) }}
    >
      {/* toolbar */}
      <header className="flex shrink-0 items-center gap-2 border-b border-border bg-card/80 px-4 py-2 backdrop-blur-xl">
        <h1 className="mr-auto text-[17px] font-semibold max-sm:sr-only">Film Sim</h1>
        <Button variant="ghost" size="icon" className="max-sm:-ml-2" disabled={!history.canUndo} onClick={undo}
          aria-label="Undo" title="Undo (Ctrl+Z)">
          <Undo2 />
        </Button>
        <Button variant="ghost" size="icon" className="max-sm:mr-auto" disabled={!history.canRedo} onClick={redo}
          aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
          <Redo2 />
        </Button>
        <Button variant="ghost" size="icon" onClick={() => setShowOptions(true)} aria-label="Opsi ekspor" title="Opsi ekspor">
          <Settings2 />
        </Button>
        <Button variant="ghost" size="icon" asChild>
          <label aria-label="Tambah foto" title="Tambah foto">
            <ImagePlus />
            <input type="file" accept="image/*" multiple className="sr-only" onChange={picker} />
          </label>
        </Button>
        <Button disabled={!photo || !!busy} onClick={() => exportPhotos(targets)}>
          <Download />
          {busy || (targets.length > 1 ? `Unduh ${targets.length}` : 'Unduh')}
        </Button>
      </header>

      {error && <p role="alert" className="px-4 py-2 text-sm text-destructive">{error}</p>}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2 lg:gap-3 lg:p-4">
          <div className="relative min-h-0 flex-1">
            {!photo && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
                <ImagePlus className="size-12 text-muted-foreground" />
                <h2 className="text-[22px] font-bold">Belum ada foto</h2>
                <p className="text-[15px] text-muted-foreground">Pilih atau tarik foto ke sini.</p>
                <Button asChild>
                  <label>
                    Pilih Foto
                    <input type="file" accept="image/*" multiple className="sr-only" onChange={picker} />
                  </label>
                </Button>
              </div>
            )}
            <div {...panHandlers} style={photo ? undefined : { display: 'none' }}
              className={cn('absolute inset-0', tab === 'crop' && 'cursor-move touch-none')}>
              <canvas ref={canvasRef} className="absolute inset-0 size-full object-contain" />
              {comparing && (
                <>
                  <canvas ref={beforeRef} className="absolute inset-0 size-full object-contain"
                    style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }} />
                  <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${position}%` }}>
                    <span className="absolute top-1/2 left-1/2 flex size-9 -translate-1/2 items-center justify-center rounded-full bg-white text-black shadow">
                      <SquareSplitHorizontal className="size-5" />
                    </span>
                  </div>
                  <input type="range" min="0" max="100" value={position} aria-label="Geser sebelum dan sesudah"
                    onChange={(e) => setPosition(Number(e.target.value))}
                    className="absolute inset-0 size-full cursor-ew-resize touch-none opacity-0" />
                </>
              )}
            </div>
            {photo && (
              <Button variant="secondary" size="icon" onClick={removeActive}
                aria-label="Hapus foto ini" title="Hapus foto ini"
                className="absolute top-2 right-2 bg-card/80 backdrop-blur-xl">
                <Trash2 />
              </Button>
            )}
            {photo && tab !== 'crop' && (
              <Button variant={split ? 'default' : 'secondary'} size="icon" onClick={() => setSplit(!split)}
                aria-pressed={split} aria-label="Bandingkan sebelum dan sesudah" title="Bandingkan sebelum dan sesudah"
                className="absolute right-2 bottom-2">
                <SquareSplitHorizontal />
              </Button>
            )}
          </div>

          {photos.length > 1 && (
            <div className="flex shrink-0 flex-col gap-1 lg:gap-2">
              <div className="flex items-center gap-1 overflow-x-auto lg:gap-2 [&>*]:shrink-0 max-lg:[&>*]:px-3">
                <Button variant={bulk ? 'default' : 'secondary'} aria-pressed={bulk} onClick={() => setBulk(!bulk)}>
                  <Layers />
                  Edit Massal
                </Button>
                <Button variant="ghost" disabled={targets.length < 2} onClick={openCollage}>
                  <LayoutGrid />
                  Kolase
                </Button>
                {bulk && (
                  <>
                    <Button variant="ghost" onClick={() => setChecked(new Set(photos.map((p) => p.id)))}>
                      Pilih Semua
                    </Button>
                    <Button variant="ghost" onClick={() => setChecked(new Set())}>
                      Kosongkan
                    </Button>
                    <Button variant="ghost" disabled={targets.length < 2} onClick={copyToTargets}
                      title="Salin editan foto yang sedang dibuka ke foto yang dicentang">
                      <Copy />
                      Samakan
                    </Button>
                  </>
                )}
              </div>

              <nav aria-label="Daftar foto" className="relative flex gap-2 overflow-x-auto p-1">
                {photos.map((item) => {
                  const isActive = item.id === activeId
                  const isChecked = isActive || checked.has(item.id)
                  const filmName = item.lut ? lutLabel(item.lut) : presets.find((p) => p.id === item.settings.id).name
                  return (
                    <div key={item.id} className="relative w-16 shrink-0 lg:w-20">
                      <button onClick={() => setActiveId(item.id)} aria-current={isActive} title={item.file.name}
                        className="block w-full cursor-pointer">
                        <span className={cn('block aspect-square overflow-hidden rounded-lg bg-muted', isActive && 'ring-3 ring-primary')}>
                          {item.thumb && <img src={item.thumb} alt={item.file.name} className="size-full object-cover" />}
                        </span>
                        <span title={filmName} className="mt-1 hidden lg:line-clamp-2 break-words text-[11px] leading-tight text-muted-foreground">{filmName}</span>
                      </button>
                      {bulk && (
                        <button role="checkbox" aria-checked={isChecked} disabled={isActive}
                          aria-label={`Pilih ${item.file.name}`} onClick={() => toggleChecked(item.id)}
                          className={cn('absolute top-1 right-1 flex size-7 cursor-pointer items-center justify-center rounded-full border-2 border-white text-white',
                            isChecked ? 'bg-primary' : 'bg-black/40')}>
                          {isChecked && <Check className="size-4" />}
                        </button>
                      )}
                    </div>
                  )
                })}
              </nav>
            </div>
          )}
        </main>

        {/* inspector: samping di layar lebar, bawah di ponsel */}
        <aside className={cn('relative min-h-64 shrink-0 overflow-y-auto overscroll-contain border-t border-border bg-card px-4 pb-4 lg:h-auto lg:min-h-0 lg:w-[340px] lg:border-l lg:border-t-0',
          tab === 'color' || tab === 'crop' || (tab === 'style' && settings.frame === 'info') ? 'h-[48dvh]' : 'h-[36dvh]')}>
          <Tabs value={tab} onValueChange={setTab}>
            <div className="sticky top-0 z-10 bg-card py-2 lg:py-4">
              <TabsList>
                <TabsTrigger value="film">Film Sim</TabsTrigger>
                <TabsTrigger value="adjust">Atur</TabsTrigger>
                <TabsTrigger value="color">Warna</TabsTrigger>
                <TabsTrigger value="crop">Potong</TabsTrigger>
                <TabsTrigger value="style">Gaya</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="film" className="pt-1">
              {GROUPS.map(([groupId, groupName]) => (
                <div key={groupId}>
                  <h2 className="mt-3 mb-1 text-[13px] font-semibold text-muted-foreground first:mt-0">{groupName}</h2>
              <div className="flex gap-3 overflow-x-auto p-1 lg:grid lg:grid-cols-3 lg:overflow-visible lg:p-0 [&>*]:w-20 [&>*]:shrink-0 lg:[&>*]:w-auto">
                {presets.filter((p) => p.group === groupId).map((item) => {
                  const selected = !lut && settings.id === item.id
                  return (
                    <button key={item.id} aria-pressed={selected} onClick={() => choosePreset(item)}
                      className="group flex cursor-pointer flex-col items-center gap-1 outline-none">
                      <span className={cn('block aspect-square w-full overflow-hidden rounded-xl bg-muted ring-offset-2 ring-offset-card group-focus-visible:ring-3 group-focus-visible:ring-primary/60',
                        selected && 'ring-3 ring-primary')}>
                        {thumbs[item.id]
                          ? <img src={thumbs[item.id]} alt="" className="size-full object-cover" />
                          : <FilmRoll id={item.id} />}
                      </span>
                      <span className={cn('text-center text-[11px] leading-tight', selected ? 'font-semibold text-primary' : 'text-muted-foreground')}>
                        {item.name}
                      </span>
                    </button>
                  )
                })}
                  </div>
                </div>
              ))}
              {recipes.length > 0 && (
                <>
                  <h2 className="mt-5 mb-2 text-[13px] font-semibold text-muted-foreground">Resep Saya</h2>
                  <div className="flex flex-wrap gap-2">
                    {recipes.map((recipe) => (
                      <div key={recipe.name} className="flex max-w-full items-center rounded-full bg-muted">
                        <button onClick={() => applyEdit((e) => ({ settings: { ...ORIGINAL, ...recipe.settings, info: e.settings.info, logo: e.settings.logo }, lut: recipe.lut }))}
                          className="h-11 min-w-0 cursor-pointer truncate pr-2 pl-4 text-[15px] font-semibold text-primary">
                          {recipe.name}
                        </button>
                        <button aria-label={`Bagikan resep ${recipe.name}`}
                          onClick={() => saveFile(recipeToBlob(recipe), `resep-${recipe.name.replace(/[^\p{L}\p{N} _-]/gu, '')}.json`)}
                          className="flex size-11 shrink-0 cursor-pointer items-center justify-center text-primary">
                          <Share className="size-4" />
                        </button>
                        <button onClick={() => removeRecipe(recipe.name)} aria-label={`Hapus resep ${recipe.name}`}
                          className="flex size-11 shrink-0 cursor-pointer items-center justify-center text-muted-foreground">
                          <X className="size-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <Button variant="secondary" className="mt-4 w-full" onClick={storeRecipe}>
                <BookmarkPlus />
                Simpan sebagai Resep
              </Button>
              <Button variant="ghost" className="mt-2 w-full" asChild>
                <label>
                  <FileUp />
                  Impor Resep
                  <input type="file" accept=".json,application/json" className="sr-only" onChange={importRecipe} />
                </label>
              </Button>
              {savedLuts.length > 0 && (
                <>
                  <h2 className="mt-5 mb-2 text-[13px] font-semibold text-muted-foreground">LUT Saya</h2>
                  <div className="flex gap-3 overflow-x-auto p-1 lg:grid lg:grid-cols-3 lg:overflow-visible lg:p-0 [&>*]:w-20 [&>*]:shrink-0 lg:[&>*]:w-auto">
                    {savedLuts.map((item) => {
                      const selected = lut?.name === item.name
                      const thumb = thumbs[`lut:${item.name}`]
                      return (
                        <div key={item.name} className="relative min-w-0">
                          <button aria-pressed={selected} onClick={() => chooseLut(item)} title={item.name}
                            className="group flex w-full cursor-pointer flex-col items-center gap-1 outline-none">
                            <span className={cn('block aspect-square w-full overflow-hidden rounded-xl bg-muted ring-offset-2 ring-offset-card group-focus-visible:ring-3 group-focus-visible:ring-primary/60',
                              selected && 'ring-3 ring-primary')}>
                              {thumb ? <img src={thumb} alt="" className="size-full object-cover" /> : <FilmRoll id="lut" />}
                            </span>
                            <span className={cn('line-clamp-2 w-full break-words text-center text-[11px] leading-tight', selected ? 'font-semibold text-primary' : 'text-muted-foreground')}>
                              {lutLabel(item)}
                            </span>
                          </button>
                          <button onClick={() => removeLut(item.name)} aria-label={`Hapus ${item.name}`}
                            className="absolute top-1 right-1 flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white">
                            <X className="size-4" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
              <Button className="mt-4 w-full" asChild>
                <label>
                  <WandSparkles />
                  Buat LUT dari Foto
                  <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={pickReference} />
                </label>
              </Button>
              {lut && (
                <Button variant="ghost" className="mt-2 w-full"
                  onClick={() => saveFile(new Blob([toCube(lut)], { type: 'text/plain' }), `${lutLabel(lut)}.cube`)}>
                  <Download />
                  Unduh File .cube
                </Button>
              )}
              <Button variant="secondary" className="mt-2 w-full" asChild>
                <label>
                  <FileUp />
                  Impor LUT (.cube)
                  <input type="file" accept=".cube" multiple className="sr-only" onChange={loadCube} />
                </label>
              </Button>
            </TabsContent>

            <TabsContent value="adjust">
              <Params items={SLIDERS.map(([key, label, min, max]) => ({
                key, label, min, max, value: settings[key], base: key === 'intensity' ? 1 : preset[key],
                onChange: (v) => setSetting(key, v),
              }))} />
              {settings.leak > 0 && (
                <div className="mt-2 flex flex-col gap-1">
                  <div className="flex gap-1 overflow-x-auto [&>*]:shrink-0">
                    {LEAK_COLORS.map(([name, color]) => (
                      <button key={name} aria-label={`Warna ${name}`} title={name}
                        aria-pressed={JSON.stringify(settings.leakColor) === JSON.stringify(color)}
                        onClick={() => setSetting('leakColor', color)}
                        className="flex size-11 cursor-pointer items-center justify-center rounded-full">
                        <span className={cn('size-7 rounded-full', JSON.stringify(settings.leakColor) === JSON.stringify(color) && 'ring-3 ring-foreground ring-offset-2 ring-offset-card')}
                          style={{ background: `rgb(${color.map((v) => Math.round(v * 255))})` }} />
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1 [&>*]:shrink-0">
                    {LEAK_SPOTS.map(([name, x, y]) => (
                      <Button key={name} variant="secondary" className="px-3"
                        onClick={() => applyEdit((e) => ({ settings: { ...e.settings, leakX: x, leakY: y } }))}>
                        {name}
                      </Button>
                    ))}
                    <Button variant="secondary" className="px-3"
                      onClick={() => applyEdit((e) => ({ settings: { ...e.settings, leakX: Math.random(), leakY: Math.random() } }))}>
                      Acak
                    </Button>
                  </div>
                </div>
              )}
              <Button variant="ghost" className="w-full" disabled={!changed}
                onClick={() => applyEdit((e) => ({ settings: keepStyle(settingsFrom(preset), e.settings) }))}>
                <RotateCcw />
                Atur Ulang
              </Button>
              {!lut && settings.id !== 'original' && (changed || overrides[settings.id]) && (
                <div className="grid gap-1">
                  {changed && (
                    <Button variant="secondary" onClick={savePreset}>
                      <BookmarkPlus />
                      Simpan ke Preset {preset.name}
                    </Button>
                  )}
                  {overrides[settings.id] && (
                    <Button variant="ghost" onClick={resetPreset}>Kembalikan Preset Asli</Button>
                  )}
                </div>
              )}
            </TabsContent>

            <TabsContent value="color">
              <Tabs value={colorMode} onValueChange={setColorMode}>
                <TabsList>
                  <TabsTrigger value="hsl">HSL</TabsTrigger>
                  <TabsTrigger value="curve">Tone Curve</TabsTrigger>
                </TabsList>
                <TabsContent value="hsl">
                  <div className="flex gap-1 overflow-x-auto py-1 lg:justify-between">
                    {COLORS.map(([name, color], i) => (
                      <button key={name} aria-label={name} title={name} aria-pressed={i === colorIndex}
                        onClick={() => setColorIndex(i)}
                        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full lg:size-9">
                        <span className={cn('size-7 rounded-full', i === colorIndex && 'ring-3 ring-foreground ring-offset-2 ring-offset-card')}
                          style={{ background: color }} />
                      </button>
                    ))}
                  </div>
                  <Params items={['Hue', 'Saturasi', 'Terang'].map((label, k) => ({
                    key: label, label, min: -1, max: 1, base: 0,
                    value: settings.hsl[colorIndex][k], onChange: (v) => setHsl(k, v),
                  }))} />
                </TabsContent>
                <TabsContent value="curve">
                  <CurveEditor value={settings.curve} onChange={(v) => setSetting('curve', v)} />
                  <Button variant="ghost" className="w-full" onClick={() => setSetting('curve', ORIGINAL.curve)}>
                    <RotateCcw />
                    Luruskan Kurva
                  </Button>
                </TabsContent>
              </Tabs>
            </TabsContent>

            <TabsContent value="crop">
              <div className="flex gap-2 overflow-x-auto py-1 lg:flex-wrap">
                <Button variant="secondary" className="shrink-0 px-4" onClick={() => setGeom({ turns: (geom.turns + 1) % 4 })}>
                  <RotateCw />
                  Putar
                </Button>
                {Object.keys(RATIOS).map((ratio) => (
                  <Button key={ratio} variant={geom.ratio === ratio ? 'default' : 'secondary'}
                    aria-pressed={geom.ratio === ratio} className="shrink-0 px-4" onClick={() => setGeom({ ratio })}>
                    {ratio === 'original' ? 'Asli' : ratio}
                  </Button>
                ))}
              </div>
              <Params items={[
                { key: 'angle', label: 'Luruskan', min: -15, max: 15, step: 0.5, digits: 1 },
                { key: 'zoom', label: 'Zoom', min: 1, max: 3 },
                { key: 'x', label: 'Geser datar', min: -1, max: 1 },
                { key: 'y', label: 'Geser tegak', min: -1, max: 1 },
              ].map((item) => ({ ...item, value: geom[item.key], base: NO_GEOMETRY[item.key], onChange: (v) => setGeom({ [item.key]: v }) }))} />
              <Button variant="ghost" className="w-full" onClick={() => applyEdit(() => ({ geom: NO_GEOMETRY }))}>
                <RotateCcw />
                Reset Potongan
              </Button>
            </TabsContent>

            <TabsContent value="style">
              <h2 className="mb-2 text-[13px] font-semibold text-muted-foreground">Bingkai</h2>
              <div className="grid grid-cols-3 gap-2">
                {FRAMES.map(([id, label]) => (
                  <Button key={id} variant={settings.frame === id ? 'default' : 'secondary'} className="px-2"
                    aria-pressed={settings.frame === id} onClick={() => setSetting('frame', id)}>
                    {label}
                  </Button>
                ))}
              </div>
              {settings.frame === 'info' && (
                <div className="mt-4 flex flex-col gap-2">
                  <h2 className="text-[13px] font-semibold text-muted-foreground">Logo</h2>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'auto', name: 'Otomatis' }, { id: 'none', name: 'Tanpa' },
                      ...(logoUrl ? [{ id: 'custom', name: 'Logo saya', url: logoUrl }] : []),
                      ...LOGOS,
                    ].map((item) => (
                      <button key={item.id} title={item.name} aria-label={item.name}
                        aria-pressed={settings.logo === item.id} onClick={() => setSetting('logo', item.id)}
                        className={cn('flex h-11 cursor-pointer items-center justify-center rounded-xl px-2 text-[13px] font-semibold',
                          item.url ? 'bg-white' : 'bg-muted', settings.logo === item.id && 'ring-3 ring-primary')}>
                        {item.url ? <img src={item.url} alt="" className="max-h-7 max-w-full object-contain" /> : item.name}
                      </button>
                    ))}
                  </div>
                  {settings.logo === 'auto' && (
                    <p className="text-[13px] text-muted-foreground">
                      {LOGOS.find((l) => l.id === detectLogo(mergeInfo(exif, settings.info).model))?.name
                        ?? 'Belum ada logo yang cocok dengan nama kamera'}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" className="flex-1" asChild>
                      <label>
                        {logoUrl ? 'Ganti Logo Saya' : 'Unggah Logo Lain'}
                        <input type="file" accept="image/*" className="sr-only" onChange={changeLogo} />
                      </label>
                    </Button>
                    {logoUrl && (
                      <Button variant="ghost" size="icon" onClick={removeLogo} aria-label="Hapus logo saya">
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                  <p className="text-[13px] text-muted-foreground">
                    Data terisi otomatis dari EXIF. Isi kolom di bawah untuk menggantinya.
                  </p>
                  {INFO_FIELDS.map(([key, label, example]) => (
                    <label key={key} className="text-[13px] text-muted-foreground">
                      {label}
                      <Input className="mt-1 text-foreground" value={settings.info[key]}
                        placeholder={exif[key] || `contoh: ${example}`}
                        onChange={(e) => setSetting('info', { ...settings.info, [key]: e.target.value })} />
                    </label>
                  ))}
                </div>
              )}
              <label className="mt-4 flex min-h-11 cursor-pointer items-center justify-between text-[15px]">
                <span>Cap tanggal {date && <span className="text-muted-foreground">({date})</span>}</span>
                <input type="checkbox" role="switch" checked={settings.stamp} className="size-6 accent-primary"
                  onChange={(e) => setSetting('stamp', e.target.checked)} />
              </label>
              <p className="text-[13px] text-muted-foreground">Halation dan light leak ada di tab Atur.</p>
            </TabsContent>
          </Tabs>
        </aside>
      </div>

      <ExportDialog open={showOptions} onOpenChange={setShowOptions} options={options} onChange={changeOptions} />
      <CollageDialog photos={collage} busy={busy} onClose={() => setCollage(undefined)} onDownload={downloadCollage} />

      <Dialog open={!!reference} onOpenChange={(open) => !open && !busy && setReference(null)}>
        {reference && (
          <DialogContent>
            <DialogTitle className="text-[17px] font-semibold">Foto Referensi</DialogTitle>
            <DialogDescription className="text-[13px] text-muted-foreground">
              {photo ? 'Warnanya akan disesuaikan dengan foto yang sedang kamu buka.'
                : 'Buka fotomu dulu kalau ingin hasil yang lebih pas.'}
            </DialogDescription>
            <img src={reference.url} alt="Foto referensi" className="min-h-0 w-full rounded-xl object-contain" />
            <Button className="shrink-0" disabled={!!busy} onClick={extractLut}>
              <WandSparkles />
              {busy || 'Ekstrak LUT'}
            </Button>
            <div className="grid shrink-0 grid-cols-2 gap-2">
              <Button variant="ghost" disabled={!!busy} onClick={() => setReference(null)}>Batal</Button>
              <Button variant="secondary" asChild>
                <label>
                  Ganti Foto
                  <input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={pickReference} />
                </label>
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
