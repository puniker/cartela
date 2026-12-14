import * as React from "react"
import { cn } from "@/lib/utils"

import { fieldBoxClasses } from "@/components/ui/input"

/** Igual que `Input` («Campo» de «02 · Sistema»), con alto mínimo de tres líneas. */
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        fieldBoxClasses,
        "flex field-sizing-content min-h-24 px-3.5 py-3",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
