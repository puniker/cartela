"use client";

import { usePathname } from "next/navigation";

import { Toaster } from "@/components/ui/sonner";

/**
 * Toaster del sitio (panel, onboarding, acceso…). En la carta pública (`/c/*`) no se pinta: allí
 * no hay toasts y su región («Notificaciones alt+T») saldría en castellano en cualquier idioma.
 *
 * `usePathname` es dato de la URL: con Cache Components el root layout lo envuelve en <Suspense>
 * (en rutas con parámetros desconocidos al prerenderizar se resuelve en la petición). Sonner
 * entrega al montar los toasts creados antes, así que no se pierde ninguno.
 */
export function SiteToaster() {
  const pathname = usePathname();
  // Mismo criterio que proxy.ts. Con el rewrite `/c/<slug>` → `/c/<slug>/<idioma>` el servidor y el
  // navegador ven rutas distintas, pero las dos empiezan por `/c/`: no hay desajuste al hidratar.
  if (pathname === "/c" || pathname.startsWith("/c/")) return null;
  return (
    // Con la barra de pestañas del panel o una barra de acción fija abajo (móvil), los toasts suben por encima: ver globals.css.
    <Toaster
      offset={{ bottom: "calc(24px + var(--mobile-action-bar, 0px))" }}
      mobileOffset={{ bottom: "calc(16px + var(--mobile-action-bar, 0px) + var(--panel-tab-bar, 0px))" }}
    />
  );
}
