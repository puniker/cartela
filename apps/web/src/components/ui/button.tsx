import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

/*
 * Botón de «02 · Sistema» (Cartela v4): 48 px de alto, radio r-md, Hanken 16/700, icono de 20 px.
 * Variantes del diseño: primario (`default`), secundario (`secondary`, = `outline`), fantasma
 * (`ghost`), peligro (`destructive`), acento (`accent`) y, para botones de icono, `neutral`
 * (blanco con borde fino) o `default` (primario) con `size="icon"`.
 * Foco: anillo opaco de 3 px en `--ring` separado 2 px (se ve también sobre el primario).
 */
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-base font-bold whitespace-nowrap transition-[color,background-color,border-color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover",
        secondary:
          "border-[1.5px] border-border-strong bg-card text-foreground hover:bg-muted",
        outline:
          "border-[1.5px] border-border-strong bg-card text-foreground hover:bg-muted",
        neutral:
          "border border-border bg-card text-foreground hover:bg-muted",
        ghost: "text-primary hover:bg-primary-soft hover:text-on-primary-soft",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        accent:
          "bg-brand-accent text-on-brand-accent hover:bg-brand-accent/85",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-12 px-5 has-[>svg]:px-4",
        sm: "h-11 gap-1.5 px-4 text-[15px] has-[>svg]:px-3.5 md:h-10",
        xs: "h-11 gap-1 rounded-sm px-3 text-sm md:h-8 has-[>svg]:px-2.5 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-14 px-6 text-lg has-[>svg]:px-5",
        icon: "size-11",
        "icon-xs": "size-11 rounded-sm md:size-8 [&_svg:not([class*='size-'])]:size-4",
        "icon-sm": "size-11 md:size-9 [&_svg:not([class*='size-'])]:size-4",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
