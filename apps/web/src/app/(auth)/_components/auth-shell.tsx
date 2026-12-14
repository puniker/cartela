import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { LogoHorizontal } from "@/components/brand/logo";
import { PRODUCT_NAME } from "@/components/marketing/brand";

/**
 * Marco de las páginas de acceso e invitación («Acceso · Entrar (escritorio)» y las móviles de
 * «04 · Acceso y onboarding»). Móvil primero: logotipo arriba y el contenido ocupa el alto de la
 * pantalla (el botón principal puede bajar al pie con `mt-auto`). Desde `lg`, foto de la
 * encargada a la izquierda (decorativa, con degradado y la cita) y el formulario centrado en
 * una columna de 420 px.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-1 bg-background">
      <aside
        aria-label="Ejemplo de uso"
        className="relative hidden shrink-0 flex-col justify-end gap-3 overflow-hidden p-12 text-white lg:flex lg:w-[45%] xl:w-[640px]"
      >
        <Image
          src="/images/rediseno/foto-encargada-barra-vertical.webp"
          alt=""
          fill
          sizes="(min-width: 1280px) 640px, 45vw"
          className="object-cover"
        />
        {/* Degradado del diseño (#0B1020 0 % al 45 % → 90 % abajo) con el token de texto. */}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-transparent from-45% to-foreground/90" />
        <blockquote className="relative flex flex-col gap-3">
          <p className="font-display text-[30px] leading-9 font-semibold text-pretty">
            «Cuando se acaba el txangurro lo quito desde el móvil y en la terraza ya no lo piden.»
          </p>
          <footer className="text-sm text-white/90">Ejemplo de uso · bar de pintxos en Donostia</footer>
        </blockquote>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:items-center lg:justify-center lg:p-10">
        <div className="flex w-full flex-1 flex-col px-5 pt-3 pb-6 md:mx-auto md:max-w-md md:pt-8 lg:w-[420px] lg:max-w-none lg:flex-none lg:p-0">
          <header>
            <Link
              href="/"
              aria-label={`${PRODUCT_NAME}, ir a la página de inicio`}
              className="-mx-1 inline-flex min-h-11 items-center rounded-sm px-1"
            >
              <LogoHorizontal />
            </Link>
          </header>
          <main id="contenido" className="flex flex-1 flex-col pt-6 lg:flex-none lg:pt-5">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
