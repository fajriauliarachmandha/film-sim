import { cn } from '@/lib/utils'

export function Input({ className, ...props }) {
  // teks 16px agar iPhone tidak otomatis zoom
  return <input className={cn('h-11 w-full min-w-0 rounded-xl bg-muted px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:outline-3 focus-visible:outline-primary/60', className)} {...props} />
}
