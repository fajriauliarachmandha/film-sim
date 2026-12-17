import { Dialog as DialogPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export const Dialog = DialogPrimitive.Root
export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description

// Ditata seperti sheet iOS: dari bawah di ponsel, di tengah di layar lebar
export function DialogContent({ className, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-20 bg-black/50" />
      <DialogPrimitive.Content
        className={cn('fixed inset-x-0 bottom-0 z-30 flex max-h-[90dvh] flex-col gap-3 rounded-t-3xl bg-card p-5 shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[440px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl', className)}
        {...props}
      />
    </DialogPrimitive.Portal>
  )
}
