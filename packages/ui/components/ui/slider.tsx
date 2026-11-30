import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"

import { cn } from "@haveabreak/utils/lib/utils"

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn(
      "relative flex w-full touch-none select-none items-center",
      className
    )}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-2 w-full rounded-full" style={{
      background: 'var(--color-bg-base)',
      boxShadow: 'var(--neu-shadow-inset)',
    }}>
      <SliderPrimitive.Range className="absolute h-full rounded-full" style={{
        background: 'var(--color-accent)',
      }} />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb className="block w-5 h-5 rounded-full border-0 cursor-pointer transition-all duration-200 hover:scale-110 active:scale-95" style={{
      background: 'var(--color-bg-base)',
      boxShadow: 'var(--neu-shadow-extruded-sm)',
    }} />
  </SliderPrimitive.Root>
))
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }
