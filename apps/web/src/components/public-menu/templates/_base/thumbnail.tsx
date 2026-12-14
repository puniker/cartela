import { MenuThumbnailRoot } from "../../shared/thumbnail-root";
import type { MenuThumbnailProps } from "../types";
import manifest from "./manifest";

/**
 * Miniatura estática del selector de plantillas (mismos tokens que la carta). Sin islas ni CSS
 * propio de la plantilla: el selector no debe cargarlos.
 */
export function BaseThumbnail({ colors, font, name, logoUrl }: MenuThumbnailProps) {
  return (
    <MenuThumbnailRoot template={manifest.id} colors={colors} font={font}>
      <div className="flex items-center gap-1.5 p-2">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura decorativa del logo (fichero público de la API o blob:)
          <img src={logoUrl} alt="" className="pm-logo-plate size-5 shrink-0 object-contain" />
        ) : null}
        <p className="min-w-0 font-(family-name:--pm-font-heading) text-[11px] leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">
          {name}
        </p>
      </div>
      <div className="flex flex-col gap-1 p-2">
        <p className="font-(family-name:--pm-font-heading) text-[10px] font-semibold tracking-tight">Raciones</p>
        <div className="flex items-baseline justify-between gap-2 border-y py-1">
          <span className="font-(family-name:--pm-font-heading) text-[10px] font-semibold">Croquetas caseras</span>
          <span className="shrink-0 text-[9px] font-medium tabular-nums text-(--pm-accent-text)">8,50 €</span>
        </div>
      </div>
    </MenuThumbnailRoot>
  );
}
