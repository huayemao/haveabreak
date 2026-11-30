"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"

import { cn } from "@haveabreak/utils/lib/utils"

function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch relative inline-flex shrink-0 items-center rounded-full border-2 border-transparent transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-disabled:cursor-not-allowed data-disabled:opacity-50",
        size === "default" && "h-[18.4px] w-[32px]",
        size === "sm" && "h-[14px] w-[24px]",
        className
      )}
      style={{
        background: 'var(--color-bg-base)',
        boxShadow: 'var(--neu-shadow-inset)',
      }}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block rounded-full ring-0 transition-all duration-200",
          size === "default" && "size-4 data-checked:translate-x-[calc(100%-2px)] data-unchecked:translate-x-0",
          size === "sm" && "size-3 data-checked:translate-x-[calc(100%-2px)] data-unchecked:translate-x-0",
          "data-unchecked:bg-bg-base data-checked:bg-primary"
        )}
        style={{
          boxShadow: 'var(--neu-shadow-extruded-sm)',
        }}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
