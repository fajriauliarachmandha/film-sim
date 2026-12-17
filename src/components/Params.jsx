import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'

// Daftar slider. Di ponsel hanya satu yang tampil agar tidak bentrok dengan scroll.
export function Params({ items }) {
  const [chosen, setChosen] = useState(items[0].key)

  return (
    <>
      <div className="flex gap-2 overflow-x-auto py-1 lg:hidden">
        {items.map((item) => (
          <Button key={item.key} variant={chosen === item.key ? 'default' : 'secondary'}
            aria-pressed={chosen === item.key} className="shrink-0 px-4" onClick={() => setChosen(item.key)}>
            {item.label}
            {item.value !== item.base && <span className="size-1.5 rounded-full bg-current" />}
          </Button>
        ))}
      </div>
      {items.map((item) => (
        <div key={item.key} className={cn('max-lg:mt-2', chosen !== item.key && 'max-lg:hidden')}>
          <div className="flex justify-between text-[15px]">
            <span>{item.label}</span>
            <span className="tabular-nums text-muted-foreground">{item.value.toFixed(item.digits ?? 2)}</span>
          </div>
          <Slider aria-label={item.label} min={item.min} max={item.max} step={item.step ?? 0.01}
            value={[item.value]} onValueChange={([value]) => item.onChange(value)} />
        </div>
      ))}
    </>
  )
}
