import { MenuThumbnailRoot } from "../../shared/thumbnail-root";
import type { MenuThumbnailProps } from "../types";
import manifest from "./manifest";

/** Tarjetas de la maqueta: la «foto» con el color del local o con su tinte. */
const CARDS = ["soft", "primary", "primary", "soft"] as const;

/**
 * Miniatura estática de Mañana (como la de Diseño S1V8xA): fondo salvia, el nombre del local con
 * su letra y una rejilla de 2 × 2 tarjetas. Sin islas ni CSS propio.
 */
export function MananaThumbnail({ colors, font, name, logoUrl }: MenuThumbnailProps) {
  return (
    <MenuThumbnailRoot template={manifest.id} colors={colors} font={font} className="gap-2 px-2.5 pt-2.5">
      <div className="flex items-center gap-1.5">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura decorativa del logo (fichero público de la API o blob:)
          <img src={logoUrl} alt="" className="pm-logo-plate size-5 shrink-0 rounded-full object-contain" />
        ) : (
          <span className="size-4 shrink-0 rounded-full bg-(--pm-primary)" />
        )}
        <p className="min-w-0 truncate font-(family-name:--pm-font-heading) text-[13px] leading-tight font-extrabold">{name}</p>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {CARDS.map((photo, i) => (
          <div key={i} className="overflow-hidden rounded-md border border-foreground/[0.08] bg-card">
            <div className={photo === "primary" ? "h-6 bg-(--pm-primary)" : "h-6 bg-(--pm-primary-soft)"} />
            <div className="flex flex-col gap-1 p-1">
              <span className="h-1 w-3/4 rounded-full bg-foreground" />
              <span className="h-1 w-1/3 rounded-full bg-muted-foreground/60" />
            </div>
          </div>
        ))}
      </div>
    </MenuThumbnailRoot>
  );
}
