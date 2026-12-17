import { useRef } from 'react'
import { curveTable } from '@/lib/curve'

// Tone curve: tarik titik ke atas untuk menerangkan, ke bawah untuk menggelapkan
export function CurveEditor({ value, onChange }) {
  const svg = useRef(null)
  const dragging = useRef(null)
  const path = curveTable(value)
    .map((y, i) => `${i ? 'L' : 'M'}${(i / 255) * 100} ${100 - y * 100}`).join('')

  const set = (index, y) => onChange(value.map((v, i) => (i === index ? Math.min(1, Math.max(0, y)) : v)))

  function move(event) {
    const box = svg.current.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    if (event.type === 'pointerdown') {
      dragging.current = Math.min(4, Math.max(0, Math.round(x * 4)))
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (dragging.current !== null) set(dragging.current, 1 - (event.clientY - box.top) / box.height)
  }

  return (
    <div className="p-3">
      <div className="relative h-32 touch-none rounded-lg bg-muted lg:h-56"
        onPointerDown={move} onPointerMove={move}
        onPointerUp={() => (dragging.current = null)} onPointerCancel={() => (dragging.current = null)}>
        <svg ref={svg} viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full overflow-visible">
          {[25, 50, 75].map((v) => (
            <path key={v} d={`M${v} 0V100M0 ${v}H100`} className="stroke-border" vectorEffect="non-scaling-stroke" fill="none" />
          ))}
          <path d={path} fill="none" className="stroke-primary" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        {value.map((y, i) => (
          <button key={i} aria-label={`Titik kurva ${i + 1}: ${Math.round(y * 100)}`}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
              e.preventDefault()
              set(i, y + (e.key === 'ArrowUp' ? 0.02 : -0.02))
            }}
            className="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-white"
            style={{ left: `${i * 25}%`, top: `${100 - y * 100}%` }} />
        ))}
      </div>
    </div>
  )
}
