import {
  deriveMenuColors,
  normalizeHex,
  normalizeOptionalHex,
  type MenuColorChoices,
  type MenuColors,
  type MenuTemplateGround,
} from "@/lib/menu-colors";
import { getMenuTemplateGround, type MenuTemplateId } from "@/lib/public-menu/template";

export type ColorPreview = {
  /** Color principal normalizado (`#RRGGBB` en mayúsculas o el color por defecto). */
  base: string;
  /** Acento normalizado, o `null` (= automático: el color principal). */
  accent: string | null;
  /** Fondo normalizado, o `null` (= automático: el fondo de la plantilla). */
  background: string | null;
  /** Colores derivados con la paleta de la plantilla. */
  colors: MenuColors;
  /** Se ha oscurecido/aclarado la superficie o el texto del color principal para cumplir AA. */
  primaryAdjusted: boolean;
  /** Se ha corregido el acento para que se lea como texto. */
  accentAdjusted: boolean;
  /** Plantilla clara: se ha aclarado u oscurecido el fondo para que el texto llegue a 7:1. */
  backgroundAdjusted: boolean;
  /** Plantilla oscura: se usa una versión oscura del fondo elegido para que la plantilla siga oscura. */
  backgroundToned: boolean;
  /** Alguno de los ajustes anteriores. */
  adjusted: boolean;
};

/**
 * Colores derivados para el panel con la plantilla del borrador y qué se ha cambiado de lo
 * elegido. El panel explica cada caso con su propio texto (`backgroundToned` no es una
 * corrección de contraste: es el tono fijo de la plantilla).
 */
export function getColorPreview(
  hex: string | null | undefined,
  template: MenuTemplateId,
  options: MenuColorChoices = {},
): ColorPreview {
  return colorPreviewForGround(hex, getMenuTemplateGround(template), options);
}

/** `getColorPreview` con la paleta base ya resuelta (no depende de qué plantillas hay). */
export function colorPreviewForGround(
  hex: string | null | undefined,
  ground: MenuTemplateGround,
  options: MenuColorChoices = {},
): ColorPreview {
  const base = normalizeHex(hex);
  const accent = normalizeOptionalHex(options.accent);
  const background = normalizeOptionalHex(options.background);
  const colors = deriveMenuColors(base, { ground, accent, background });

  const primaryAdjusted = colors.primary !== base || colors.primaryText !== base;
  const accentAdjusted = accent !== null && colors.accentText !== accent;
  const backgroundChanged = background !== null && colors.surfaces.background !== background;
  const darkTemplate = ground.tone === "dark";
  const backgroundAdjusted = backgroundChanged && !darkTemplate;
  const backgroundToned = backgroundChanged && darkTemplate;
  return {
    base,
    accent,
    background,
    colors,
    primaryAdjusted,
    accentAdjusted,
    backgroundAdjusted,
    backgroundToned,
    adjusted: primaryAdjusted || accentAdjusted || backgroundAdjusted || backgroundToned,
  };
}
