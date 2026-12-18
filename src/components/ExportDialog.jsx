import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Slider } from '@/components/ui/slider'

function Choices({ label, options, value, onChange }) {
  return (
    <div>
      <p className="mb-1 text-[13px] font-semibold text-muted-foreground">{label}</p>
      <div className="grid grid-flow-col auto-cols-fr gap-2">
        {options.map(([id, text]) => (
          <Button key={id} className="px-2" variant={value === id ? 'default' : 'secondary'}
            aria-pressed={value === id} onClick={() => onChange(id)}>{text}</Button>
        ))}
      </div>
    </div>
  )
}

function Toggle({ label, checked, disabled, onChange }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 text-[15px] has-disabled:opacity-40">
      {label}
      <input type="checkbox" role="switch" className="size-6 shrink-0 accent-primary"
        checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export function ExportDialog({ open, onOpenChange, options, onChange }) {
  const set = (key) => (value) => onChange({ ...options, [key]: value })
  const jpeg = options.type === 'image/jpeg'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-y-auto">
        <DialogTitle className="text-[17px] font-semibold">Opsi Ekspor</DialogTitle>
        <DialogDescription className="text-[13px] text-muted-foreground">Berlaku untuk unduhan berikutnya.</DialogDescription>
        <Choices label="Format" value={options.type} onChange={set('type')}
          options={[['image/jpeg', 'JPG'], ['image/webp', 'WebP'], ['image/png', 'PNG']]} />
        <Choices label="Sisi terpanjang" value={options.maxSide} onChange={set('maxSide')}
          options={[[0, 'Asli'], [2048, '2048 px'], [1080, '1080 px']]} />
        {options.type !== 'image/png' && (
          <div>
            <p className="flex justify-between text-[15px]">
              Kualitas <span className="text-muted-foreground">{Math.round(options.quality * 100)}%</span>
            </p>
            <Slider aria-label="Kualitas" min={0.5} max={1} step={0.01} value={[options.quality]}
              onValueChange={([v]) => set('quality')(v)} />
          </div>
        )}
        <Toggle label="Sertakan EXIF (hanya JPG)" checked={jpeg && options.exif} disabled={!jpeg} onChange={set('exif')} />
        <Toggle label="Hapus lokasi GPS" checked={options.removeLocation} disabled={!jpeg || !options.exif}
          onChange={set('removeLocation')} />
        <Button className="shrink-0" onClick={() => onOpenChange(false)}>Selesai</Button>
      </DialogContent>
    </Dialog>
  )
}
