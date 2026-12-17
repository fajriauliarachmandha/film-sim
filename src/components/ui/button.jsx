import { cva } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-full text-[15px] font-semibold cursor-pointer select-none transition-opacity active:opacity-60 disabled:opacity-35 disabled:pointer-events-none focus-visible:outline-3 focus-visible:outline-primary/60 [&_svg]:size-[18px]',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-muted text-primary',
        ghost: 'text-primary',
      },
      size: { default: 'h-11 px-5', icon: 'size-11' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
