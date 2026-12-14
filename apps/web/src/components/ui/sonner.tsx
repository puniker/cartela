"use client"

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

/*
 * Toast de «02 · Sistema» (Cartela v4, «Aviso»): fondo `toast` (azul noche) con texto claro,
 * radio r-md, sombra, Hanken 15/600; la acción (Deshacer, Reintentar) en amarillo. Solo tema claro.
 */
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      containerAriaLabel="Notificaciones"
      icons={{
        success: <CircleCheckIcon className="size-5 text-toast-success" />,
        info: <InfoIcon className="size-5 text-toast-foreground" />,
        warning: <TriangleAlertIcon className="size-5 text-toast-action" />,
        error: <OctagonXIcon className="size-5 text-toast-error" />,
        loading: <Loader2Icon className="size-5 animate-spin text-toast-foreground" />,
      }}
      style={
        {
          "--normal-bg": "var(--toast)",
          "--normal-text": "var(--toast-foreground)",
          "--normal-border": "var(--toast)",
          "--border-radius": "var(--radius)",
          "--width": "380px",
        } as React.CSSProperties
      }
      {...props}
      toastOptions={{
        closeButtonAriaLabel: "Cerrar aviso",
        ...props.toastOptions,
        classNames: {
          toast: "gap-3! py-3! pr-3! pl-4! shadow-toast! font-sans!",
          title: "text-[15px]! leading-snug! font-semibold!",
          description: "text-sm! text-toast-foreground/85!",
          actionButton:
            "h-11! rounded-sm! bg-transparent! px-2.5! text-[15px]! font-bold! text-toast-action! hover:bg-white/10! md:h-9!",
          cancelButton:
            "h-11! rounded-sm! bg-transparent! px-2.5! text-[15px]! font-bold! text-toast-foreground! hover:bg-white/10! md:h-9!",
          closeButton: "border-toast! bg-toast! text-toast-foreground!",
          ...props.toastOptions?.classNames,
        },
      }}
    />
  )
}

export { Toaster }
