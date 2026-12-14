import { cn } from "@/lib/utils";

import { MenuThumbnailRoot } from "../../shared/thumbnail-root";
import type { MenuThumbnailProps } from "../types";

/** Tarjetas de la rejilla en miniatura: la primera imita una foto; el resto, bloques de color en damero. */
const TILES = [
  { label: "Bocadillos", tone: "soft" },
  { label: "Postres", tone: "primary" },
  { label: "Bebidas", tone: "primary" },
  { label: "Vinos", tone: "soft" },
] as const;

/**
 * Miniatura de Escaparate (3:4, estática y decorativa): la portada en rejilla, con la tarjeta
 * destacada a todo el ancho «con foto» (degradado oscuro y texto blanco) y tarjetas de color
 * del negocio con su inicial grande. Mismos tokens y variables `--pm-*` que la carta.
 */
export function EscaparateThumbnail({ colors, font, name, logoUrl }: MenuThumbnailProps) {
  return (
    <MenuThumbnailRoot template="escaparate" colors={colors} font={font}>
      <div className="flex items-center gap-1.5 px-2 pt-2.5 pb-2">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura decorativa del logo (fichero público de la API o blob:)
          <img
            src={logoUrl}
            alt=""
            className="pm-logo-plate size-5 shrink-0 object-contain [--pm-logo-plate-pad:0.125rem] [--pm-logo-plate-radius:calc(var(--radius)_-_2px)]"
          />
        ) : null}
        <p className="min-w-0 truncate font-(family-name:--pm-font-heading) text-[12px] leading-tight font-extrabold tracking-tight">
          {name}
        </p>
      </div>

      <div className="grid flex-1 grid-cols-2 content-start gap-1.5 px-2 pb-2">
        {/* Destacada «con foto»: un plato dibujado con tokens bajo el degradado de las fotos. */}
        <div className="relative col-span-2 aspect-[16/10] overflow-hidden rounded-xl bg-muted">
          <span className="absolute top-1/2 left-[62%] size-14 -translate-x-1/2 -translate-y-[60%] rounded-full bg-card shadow-sm" />
          <span className="absolute top-1/2 left-[62%] size-9 -translate-x-1/2 -translate-y-[72%] rounded-full bg-(--pm-primary-soft)" />
          <span className="absolute top-1/2 left-[62%] size-4 -translate-x-1/2 -translate-y-[130%] rounded-full bg-(--pm-primary)" />
          <span className="absolute inset-x-0 bottom-0 h-3/4 bg-linear-to-t from-black/85 via-black/50 to-transparent" />
          <span className="absolute bottom-1.5 left-2 font-(family-name:--pm-font-heading) text-[11px] leading-none font-extrabold text-white">
            Raciones
          </span>
        </div>
        {TILES.map(({ label, tone }) => (
          <div
            key={label}
            className={cn(
              "relative flex aspect-[4/5] items-end overflow-hidden rounded-xl border p-1.5",
              tone === "primary"
                ? "border-(--pm-primary-border) bg-(--pm-primary) text-(--pm-on-primary)"
                : "border-transparent bg-(--pm-primary-soft) text-(--pm-primary-text)",
            )}
          >
            <span className="absolute -top-2 -right-0.5 font-(family-name:--pm-font-heading) text-[44px] leading-none font-black opacity-15">
              {label[0]}
            </span>
            <span className="relative font-(family-name:--pm-font-heading) text-[10px] leading-tight font-extrabold">
              {label}
            </span>
          </div>
        ))}
      </div>
    </MenuThumbnailRoot>
  );
}
