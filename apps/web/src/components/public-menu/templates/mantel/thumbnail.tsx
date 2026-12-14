import { MenuThumbnailRoot } from "../../shared/thumbnail-root";
import type { MenuThumbnailProps } from "../types";
import manifest from "./manifest";

/** Filas de plato de la maqueta: la foto pequeña a la derecha, con el color del local o su tinte. */
const ROWS = ["soft", "primary", "soft"] as const;

/**
 * Miniatura estática de Mantel para el selector de plantillas (como la de Diseño S1V8xA): el
 * nombre del local con su letra, la pestaña activa subrayada con el acento y tres platos en lista
 * con la foto pequeña a la derecha. Mismos tokens que la carta; sin islas ni CSS propio.
 */
export function MantelThumbnail({ colors, font, name, logoUrl }: MenuThumbnailProps) {
  return (
    <MenuThumbnailRoot template={manifest.id} colors={colors} font={font} className="gap-2 px-3 pt-2.5">
      <div className="flex items-center gap-1.5">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura decorativa del logo (fichero público de la API o blob:)
          <img src={logoUrl} alt="" className="pm-logo-plate size-5 shrink-0 object-contain" />
        ) : null}
        <p className="min-w-0 truncate font-(family-name:--pm-font-heading) text-[13px] leading-tight font-semibold">{name}</p>
      </div>
      <div className="flex gap-2 border-b">
        <span className="h-1 w-8 translate-y-px rounded-full bg-(--pm-accent-text)" />
        <span className="h-1 w-6 rounded-full bg-muted" />
        <span className="h-1 w-7 rounded-full bg-muted" />
      </div>
      <div className="flex flex-col gap-2">
        {ROWS.map((photo, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-1">
                <span className="h-1.5 w-1/2 rounded-full bg-foreground" />
                <span className="h-px flex-1 border-b border-dotted border-foreground/40" />
                <span className="h-1.5 w-3 rounded-full bg-foreground" />
              </div>
              <span className="h-1 w-2/3 rounded-full bg-muted-foreground/50" />
            </div>
            <span
              className={
                photo === "primary"
                  ? "size-5 shrink-0 rounded-[4px] bg-(--pm-primary)"
                  : "size-5 shrink-0 rounded-[4px] bg-(--pm-primary-soft)"
              }
            />
          </div>
        ))}
      </div>
    </MenuThumbnailRoot>
  );
}
