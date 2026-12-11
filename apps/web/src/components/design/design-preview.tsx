"use client";

import type { MenuFont } from "@cartela/shared/business";
import { ExternalLinkIcon, MoonIcon, SunIcon } from "lucide-react";

import { TemplatePreview } from "@/components/settings/template-preview";
import type { MenuColors, MenuTemplateId } from "@/lib/menu-colors";
import { cn } from "@/lib/utils";

export type PreviewTheme = "light" | "dark";

const THEMES = [
  { value: "light", label: "Claro", Icon: SunIcon },
  { value: "dark", label: "Oscuro", Icon: MoonIcon },
] as const satisfies readonly { value: PreviewTheme; label: string; Icon: unknown }[];

/**
 * Vista previa del borrador de Diseño (specs/diseno-carta/spec.md §9.7): `TemplatePreview` con
 * un conmutador de tema local. El tema se fuerza con `data-theme-scope` (solo tokens y variables
 * de la carta, globals.css y menu-colors.css): no cambia el tema del panel.
 * Se monta dos veces (columna lateral en `lg` y hoja en móvil): `idPrefix` distingue los radios.
 */
export function DesignPreview({
  idPrefix,
  theme,
  onThemeChange,
  template,
  colors,
  font,
  name,
  location,
  logoUrl,
  summary,
  menuUrl,
  className,
}: {
  idPrefix: string;
  theme: PreviewTheme;
  onThemeChange: (theme: PreviewTheme) => void;
  template: MenuTemplateId;
  colors: MenuColors;
  font: MenuFont | null;
  name: string;
  location: string | null;
  logoUrl: string | null;
  /** Descripción `sr-only` tras «Vista previa» (`previewSummary`). */
  summary: string;
  /** Carta pública (`/c/<slug>`). */
  menuUrl: string;
  className?: string;
}) {
  return (
    // figcaption tiene que ser hijo directo de figure: la rejilla pone el conmutador a su lado.
    <figure className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3", className)}>
      <figcaption className="text-sm font-medium">
        Vista previa
        <span className="sr-only">{summary}</span>
      </figcaption>

      <div role="radiogroup" aria-label="Tema de la vista previa" className="inline-flex rounded-md border">
        {THEMES.map(({ value, label, Icon }) => {
          const checked = value === theme;
          return (
            <label
              key={value}
              className={cn(
                "inline-flex h-11 cursor-pointer items-center gap-1.5 px-3 text-sm font-medium transition-colors first:rounded-l-md last:rounded-r-md has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring md:h-9",
                checked ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <input
                type="radio"
                name={`${idPrefix}-tema`}
                value={value}
                checked={checked}
                onChange={() => onThemeChange(value)}
                className="sr-only"
              />
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </label>
          );
        })}
      </div>

      <div data-theme-scope={theme} className="col-span-2 overflow-hidden rounded-lg border shadow-sm">
        <TemplatePreview template={template} colors={colors} font={font} name={name} location={location} logoUrl={logoUrl} />
      </div>

      <p className="col-span-2 text-sm text-muted-foreground">
        Muestra los cambios sin guardar. La carta pública cambia al guardar.
      </p>
      <p className="col-span-2">
        <a
          href={menuUrl}
          target="_blank"
          rel="noopener"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring md:min-h-0"
        >
          Ver mi carta
          <ExternalLinkIcon aria-hidden="true" className="size-4" />
          <span className="sr-only"> (se abre en una pestaña nueva)</span>
        </a>
      </p>
    </figure>
  );
}
