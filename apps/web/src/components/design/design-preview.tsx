"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { ExternalLinkIcon, GlobeIcon, HourglassIcon, InfoIcon } from "lucide-react";
import { useState } from "react";

import { ComingSoonBadge } from "@/components/common/coming-soon-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { DesignPreviewDraft } from "@/lib/design/preview-protocol";
import { getLanguageInfo } from "@/lib/i18n/languages";
import { cn } from "@/lib/utils";

import { PreviewPhone } from "./preview-phone";

/**
 * Vista previa del borrador de Diseño (Pencil S1V8xA/o5u4c; specs/plantillas-carta-v2/spec.md
 * §8.3): cabecera «Vista previa en vivo» con el idioma y «abrir la carta», y la carta REAL del
 * negocio en un teléfono (iframe de `/vista-previa`) con el diseño sin publicar.
 *
 * Mirando una plantilla «Próximamente» (`comingSoonName`), la cabecera dice «Vista previa:
 * Pizarra · Próximamente» y el teléfono muestra un aviso en lugar de la carta (D6).
 *
 * Se monta en la columna lateral (`lg`) y en la hoja de móvil. `active = false` pinta el teléfono
 * sin iframe: así no se cargan dos vistas previas cuando una está oculta. `onEscape`: Escape
 * dentro del iframe (solo la hoja lo usa, para cerrarse).
 */
export function DesignPreview({
  draft,
  summary,
  menuUrl,
  languages,
  lang,
  onLangChange,
  comingSoonName = null,
  placement,
  active = true,
  onEscape,
  showHeading = true,
  className,
}: {
  draft: DesignPreviewDraft;
  /** Descripción `sr-only` tras «Vista previa» (`previewSummary`). */
  summary: string;
  /** Carta pública en el idioma elegido (`/c/<slug>/<lang>`). */
  menuUrl: string;
  /** Idiomas activos de la carta (el selector solo sale con más de uno). */
  languages: readonly AppLanguage[];
  lang: AppLanguage;
  onLangChange: (lang: AppLanguage) => void;
  /** Nombre de la plantilla «Próximamente» que se está mirando, o `null`. */
  comingSoonName?: string | null;
  /** `aside`: columna lateral (cabe en el alto de la pantalla); `sheet`: hoja de móvil, a todo el ancho. */
  placement: "aside" | "sheet";
  active?: boolean;
  /** Escape pulsado dentro de la vista previa (y no consumido por la carta). */
  onEscape?: () => void;
  /** En la hoja el título ya lo pone la hoja: la cabecera se queda sin título visible. */
  showHeading?: boolean;
  className?: string;
}) {
  const [sample, setSample] = useState(false);
  const langName = getLanguageInfo(lang).spanishName;

  return (
    <figure className={cn("m-0 flex flex-col gap-3.5", className)}>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
        <figcaption className={cn("flex flex-wrap items-center gap-2 text-[15px] font-bold", !showHeading && "sr-only")}>
          {comingSoonName ? (
            <>
              <span>Vista previa: {comingSoonName}</span>
              <ComingSoonBadge reason="membership" />
            </>
          ) : (
            <span>Vista previa en vivo</span>
          )}
          <span className="sr-only">{comingSoonName ? ". Aún no está disponible." : summary}</span>
        </figcaption>
        <div className="flex items-center gap-2">
          {languages.length > 1 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="neutral"
                  size="sm"
                  aria-label={`Idioma de la vista previa: ${langName}`}
                  className="rounded-[12px] px-4"
                >
                  <GlobeIcon aria-hidden="true" />
                  {lang.toUpperCase()}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Ver la carta en</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={lang}
                  onValueChange={(value) => {
                    const next = languages.find((l) => l === value);
                    if (next) onLangChange(next);
                  }}
                >
                  {languages.map((code) => (
                    <DropdownMenuRadioItem key={code} value={code}>
                      {getLanguageInfo(code).spanishName}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          <a
            href={menuUrl}
            target="_blank"
            rel="noopener"
            title="Abrir la carta publicada en una pestaña nueva"
            className={cn(buttonVariants({ variant: "neutral", size: "icon" }), "rounded-[12px]")}
          >
            <ExternalLinkIcon aria-hidden="true" />
            <span className="sr-only">Abrir la carta publicada (se abre en una pestaña nueva)</span>
          </a>
        </div>
      </div>

      {sample && !comingSoonName ? (
        <p className="flex items-start gap-2 text-[13px] text-muted-foreground">
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Tu carta está vacía: te mostramos un ejemplo.
        </p>
      ) : null}

      <PreviewPhone
        // Al activarse o desactivarse empieza de cero (iframe nuevo, «Cargando…»).
        key={active ? "activa" : "inactiva"}
        active={active}
        draft={draft}
        lang={lang}
        fit={placement === "aside" ? "column" : "full"}
        lazy={placement === "sheet"}
        onSampleChange={setSample}
        onEscape={onEscape}
        overlay={comingSoonName ? <ComingSoonNotice name={comingSoonName} /> : undefined}
      />
    </figure>
  );
}

/** Aviso del teléfono para una plantilla «Próximamente» (D6: aún no hay vista previa real). */
function ComingSoonNotice({ name }: { name: string }) {
  return (
    <div className="flex max-w-64 flex-col items-center gap-3">
      <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-on-primary-soft">
        <HourglassIcon className="size-7" />
      </span>
      <p className="font-display text-xl font-bold">{name} llegará pronto</p>
      <p className="text-sm text-muted-foreground">
        Estamos terminando esta plantilla. Cuando esté lista podrás ver aquí tu carta con ella y aplicarla.
      </p>
    </div>
  );
}
