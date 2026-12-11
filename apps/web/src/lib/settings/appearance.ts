import {
  deriveMenuColors,
  normalizeHex,
  normalizeOptionalHex,
  type MenuColorOptions,
  type MenuColors,
  type MenuTemplateId,
} from "@/lib/menu-colors";

export type ColorPreview = {
  /** Color principal normalizado (`#RRGGBB` en mayúsculas o el color por defecto). */
  base: string;
  /** Acento normalizado, o `null` (= automático: el color principal). */
  accent: string | null;
  /** Fondo normalizado, o `null` (= automático: fondos neutros de cada tema). */
  background: string | null;
  colors: MenuColors;
  /** Se ha oscurecido/aclarado la superficie o el texto del color principal para cumplir AA (tema claro). */
  primaryAdjusted: boolean;
  /** Se ha corregido el acento para que se lea como texto (tema claro). */
  accentAdjusted: boolean;
  /** Se ha aclarado u oscurecido el fondo para que el texto llegue a 7:1 (tema claro). */
  backgroundAdjusted: boolean;
  /** Alguno de los tres anteriores (compatibilidad con los consumidores existentes). */
  adjusted: boolean;
};

/**
 * Colores derivados para la vista previa del panel y qué se ha corregido de lo elegido.
 * Se avisa por lo que ocurre en el tema claro (el oscuro siempre adapta los colores: aclara
 * los textos y usa el tinte oscuro del fondo, y eso no es una corrección de lo elegido).
 */
export function getColorPreview(
  hex: string | null | undefined,
  template: MenuTemplateId,
  options: MenuColorOptions = {},
): ColorPreview {
  void template;
  const base = normalizeHex(hex);
  const accent = normalizeOptionalHex(options.accent);
  const background = normalizeOptionalHex(options.background);
  const colors = deriveMenuColors(base, { accent, background });

  const primaryAdjusted = colors.primary !== base || colors.primaryText !== base;
  const accentAdjusted = accent !== null && colors.accentText !== accent;
  const backgroundAdjusted = background !== null && colors.surfaces?.background !== background;
  return {
    base,
    accent,
    background,
    colors,
    primaryAdjusted,
    accentAdjusted,
    backgroundAdjusted,
    adjusted: primaryAdjusted || accentAdjusted || backgroundAdjusted,
  };
}
