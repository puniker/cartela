/**
 * Algoritmo de color principal de la carta (garantiza contraste WCAG AA en claro y en oscuro).
 * Especificación: design/plantillas-carta.md, sección 2, y specs/rediseno-shadcn/spec.md.
 * Referencia de implementación; la copia en uso es src/lib/menu-colors.ts (puro, determinista y sin dependencias).
 * Se usa en el servidor al renderizar la carta pública y en el panel para la vista previa.
 *
 * Los fondos son los tokens neutral de shadcn (src/app/globals.css), iguales en las tres
 * plantillas: claro `background`/`card` #FFFFFF y `muted` #F5F5F5; oscuro `background`
 * #0A0A0A, `card` #171717 y `muted` #262626.
 */

export type MenuTemplateId = "clasica" | "moderna" | "minimal";

/** Colores derivados para un tema. */
export interface MenuColorSet {
  /** Color de superficie (chip activo, franja). Nunca tiene menos de 4.5:1 con onPrimary. */
  primary: string;
  /** Texto e iconos sobre `primary`: blanco o el foreground del tema claro. */
  onPrimary: string;
  /** Color principal apto para texto, iconos y bordes sobre los fondos del tema (>= 4.5:1). */
  primaryText: string;
  /** Tinte suave del principal para fondos. */
  primarySoft: string;
  /** Borde para `primary` cuando se confunde con el fondo de la página (< 3:1); si no, "transparent". */
  primaryBorder: string;
}

/** Tema claro en la raíz (compatibilidad con el panel) y tema oscuro en `dark`. */
export interface MenuColors extends MenuColorSet {
  dark: MenuColorSet;
}

export const DEFAULT_PRIMARY = "#1F4E79";
const WHITE = "#FFFFFF";
const BLACK = "#000000";
/** `--foreground` del tema claro (oklch(0.145 0 0)); texto oscuro sobre superficies claras. */
export const MENU_INK = "#0A0A0A";
/** `--foreground` del tema oscuro (oklch(0.985 0 0)). */
export const MENU_INK_DARK = "#FAFAFA";

/** Fondos sobre los que puede ir texto en primaryText (background, card y muted de cada tema). */
export const LIGHT_BACKGROUNDS = ["#FFFFFF", "#F5F5F5"] as const;
export const DARK_BACKGROUNDS = ["#0A0A0A", "#171717", "#262626"] as const;
/** Fondo de página de cada tema (para decidir si hace falta borde en las superficies). */
export const LIGHT_PAGE = "#FFFFFF";
export const DARK_PAGE = "#0A0A0A";

/**
 * Fondos claros por plantilla. Con los tokens de shadcn son los mismos en las tres;
 * se mantiene la forma por compatibilidad.
 */
export const TEMPLATE_BACKGROUNDS: Record<MenuTemplateId, string[]> = {
  clasica: [...LIGHT_BACKGROUNDS],
  moderna: [...LIGHT_BACKGROUNDS],
  minimal: [...LIGHT_BACKGROUNDS],
};

const AA_TEXT = 4.5;
const AA_UI = 3;
const STEP = 0.05;

// ---------- utilidades de color (sRGB, WCAG 2.x) ----------

export function normalizeHex(input: string | null | undefined): string {
  if (!input) return DEFAULT_PRIMARY;
  const v = input.trim();
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : DEFAULT_PRIMARY;
}

function toRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]): string {
  return (
    "#" +
    [r, g, b]
      .map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function relativeLuminance(hex: string): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = toRgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Mezcla lineal en sRGB: t = 0 devuelve `a`, t = 1 devuelve `b`. */
export function mix(a: string, b: string, t: number): string {
  const A = toRgb(a);
  const B = toRgb(b);
  return toHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

/**
 * Lleva `color` hacia `target` en pasos del 5 % hasta cumplir `minRatio` contra todos los fondos.
 * Si no lo consigue, devuelve `fallback` (el foreground del tema).
 */
function adjustUntil(
  color: string,
  target: string,
  backgrounds: readonly string[],
  minRatio: number,
  fallback: string,
): string {
  for (let i = 0; i <= 20; i++) {
    const candidate = mix(color, target, i * STEP);
    if (backgrounds.every((bg) => contrastRatio(candidate, bg) >= minRatio)) return candidate;
  }
  return fallback;
}

// ---------- algoritmo ----------

/** Superficie + texto sobre ella: blanco o tinta, el que más contraste dé. */
function surface(base: string, shiftTowards: string): { primary: string; onPrimary: string } {
  const best = (c: string) => Math.max(contrastRatio(c, WHITE), contrastRatio(c, MENU_INK));
  let primary = base;
  // Tonos medios: ni blanco ni tinta llegan a 4.5:1. En claro se oscurece la superficie
  // (texto blanco); en oscuro se aclara (texto tinta), para que no se pierda en el fondo.
  if (best(primary) < AA_TEXT) {
    const textColor = shiftTowards === BLACK ? WHITE : MENU_INK;
    primary = adjustUntil(primary, shiftTowards, [textColor], AA_TEXT, shiftTowards);
  }
  const onPrimary = contrastRatio(primary, WHITE) >= contrastRatio(primary, MENU_INK) ? WHITE : MENU_INK;
  return { primary, onPrimary };
}

function deriveLight(base: string): MenuColorSet {
  const { primary, onPrimary } = surface(base, BLACK);
  const primarySoft = mix(base, WHITE, 0.9);
  const primaryText = adjustUntil(base, BLACK, [...LIGHT_BACKGROUNDS, primarySoft], AA_TEXT, MENU_INK);
  const primaryBorder = contrastRatio(primary, LIGHT_PAGE) < AA_UI ? primaryText : "transparent";
  return { primary, onPrimary, primaryText, primarySoft, primaryBorder };
}

function deriveDark(base: string): MenuColorSet {
  const { primary, onPrimary } = surface(base, WHITE);
  const primarySoft = mix(base, DARK_PAGE, 0.8);
  const primaryText = adjustUntil(base, WHITE, [...DARK_BACKGROUNDS, primarySoft], AA_TEXT, MENU_INK_DARK);
  const primaryBorder = contrastRatio(primary, DARK_PAGE) < AA_UI ? primaryText : "transparent";
  return { primary, onPrimary, primaryText, primarySoft, primaryBorder };
}

/**
 * Colores del negocio para la carta en los dos temas. `template` se mantiene por
 * compatibilidad: con los tokens de shadcn las tres plantillas comparten fondos.
 */
export function deriveMenuColors(input: string | null | undefined, template?: MenuTemplateId): MenuColors {
  void template;
  const base = normalizeHex(input);
  return { ...deriveLight(base), dark: deriveDark(base) };
}

/**
 * Variables CSS listas para el atributo `style` del contenedor raíz de la carta (y de la
 * vista previa del panel). `public-menu/menu-colors.css` elige las de cada tema con `.dark`.
 */
export function menuColorStyle(colors: MenuColors): Record<string, string> {
  const { dark } = colors;
  return {
    "--menu-primary": colors.primary,
    "--menu-on-primary": colors.onPrimary,
    "--menu-primary-text": colors.primaryText,
    "--menu-primary-soft": colors.primarySoft,
    "--menu-primary-border": colors.primaryBorder,
    "--menu-primary-dark": dark.primary,
    "--menu-on-primary-dark": dark.onPrimary,
    "--menu-primary-text-dark": dark.primaryText,
    "--menu-primary-soft-dark": dark.primarySoft,
    "--menu-primary-border-dark": dark.primaryBorder,
  };
}
