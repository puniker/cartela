"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { CUSTOMER_PREVIEW_FRAME_SRC } from "@/lib/design/customer-preview";
import type { DesignPreviewDraft } from "@/lib/design/preview-protocol";
import { getLanguageInfo } from "@/lib/i18n/languages";
import { menuPath } from "@/lib/public-menu/routing";
import { cn } from "@/lib/utils";

import { PreviewPhone } from "./preview-phone";

/** Desde `md` la carta va dentro de un teléfono; en móvil, a pantalla completa (ya es un móvil). */
const PHONE_QUERY = "(min-width: 48rem)";

function subscribePhone(onChange: () => void) {
  const mql = window.matchMedia(PHONE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/**
 * `null` en el servidor y al hidratar: el iframe se crea después, una sola vez y ya con el modo
 * correcto (si el servidor pintara uno, el navegador empezaría a cargarlo aunque luego sobrara).
 */
function useWithPhone(): boolean | null {
  return useSyncExternalStore<boolean | null>(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => null,
  );
}

const TITLE = "Así ven tu carta tus clientes";
const FRAME_TITLE = "Tu carta, como la ve un cliente";

/**
 * «Ver como cliente» (diseño X8rrzK): barra del panel (volver, título, idioma y abrir la carta
 * publicada) y la carta real en un teléfono, con el QR al lado para probarla en el móvil.
 *
 * La carta es un iframe de `/vista-previa?modo=cliente` con el diseño guardado (`draft`) y el
 * idioma de la barra (`PreviewPhone` se los manda por el protocolo de la vista previa). En móvil
 * (< 768 px) el iframe ocupa toda la pantalla bajo la barra y el idioma se cambia desde la propia
 * carta, como haría el cliente; el QR no tiene sentido (ya estás en el móvil).
 */
export function CustomerPreview({
  businessName,
  slug,
  languages,
  defaultLanguage,
  draft,
  isPublished,
  qr,
  unpublishedNotice,
}: {
  businessName: string;
  slug: string;
  /** Idiomas activos, ordenados (siempre con `es`). */
  languages: readonly AppLanguage[];
  defaultLanguage: AppLanguage;
  draft: DesignPreviewDraft;
  isPublished: boolean;
  /** QR de la carta (servidor). */
  qr: ReactNode;
  /** Aviso de carta oculta (con el enlace a Ajustes si lo puede cambiar). */
  unpublishedNotice: ReactNode;
}) {
  const [lang, setLang] = useState<AppLanguage>(defaultLanguage);
  const withPhone = useWithPhone();
  const publicHref = menuPath(slug, lang);

  return (
    <div className="flex h-dvh flex-col bg-muted">
      <header className="flex h-16 shrink-0 items-center gap-2 border-b bg-card px-2 md:h-[72px] md:gap-4 md:px-8">
        <Button asChild variant="ghost" className="max-md:size-11 max-md:px-0">
          <Link href="/panel">
            <ArrowLeftIcon aria-hidden="true" />
            <span className="max-md:sr-only">Volver al panel</span>
          </Link>
        </Button>

        <div className="flex min-w-0 flex-1 flex-col md:items-center">
          <h1 className="truncate text-base font-bold">{TITLE}</h1>
          <p className="truncate text-[13px] text-muted-foreground">Vista previa · {businessName}</p>
        </div>

        {languages.length > 1 ? (
          <div role="group" aria-label="Idioma de la carta" className="flex gap-1 rounded-[12px] bg-muted p-1 max-md:hidden">
            {languages.map((code) => {
              const active = code === lang;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLang(code)}
                  className={cn(
                    "h-10 min-w-12 cursor-pointer rounded-[9px] px-2 text-sm font-extrabold transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                    active ? "bg-card text-primary shadow-tab" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span aria-hidden="true">{code.toUpperCase()}</span>
                  <span className="sr-only">{getLanguageInfo(code).spanishName}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <Button asChild variant="secondary" className="max-md:size-11 max-md:px-0">
          <a href={publicHref} target="_blank" rel="noopener">
            <ExternalLinkIcon aria-hidden="true" />
            <span className="max-md:sr-only">Abrir en pestaña</span>
            <span className="sr-only"> la carta publicada (se abre en una pestaña nueva)</span>
          </a>
        </Button>
      </header>

      {!isPublished ? <div className="shrink-0 border-b bg-card px-4 py-3 lg:hidden">{unpublishedNotice}</div> : null}

      <main
        className={cn(
          "flex min-h-0 flex-1",
          withPhone && "items-center justify-center gap-20 overflow-y-auto px-8 py-8",
        )}
      >
        {withPhone === null ? null : withPhone ? (
          <>
            <div className="w-full max-w-[414px] shrink-0 lg:w-[414px]">
              <PreviewPhone draft={draft} lang={lang} fit="screen" src={CUSTOMER_PREVIEW_FRAME_SRC} title={FRAME_TITLE} />
            </div>
            <aside aria-label="Pruébala en tu móvil" className="flex w-[300px] shrink-0 flex-col items-center gap-4 text-center max-lg:hidden">
              <div className="rounded-[20px] border bg-card p-4">{qr}</div>
              <h2 className="font-display text-xl font-bold">Escanéalo y mírala en tu móvil</h2>
              {isPublished ? (
                <p className="text-sm leading-5 text-muted-foreground">Es la carta real, con lo que tienes publicado ahora mismo.</p>
              ) : (
                unpublishedNotice
              )}
            </aside>
          </>
        ) : (
          <PreviewPhone draft={draft} fit="bare" src={CUSTOMER_PREVIEW_FRAME_SRC} title={FRAME_TITLE} />
        )}
      </main>
    </div>
  );
}
