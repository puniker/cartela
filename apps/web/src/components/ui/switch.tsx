"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Switch as SwitchPrimitive } from "radix-ui"

/*
 * «Interruptor» de «02 · Sistema» (Cartela v4): 52 × 32 px, pomo blanco de 26 px. Encendido en
 * `success` (disponible), apagado en `control-off`. `size="sm"` (40 × 24) solo para listas densas
 * en escritorio.
 *
 * Área táctil de 44 px en móvil: el botón mide 44 px de alto (52 × 44; 44 × 44 en `sm`) y la pista
 * visible se dibuja en `::before`, centrada, con su tamaño de diseño. Un margen negativo compensa
 * la diferencia para que el interruptor ocupe en la maqueta lo mismo que la pista. Desde 768 px
 * la caja vuelve al tamaño de la pista. El anillo de foco va en la pista (`::before`).
 */
function Switch({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch relative inline-flex shrink-0 cursor-pointer items-center outline-none disabled:cursor-not-allowed disabled:opacity-50",
        // Pista
        "before:absolute before:top-1/2 before:left-1/2 before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-full before:transition-colors data-[state=checked]:before:bg-success data-[state=unchecked]:before:bg-control-off",
        "focus-visible:before:ring-[3px] focus-visible:before:ring-ring focus-visible:before:ring-offset-2",
        // 52 × 32 (caja de 52 × 44 en móvil)
        "data-[size=default]:-my-1.5 data-[size=default]:h-11 data-[size=default]:w-13 data-[size=default]:px-[3px] data-[size=default]:before:h-8 data-[size=default]:before:w-13 md:data-[size=default]:my-0 md:data-[size=default]:h-8",
        // 40 × 24 (caja de 44 × 44 en móvil)
        "data-[size=sm]:-mx-0.5 data-[size=sm]:-my-2.5 data-[size=sm]:size-11 data-[size=sm]:px-[5px] data-[size=sm]:before:h-6 data-[size=sm]:before:w-10 md:data-[size=sm]:m-0 md:data-[size=sm]:h-6 md:data-[size=sm]:w-10 md:data-[size=sm]:px-[3px]",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none relative block rounded-full bg-white shadow-thumb ring-0 transition-transform group-data-[size=default]/switch:size-6.5 group-data-[size=sm]/switch:size-4.5 data-[state=unchecked]:translate-x-0 group-data-[size=default]/switch:data-[state=checked]:translate-x-5 group-data-[size=sm]/switch:data-[state=checked]:translate-x-4"
        )}
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
