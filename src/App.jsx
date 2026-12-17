import { useEffect, useRef, useState } from 'react'
import { PRESETS } from './presets.js'
import { parseCube, toCube } from './cube.js'
import { imageToLut } from './imageToLut.js'
import { createRenderer } from './renderer.js'
import { Check, Copy, Download, Eye, FileUp, ImagePlus, Layers, RotateCcw, Trash2, WandSparkles, X } from 'lucide-react'
import { zip } from 'fflate'
import { deleteLut, getLuts, saveLut } from '@/lib/lutStore'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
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
]

const settingsFrom = (preset) => ({ ...preset, intensity: 1 })

const ORIGINAL = settingsFrom(PRESETS[0])
const NO_EDIT = { settings: ORIGINAL, lut: null }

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
  const rendererRef = useRef(null)
  const [photos, setPhotos] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [draft, setDraft] = useState(NO_EDIT) // dipakai saat belum ada foto
  const [bulk, setBulk] = useState(false)
  const [checked, setChecked] = useState(() => new Set())
  const [bitmap, setBitmap] = useState(null)
  const [compare, setCompare] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const [thumbs, setThumbs] = useState({})
  const [savedLuts, setSavedLuts] = useState([])
  const [reference, setReference] = useState(null) // { file, url }
  const [param, setParam] = useState('intensity') // slider yang tampil di ponsel

  // muat LUT yang tersimpan saat aplikasi dibuka
  useEffect(() => {
    getLuts().then(setSavedLuts).catch(() => setError('Gagal membaca LUT tersimpan.'))
  }, [])

  const active = photos.find((p) => p.id === activeId)
  const photo = active?.file
  const { settings, lut } = active ?? draft
  // foto yang terkena perubahan
  const targets = photos.filter((p) => p.id === activeId || (bulk && checked.has(p.id)))
  const preset = PRESETS.find((p) => p.id === settings.id)
  const changed = SLIDERS.some(([key]) => settings[key] !== (key === 'intensity' ? 1 : preset[key]))

  // thumbnail tiap film memakai foto yang sedang dibuka
  useEffect(() => {
    if (!bitmap) return
    const canvas = document.createElement('canvas')
    let renderer
    try {
      renderer = createRenderer(canvas)
      renderer.setImage(bitmap, 180)
      const result = {}
      for (const item of PRESETS) {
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
  }, [bitmap, savedLuts])

  // muat foto aktif
  useEffect(() => {
    if (!photo) return
    let cancelled = false
    createImageBitmap(photo, { imageOrientation: 'from-image' })
      .then((result) => !cancelled && setBitmap(result))
      .catch(() => !cancelled && setError(`Gagal membuka ${photo.name}`))
    return () => { cancelled = true }
  }, [photo])

  // gambar ulang preview
  useEffect(() => {
    if (!bitmap) return
    try {
      rendererRef.current ??= createRenderer(canvasRef.current)
      const renderer = rendererRef.current
      renderer.setImage(bitmap, 1600)
    } catch (e) {
      setError(e.message)
    }
  }, [bitmap])

  useEffect(() => {
    const renderer = rendererRef.current
    if (!renderer || !bitmap) return
    renderer.setLut(compare ? null : lut)
    renderer.render(compare ? ORIGINAL : settings)
  }, [bitmap, settings, lut, compare])

  // ubah foto aktif, atau semua foto yang dicentang saat edit massal
  function applyEdit(change) {
    const ids = new Set(targets.map((p) => p.id))
    setDraft((d) => ({ ...d, ...change(d) }))
    setPhotos((list) => list.map((p) => (ids.has(p.id) ? { ...p, ...change(p) } : p)))
  }

  function addPhotos(fileList) {
    const items = [...fileList]
      .filter((f) => f.type.startsWith('image/'))
      .map((file) => ({ id: ++lastId, file, settings, lut }))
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
    applyEdit(() => ({ settings, lut }))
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
    applyEdit(() => ({ lut: item, settings: ORIGINAL }))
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

  function choosePreset(preset) {
    applyEdit(() => ({ lut: null, settings: settingsFrom(preset) }))
  }

  // tiap foto memakai editannya sendiri; lebih dari satu dijadikan ZIP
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
          const image = await createImageBitmap(item.file, { imageOrientation: 'from-image' })
          renderer.setImage(image)
          renderer.setLut(item.lut)
          renderer.render(item.settings)
          image.close()

          const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.95))
          const base = `${item.file.name.replace(/\.\w+$/, '')}-${item.lut ? lutLabel(item.lut) : item.settings.id}`
          let name = `${base}.jpg`
          for (let n = 2; files[name]; n++) name = `${base}-${n}.jpg`
          files[name] = new Uint8Array(await blob.arrayBuffer())
        } catch {
          failed.push(item.file.name)
        }
      }

      const names = Object.keys(files)
      if (names.length === 1 && items.length === 1) {
        saveFile(new Blob([files[names[0]]], { type: 'image/jpeg' }), names[0])
      } else if (names.length) {
        setBusy('ZIP...')
        // level 0: JPG sudah terkompres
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

  const picker = (e) => { addPhotos(e.target.files); e.target.value = '' }
  const holdCompare = {
    onPointerDown: () => setCompare(true),
    onPointerUp: () => setCompare(false),
    onPointerLeave: () => setCompare(false),
    onPointerCancel: () => setCompare(false),
    onKeyDown: (e) => (e.key === ' ' || e.key === 'Enter') && setCompare(true),
    onKeyUp: () => setCompare(false),
    onBlur: () => setCompare(false),
    onContextMenu: (e) => e.preventDefault(),
  }

  return (
    <div
      className="flex h-dvh flex-col overflow-hidden"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); addPhotos(e.dataTransfer.files) }}
    >
      {/* toolbar */}
      <header className="flex shrink-0 items-center gap-2 border-b border-border bg-card/80 px-4 py-2 backdrop-blur-xl">
        <h1 className="mr-auto text-[17px] font-semibold">Film Sim</h1>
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
            <div className="absolute inset-0 flex items-center justify-center" hidden={!photo} style={photo ? undefined : { display: 'none' }}>
              <canvas ref={canvasRef} className="max-h-full max-w-full rounded-lg object-contain" />
            </div>
            {photo && (
              <Button variant="secondary" size="icon" onClick={removeActive}
                aria-label="Hapus foto ini" title="Hapus foto ini"
                className="absolute top-2 right-2 bg-card/80 backdrop-blur-xl">
                <Trash2 />
              </Button>
            )}
            {photo && (
              <Button variant="secondary" size="icon" {...holdCompare}
                aria-label="Tahan untuk melihat foto asli" title="Tahan untuk melihat asli"
                className="absolute bottom-2 right-2 touch-none bg-card/80 backdrop-blur-xl">
                <Eye />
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
                  const filmName = item.lut ? lutLabel(item.lut) : PRESETS.find((p) => p.id === item.settings.id).name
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
        <aside className="relative h-[36dvh] min-h-64 shrink-0 overflow-y-auto overscroll-contain border-t border-border bg-card px-4 pb-4 lg:h-auto lg:min-h-0 lg:w-[340px] lg:border-l lg:border-t-0">
          <Tabs defaultValue="film">
            <div className="sticky top-0 z-10 bg-card py-2 lg:py-4">
              <TabsList>
                <TabsTrigger value="film">Film</TabsTrigger>
                <TabsTrigger value="adjust">Atur</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="film">
              <div className="flex gap-3 overflow-x-auto p-1 lg:grid lg:grid-cols-3 lg:overflow-visible lg:p-0 [&>*]:w-20 [&>*]:shrink-0 lg:[&>*]:w-auto">
                {PRESETS.map((item) => {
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
              {/* ponsel: pilih satu pengaturan, jadi tidak perlu scroll */}
              <div className="flex gap-2 overflow-x-auto py-1 lg:hidden">
                {SLIDERS.map(([key, label]) => (
                  <Button key={key} variant={param === key ? 'default' : 'secondary'} aria-pressed={param === key}
                    className="shrink-0 px-4" onClick={() => setParam(key)}>
                    {label}
                    {settings[key] !== (key === 'intensity' ? 1 : preset[key]) && (
                      <span className="size-1.5 rounded-full bg-current" />
                    )}
                  </Button>
                ))}
              </div>
              {SLIDERS.map(([key, label, min, max]) => (
                <div key={key} className={cn('max-lg:mt-2', param !== key && 'max-lg:hidden')}>
                  <div className="flex justify-between text-[15px]">
                    <span>{label}</span>
                    <span className="tabular-nums text-muted-foreground">{settings[key].toFixed(2)}</span>
                  </div>
                  <Slider aria-label={label} min={min} max={max} step={0.01} value={[settings[key]]}
                    onValueChange={([value]) => applyEdit((e) => ({ settings: { ...e.settings, [key]: value } }))} />
                </div>
              ))}
              <Button variant="ghost" className="w-full" disabled={!changed}
                onClick={() => applyEdit(() => ({ settings: settingsFrom(preset) }))}>
                <RotateCcw />
                Atur Ulang
              </Button>
            </TabsContent>
          </Tabs>
        </aside>
      </div>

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
