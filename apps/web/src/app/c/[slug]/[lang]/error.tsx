"use client";

import { useEffect } from "react";
import { RotateCwIcon, TriangleAlertIcon } from "lucide-react";

import { MenuStatusPage } from "@/components/public-menu/menu-status-page";

/**
 * Error al cargar la carta (p. ej. el servidor no responde). Los errores no se cachean: reintentar sirve.
 * Es un componente cliente dentro de la carta, que no puede llevar Radix (spec: carta ligera). Por eso
 * NO importa nada de `@/components/ui/*`: incluso importar solo `buttonVariants` de `ui/button` mete
 * el `Slot` de Radix en el chunk (Turbopack no lo elimina). Es un `<button>` nativo con las clases
 * del botón `default` de shadcn copiadas aquí (44 px en móvil, foco opaco, tokens). Tampoco usa `cn`:
 * tailwind-merge (≈ 8 KB gzip) entraría en el JS de todas las cartas.
 */
const RETRY_BUTTON = [
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md px-5 py-2 text-base font-bold whitespace-nowrap transition-all outline-none",
  "bg-primary text-primary-foreground hover:bg-primary-hover",
  "focus-visible:ring-[3px] focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
].join(" ");
export default function PublicMenuError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MenuStatusPage
      icon={<TriangleAlertIcon strokeWidth={1.75} />}
      title="No hemos podido cargar la carta"
      description="Puede ser la conexión. Inténtalo de nuevo en unos segundos."
      english="We couldn't load the menu. Please try again."
    >
      <button type="button" className={RETRY_BUTTON} onClick={() => retry()}>
        <RotateCwIcon aria-hidden="true" />
        Reintentar <span lang="en">· Retry</span>
      </button>
    </MenuStatusPage>
  );
}
