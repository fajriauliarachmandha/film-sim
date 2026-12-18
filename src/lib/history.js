import { useRef, useState } from 'react'

const LIMIT = 50

// Undo/redo. Perubahan beruntun (geser slider) digabung jadi satu langkah.
export function useHistory() {
  const [history, setHistory] = useState({ past: [], future: [] })
  const lastAt = useRef(0)

  function record(snapshot) {
    const now = Date.now()
    const merge = now - lastAt.current < 400
    lastAt.current = now
    if (!merge) setHistory((h) => ({ past: [...h.past.slice(1 - LIMIT), snapshot], future: [] }))
  }

  // direction: 'past' = undo, 'future' = redo
  function step(direction, current, restore) {
    const other = direction === 'past' ? 'future' : 'past'
    const target = history[direction].at(-1)
    if (!target) return
    lastAt.current = 0
    setHistory({ [direction]: history[direction].slice(0, -1), [other]: [...history[other], current] })
    restore(target)
  }

  return { record, step, canUndo: history.past.length > 0, canRedo: history.future.length > 0 }
}
