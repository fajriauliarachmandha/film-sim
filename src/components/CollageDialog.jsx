import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { drawCollage, formatDate, TEMPLATES, THEMES } from '@/lib/collage'
import { cn } from '@/lib/utils'

// photos: canvas kecil untuk pratinjau (null = masih diproses)
export function CollageDialog({ photos, busy, onClose, onDownload }) {
  const [template, setTemplate] = useState('classic')
  const [theme, setTheme] = useState('')
  const [count, setCount] = useState(0)
  const [caption, setCaption] = useState('')
  const [showDate, setShowDate] = useState(true)
  const [preview, setPreview] = useState('')

  const t = TEMPLATES[template]
  const activeTheme = t.themes.includes(theme) ? theme : t.themes[0]
  const activeCount = t.counts.includes(count) ? count : t.counts[0]
  const options = useMemo(
    () => ({ theme: activeTheme, count: activeCount, caption, date: showDate ? formatDate() : '' }),
    [activeTheme, activeCount, caption, showDate],
  )

  // thumbnail tiap templat, dibuat sekali per set foto
  const thumbs = useMemo(() => {
    if (!photos?.length) return {}
    return Object.fromEntries(Object.keys(TEMPLATES).map((id) => [id, drawCollage(photos, id, {}, 0.06).toDataURL('image/jpeg', 0.7)]))
  }, [photos])

  useEffect(() => {
    if (photos?.length) setPreview(drawCollage(photos, template, options, 0.35).toDataURL('image/jpeg', 0.85))
  }, [photos, template, options])

  return (
    <Dialog open={photos !== undefined} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogTitle className="shrink-0 text-[17px] font-semibold">Photostrip dan Kolase</DialogTitle>
        <DialogDescription className="shrink-0 text-[13px] text-muted-foreground">
          Memakai foto yang dicentang, sesuai urutan. Kalau fotonya kurang dari jumlah bingkai, foto diulang.
        </DialogDescription>
        {photos ? (
          <>
            <div className="flex min-h-0 shrink justify-center overflow-hidden rounded-xl bg-muted p-2">
              <img src={preview || undefined} alt="Pratinjau" className="max-h-[24dvh] w-auto sm:max-h-[32dvh] max-w-full object-contain" />
            </div>
            <div className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain">
              <div className="flex shrink-0 gap-2 overflow-x-auto pb-1">
                {Object.entries(TEMPLATES).map(([id, item]) => (
                  <button key={id} aria-pressed={template === id} onClick={() => setTemplate(id)}
                    className="flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1 outline-none">
                    <span className={cn('flex h-20 w-full items-center justify-center overflow-hidden rounded-lg bg-muted p-1 ring-offset-2 ring-offset-card',
                      template === id && 'ring-2 ring-primary')}>
                      {thumbs[id] && <img src={thumbs[id]} alt="" className="max-h-full max-w-full object-contain" />}
                    </span>
                    <span className="text-center text-[11px] leading-tight">{item.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex shrink-0 items-center gap-2" role="group" aria-label="Warna">
                {t.themes.map((id) => (
                  <button key={id} aria-label={THEMES[id].label} aria-pressed={activeTheme === id} onClick={() => setTheme(id)}
                    className={cn('size-9 cursor-pointer rounded-full border border-border ring-offset-2 ring-offset-card', activeTheme === id && 'ring-2 ring-primary')}
                    style={{ background: THEMES[id].bg }} />
                ))}
                {t.counts.length > 1 && (
                  <div className="ml-auto flex gap-1">
                    {t.counts.slice().sort().map((n) => (
                      <Button key={n} size="sm" variant={activeCount === n ? 'default' : 'secondary'}
                        aria-pressed={activeCount === n} onClick={() => setCount(n)}>{n} foto</Button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 gap-2">
                <Input value={caption} maxLength={28} placeholder="Teks (opsional)" aria-label="Teks"
                  onChange={(e) => setCaption(e.target.value)} />
                <Button variant={showDate ? 'default' : 'secondary'} aria-pressed={showDate}
                  onClick={() => setShowDate((v) => !v)}>Tanggal</Button>
              </div>
            </div>
          </>
        ) : <p className="py-10 text-center text-muted-foreground">Menyiapkan foto...</p>}
        <Button className="shrink-0" disabled={!photos || !!busy} onClick={() => onDownload(template, options)}>
          {busy || 'Unduh'}
        </Button>
        <Button className="shrink-0" variant="ghost" disabled={!!busy} onClick={onClose}>Tutup</Button>
      </DialogContent>
    </Dialog>
  )
}
