import { MenuThumbnailRoot } from "../../shared/thumbnail-root";
import type { MenuThumbnailProps } from "../types";
import manifest from "./manifest";

/**
 * Miniatura estática de Noche (como la de Diseño S1V8xA): fondo oscuro fijo, el nombre del local
 * con la display de la plantilla, un bloque de «foto» y el índice de categorías con viñetas del
 * color del local. Sin islas ni CSS propio.
 */
export function NocheThumbnail({ colors, font, name, logoUrl }: MenuThumbnailProps) {
  return (
    <MenuThumbnailRoot
      template={manifest.id}
      colors={colors}
      font={font}
      className="gap-2 px-2.5 pt-2.5 [--pm-font-display:var(--font-big-shoulders)]"
    >
      <div className="flex items-center gap-1.5">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura decorativa del logo (fichero público de la API o blob:)
          <img src={logoUrl} alt="" className="pm-logo-plate size-5 shrink-0 object-contain [--pm-logo-plate-pad:0.125rem]" />
        ) : (
          <span className="size-2 shrink-0 rounded-full bg-(--pm-primary-text)" />
        )}
        <p className="min-w-0 truncate font-(family-name:--pm-font-heading) text-[13px] leading-tight font-extrabold tracking-wide uppercase">
          {name}
        </p>
      </div>
      {/* «Foto» de portada: degradado del color del local hacia la página. */}
      <div className="h-11 shrink-0 rounded-md bg-linear-to-br from-(--pm-primary)/60 via-card to-card" />
      <div className="flex flex-col gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-1.5">
            <span className="size-2 shrink-0 rounded-[2px] bg-(--pm-primary-text)" />
            <span className="h-1.5 flex-1 rounded-full bg-foreground/85" />
          </div>
        ))}
      </div>
    </MenuThumbnailRoot>
  );
}
