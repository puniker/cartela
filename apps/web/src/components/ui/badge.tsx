import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

/*
 * «Etiqueta» de «02 · Sistema» (Cartela v4): píldora de 26 px, Hanken 13/700, icono de 14 px.
 * Variantes del diseño: `neutral` (Borrador), `success` (Publicada), `warning` (2 sin traducir),
 * `sold-out` (Agotado), `highlight` (Novedad), `info` (Información) y `error` (Revisar).
 * Alias para el código anterior: `secondary` = `neutral`, `destructive` = `error`.
 * `default` (primario sólido), `outline`, `ghost` y `link` se mantienen de shadcn.
 */
const badgeVariants = cva(
  "inline-flex h-6.5 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full border border-transparent px-2.5 text-[13px] leading-none font-bold whitespace-nowrap transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 aria-invalid:ring-destructive [&>svg]:pointer-events-none [&>svg]:size-3.5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-primary-hover",
        neutral: "bg-muted text-muted-foreground",
        secondary: "bg-muted text-muted-foreground",
        success: "bg-success-soft text-success",
        warning: "bg-warning-soft text-warning-foreground",
        "sold-out": "bg-foreground text-background",
        highlight: "bg-brand-accent text-on-brand-accent",
        info: "bg-primary-soft text-on-primary-soft",
        error: "bg-destructive-soft text-destructive",
        destructive: "bg-destructive-soft text-destructive",
        outline:
          "border-border text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        ghost: "[a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        link: "text-primary underline-offset-4 [a&]:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
