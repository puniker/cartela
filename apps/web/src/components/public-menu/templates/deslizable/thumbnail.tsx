import { cn } from "@/lib/utils";

import { MenuThumbnailRoot } from "../../shared/thumbnail-root";
import type { MenuThumbnailProps } from "../types";

const TABS = ["Raciones", "Postres"] as const;

/**
 * Miniatura estática de Deslizable para el selector de plantillas (3:4, oscura): cabecera,
 * pestañas con la activa en el color del negocio, una ficha tipográfica a toda la altura e
 * indicador «2 de 6» con Anterior y Siguiente. Mismos tokens y variables que la carta.
 */
export function DeslizableThumbnail({ colors, font, name, logoUrl }: MenuThumbnailProps) {
  return (
    <MenuThumbnailRoot template="deslizable" colors={colors} font={font}>
      {/* Cabecera */}
      <div className="flex items-center gap-1.5 px-2 pt-2">
        {logoUrl ? (
          // Placa blanca automática (página oscura), con padding y radio de miniatura.
          // eslint-disable-next-line @next/next/no-img-element -- miniatura decorativa del logo (fichero público de la API o blob:)
          <img
            src={logoUrl}
            alt=""
            className="pm-logo-plate size-5 shrink-0 object-contain [--pm-logo-plate-pad:0.125rem] [--pm-logo-plate-radius:calc(var(--radius)_-_2px)]"
          />
        ) : null}
        <p className="min-w-0 truncate font-(family-name:--pm-font-heading) text-[11px] leading-tight font-extrabold tracking-tight">
          {name}
        </p>
      </div>

      {/* Pestañas */}
      <div className="flex gap-1 overflow-hidden px-2 py-1.5">
        {TABS.map((label, i) => (
          <span
            key={label}
            className={cn(
              "flex h-4 items-center rounded-full border px-1.5 text-[8px] font-semibold whitespace-nowrap",
              i === 0
                ? "border-(--pm-primary-border) bg-(--pm-primary) text-(--pm-on-primary)"
                : "border-transparent text-muted-foreground",
            )}
          >
            {label}
          </span>
        ))}
      </div>

      {/* Ficha a toda la altura */}
      <div className="mx-1.5 flex min-h-0 flex-1 flex-col rounded-xl border bg-card p-2 text-card-foreground">
        <span className="font-(family-name:--pm-font-heading) text-[28px] leading-[0.85] font-black tracking-tighter text-(--pm-accent-text)">
          02
        </span>
        <div className="mt-auto">
          <span className="block text-[6px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">Raciones</span>
          <span className="mt-0.5 block font-(family-name:--pm-font-heading) text-[13px] leading-none font-extrabold tracking-tight">
            Croquetas caseras
          </span>
          <span className="mt-1 block h-0.5 w-4 rounded-full bg-(--pm-primary)" />
          <span className="mt-1.5 inline-flex h-3.5 items-center rounded-full border border-(--pm-primary-border) bg-(--pm-primary) px-1.5 text-[8px] font-semibold text-(--pm-on-primary) tabular-nums">
            8,50 €
          </span>
        </div>
      </div>

      {/* Indicador y controles */}
      <div className="flex items-center gap-1.5 px-2 py-1.5">
        <span className="size-3.5 shrink-0 rounded-full border bg-card" />
        <div className="flex min-w-0 flex-1 flex-col items-center gap-0.5">
          <span className="text-[7px] leading-none text-muted-foreground tabular-nums">2 de 6</span>
          <span className="flex h-0.5 w-full gap-0.5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className={cn("h-full flex-1 rounded-full", i < 2 ? "bg-(--pm-accent-text)" : "bg-muted-foreground/30")}
              />
            ))}
          </span>
        </div>
        <span className="size-3.5 shrink-0 rounded-full border border-(--pm-primary-border) bg-(--pm-primary)" />
      </div>
    </MenuThumbnailRoot>
  );
}
