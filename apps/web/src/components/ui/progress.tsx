"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Progress as ProgressPrimitive } from "radix-ui"

/**
 * Progress de shadcn con los tokens del sistema: carril `primary-soft`, barra `primary` y 8 px
 * de alto. Sin `value` (indeterminado) la barra ocupa todo el carril y solo parpadea con
 * `motion-safe:` (con `prefers-reduced-motion` queda fija al 100 %).
 */
function Progress({
  className,
  value,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  const determinate = typeof value === "number"
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={value}
      className={cn("relative h-2 w-full overflow-hidden rounded-full bg-primary-soft", className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(
          "h-full rounded-full bg-primary transition-[width]",
          !determinate && "motion-safe:animate-pulse"
        )}
        style={{ width: determinate ? `${Math.min(100, Math.max(0, value))}%` : "100%" }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
