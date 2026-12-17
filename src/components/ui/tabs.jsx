import { Tabs as TabsPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

export const Tabs = TabsPrimitive.Root
export const TabsContent = TabsPrimitive.Content

// Ditata seperti segmented control iOS
export function TabsList({ className, ...props }) {
  return <TabsPrimitive.List className={cn('grid grid-flow-col auto-cols-fr rounded-[10px] bg-muted p-0.5', className)} {...props} />
}

export function TabsTrigger({ className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      className={cn('h-10 cursor-pointer rounded-lg text-[13px] font-medium data-[state=active]:bg-segment data-[state=active]:shadow-sm focus-visible:outline-3 focus-visible:outline-primary/60', className)}
      {...props}
    />
  )
}
