import * as React from "react"
import { cn } from "@/lib/utils"

/*
 * «Campo» de «02 · Sistema» (Cartela v4): caja blanca de 48 px, borde de 1,5 px `input`
 * (border-strong), radio r-md, texto de 16 px. Foco: borde de 2,5 px `ring`. Error
 * (`aria-invalid`): borde de 2 px `destructive`.
 */
const fieldBoxClasses = [
  "w-full min-w-0 rounded-md border-[1.5px] border-input bg-card text-base text-foreground transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
  "focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring",
  "aria-invalid:border-2 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive",
]

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        fieldBoxClasses,
        "h-12 px-3.5 py-1 selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-8 file:border-0 file:bg-transparent file:text-sm file:font-bold file:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Input, fieldBoxClasses }
