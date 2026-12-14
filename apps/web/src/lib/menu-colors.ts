/**
 * Algoritmo de color de la carta (garantiza contraste WCAG AA): color principal y, opcionales,
 * color de acento y color de fondo del negocio, sobre la paleta FIJA de cada plantilla.
 * Especificación: specs/plantillas-carta-v2/spec.md §4 y design/plantillas-carta.md §2.
 * Puro, determinista y sin dependencias. Se usa en el servidor al renderizar la carta pública,
 * en la vista previa y en las miniaturas del panel.
 *
 * La carta no tiene claro ni oscuro: cada plantilla tiene un tono y un fondo propios (su
 * `ground`, en el manifiesto de la plantilla) y se calcula UN solo juego de colores. Con el fondo
 * #FFFFFF salen exactamente los tokens claros de shadcn (src/app/globals.css). Este módulo no
 * conoce plantillas: recibe la paleta base (`getMenuTemplateGround(id)`, lib/public-menu/template.ts).
 */

/** Tono de una plantilla o de una página: texto oscuro sobre fondo claro (`light`) o al revés. */
export type MenuTone = "light" | "dark";

/** Paleta base fija de una plantilla (spec §4.1): tono y fondo `#RRGGBB`. */
export type MenuTemplateGround = { readonly tone: MenuTone; readonly background: string };

/** Fondos y textos de la página de la carta (sustituyen a los tokens de shadcn en la raíz). */
export interface MenuSurfaceSet {
  /** Página (`--background`). */
  background: string;
  /** Texto (`--foreground`, `--card-foreground`): #0A0A0A o #FAFAFA. >= 7:1 con la página. */
  foreground: string;
  /** Tarjetas (`--card`). */
  card: string;
  /** Superficies secundarias (`--muted`, `--accent`). */
  muted: string;
  /** Texto secundario (`--muted-foreground`) y anillo de foco. >= 4.5:1 contra página, card y muted. */
  mutedForeground: string;
  /** Bordes decorativos (`--border`); nunca lleva texto. */
  border: string;
}

/** Colores de la carta: un solo juego, ya derivado con la paleta de la plantilla. */
export interface MenuColors {
  /** Color de superficie (chip activo, franja). Nunca tiene menos de 4.5:1 con onPrimary. */
  primary: string;
  /** Texto e iconos sobre `primary`: blanco o tinta (#0A0A0A). */
  onPrimary: string;
  /** Color principal apto para texto, iconos y bordes sobre página, card y muted (>= 4.5:1). */
  primaryText: string;
  /** Tinte suave del principal para fondos. */
  primarySoft: string;
  /** Borde para `primary` cuando se confunde con la página (< 3:1); si no, "transparent". */
  primaryBorder: string;
  /**
   * Acento para texto, iconos y bordes sobre página, card y muted (>= 4.5:1; no sobre
   * `primarySoft`: ahí va `primaryText`). Sin acento propio (`accent_color` nulo) es igual a
   * `primaryText`.
   */
  accentText: string;
  /** El negocio ha elegido un color de acento (algunas plantillas solo colorean el precio entonces). */
  hasCustomAccent: boolean;
  /** Página, card, muted, textos y borde efectivos (siempre: los de la plantilla o del fondo elegido). */
  surfaces: MenuSurfaceSet;
  /**
   * Tono efectivo de la página. Es el de la plantilla salvo que el negocio elija un fondo
   * oscuro en una plantilla clara. Decide `data-theme-scope`, la placa del logo y `color-scheme`.
   */
  tone: MenuTone;
}

/** Colores opcionales del negocio. `null`/`undefined` o no válido = automático. */
export interface MenuColorChoices {
  accent?: string | null;
  background?: string | null;
}

/** Opciones de `deriveMenuColors`: la paleta base de la plantilla (obligatoria) y los colores opcionales. */
export type MenuColorOptions = { ground: MenuTemplateGround } & MenuColorChoices;

export const DEFAULT_PRIMARY = "#1F4E79";
const WHITE = "#FFFFFF";
const BLACK = "#000000";
/** `--foreground` del tema claro de shadcn (oklch(0.145 0 0)); texto oscuro sobre superficies claras. */
export const MENU_INK = "#0A0A0A";
/** `--foreground` del tema oscuro de shadcn (oklch(0.985 0 0)); texto claro sobre superficies oscuras. */
export const MENU_INK_DARK = "#FAFAFA";
/** `--background` del tema oscuro de shadcn: destino del tinte oscuro de un fondo elegido. */
const SHADCN_DARK_PAGE = "#0A0A0A";

/**
 * Tokens claros de shadcn (globals.css) como superficies: la paleta de las plantillas con
 * fondo #FFFFFF sin fondo elegido. `muted-foreground` oklch(0.535 0 0) y `border`
 * oklch(0.922 0 0) en sRGB; así las plantillas de fondo blanco se ven igual que antes.
 */
export const SHADCN_LIGHT_SURFACES: Readonly<MenuSurfaceSet> = {
  background: WHITE,
  foreground: MENU_INK,
  card: WHITE,
  muted: "#F5F5F5",
  mutedForeground: "#6D6D6D",
  border: "#E5E5E5",
};

const AA_TEXT = 4.5;
const AA_UI = 3;
const STEP = 0.05;

/** Contraste mínimo del texto principal sobre un fondo personalizado (margen sobre AA). */
const BG_TEXT = 7;
/** En una plantilla oscura, un fondo elegido con al menos este contraste con #FAFAFA se usa tal cual. */
const DARK_BG_MIN = 12;
/** Tinte oscuro: mezcla del fondo elegido hacia la página oscura de shadcn. */
const DARK_TINT = 0.88;
/** Borde decorativo con fondo derivado. */
const BORDER_MIN = 1.5;
/*
 * Coeficientes de card y muted derivados. Con página #FFFFFF (claro) o #0A0A0A (oscuro)
 * reproducen exactamente los tokens de shadcn: card #FFFFFF / muted #F5F5F5 y
 * card #171717 / muted #262626.
 */
const LIGHT_CARD_TO_WHITE = 0.5;
const LIGHT_MUTED_TO_BLACK = 0.04;
const DARK_CARD_TO_WHITE = 0.055;
const DARK_MUTED_TO_WHITE = 0.115;

// ---------- utilidades de color (sRGB, WCAG 2.x) ----------

export function normalizeHex(input: string | null | undefined): string {
  return normalizeOptionalHex(input) ?? DEFAULT_PRIMARY;
}

/** `#RRGGBB` en mayúsculas, o `null` si no hay color o no es válido (= automático). */
export function normalizeOptionalHex(input: string | null | undefined): string | null {
  if (!input) return null;
  const v = input.trim();
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : null;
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

/** Blanco tiene más contraste que negro sobre `hex` (para iconos sobre una muestra de color). */
export function prefersWhiteText(hex: string): boolean {
  return contrastRatio(hex, WHITE) >= contrastRatio(hex, BLACK);
}

/** Mezcla lineal en sRGB: t = 0 devuelve `a`, t = 1 devuelve `b`. */
export function mix(a: string, b: string, t: number): string {
  const A = toRgb(a);
  const B = toRgb(b);
  return toHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

/**
 * Lleva `color` hacia `target` en pasos del 5 % hasta cumplir `minRatio` contra todos los fondos.
 * Si no lo consigue, devuelve `fallback` (la tinta de la página).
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
  // Tonos medios: ni blanco ni tinta llegan a 4.5:1. En una plantilla clara se oscurece la
  // superficie (texto blanco); en una oscura se aclara (texto tinta), para que no se pierda.
  if (best(primary) < AA_TEXT) {
    const textColor = shiftTowards === BLACK ? WHITE : MENU_INK;
    primary = adjustUntil(primary, shiftTowards, [textColor], AA_TEXT, shiftTowards);
  }
  const onPrimary = contrastRatio(primary, WHITE) >= contrastRatio(primary, MENU_INK) ? WHITE : MENU_INK;
  return { primary, onPrimary };
}

/** Página efectiva: color, fondos con texto (página, card y muted), tinta y superficies. */
interface Ground {
  page: string;
  backgrounds: readonly string[];
  /** Texto principal; alternativa si un color no llega a AA. */
  ink: string;
  surfaces: MenuSurfaceSet;
}

/** La tinta (#0A0A0A o #FAFAFA) con más contraste sobre `bg`. */
function bestInk(bg: string): string {
  return contrastRatio(bg, MENU_INK) >= contrastRatio(bg, MENU_INK_DARK) ? MENU_INK : MENU_INK_DARK;
}

/** Fondo elegido en una plantilla clara: tal cual; si el texto no llega a 7:1, hacia el extremo más cercano. */
function lightPage(bg: string): { page: string; ink: string } {
  const ink = bestInk(bg);
  if (contrastRatio(bg, ink) >= BG_TEXT) return { page: bg, ink };
  // Texto oscuro → el fondo es claro y se aclara; texto claro → se oscurece.
  const target = ink === MENU_INK ? WHITE : BLACK;
  return { page: adjustUntil(bg, target, [ink], BG_TEXT, target), ink };
}

/** Fondo elegido en una plantilla oscura: tal cual si ya es oscuro; si no, su tinte oscuro. Texto #FAFAFA. */
function darkPage(bg: string): { page: string; ink: string } {
  let page = contrastRatio(bg, MENU_INK_DARK) >= DARK_BG_MIN ? bg : mix(bg, SHADCN_DARK_PAGE, DARK_TINT);
  // Red de seguridad (el tinte del 88 % ya deja más de 14:1 con cualquier color).
  if (contrastRatio(page, MENU_INK_DARK) < BG_TEXT) page = adjustUntil(page, BLACK, [MENU_INK_DARK], BG_TEXT, BLACK);
  return { page, ink: MENU_INK_DARK };
}

/** Card, muted, texto secundario y borde a partir de la página y su tinta. */
function deriveSurfaces(page: string, ink: string): MenuSurfaceSet {
  const lightSurface = ink === MENU_INK;
  // Claro: tarjetas más claras y muted algo más oscuro. Oscuro: las dos más claras (como shadcn).
  const card = lightSurface ? mix(page, WHITE, LIGHT_CARD_TO_WHITE) : mix(page, WHITE, DARK_CARD_TO_WHITE);
  const muted = lightSurface ? mix(page, BLACK, LIGHT_MUTED_TO_BLACK) : mix(page, WHITE, DARK_MUTED_TO_WHITE);
  const backgrounds = [page, card, muted];

  // Texto secundario: la tinta mezclada hacia la página lo más posible sin bajar de 4.5:1.
  let mutedForeground = ink;
  for (let i = 0; i <= 9; i++) {
    const candidate = mix(ink, page, 0.45 - i * STEP);
    if (backgrounds.every((bg) => contrastRatio(candidate, bg) >= AA_TEXT)) {
      mutedForeground = candidate;
      break;
    }
  }

  // Borde decorativo: la página mezclada hacia la tinta hasta 1.5:1 con página y card.
  let border = mix(page, ink, 0.5);
  for (let i = 0; i <= 8; i++) {
    const candidate = mix(page, ink, 0.1 + i * STEP);
    if (contrastRatio(candidate, page) >= BORDER_MIN && contrastRatio(candidate, card) >= BORDER_MIN) {
      border = candidate;
      break;
    }
  }

  return { background: page, foreground: ink, card, muted, mutedForeground, border };
}

function groundOf(surfaces: MenuSurfaceSet): Ground {
  return {
    page: surfaces.background,
    backgrounds: [surfaces.background, surfaces.card, surfaces.muted],
    ink: surfaces.foreground,
    surfaces,
  };
}

/** Paleta fija de una plantilla (sin fondo elegido): los tokens de shadcn con #FFFFFF; si no, derivada. */
function templateGround(background: string): Ground {
  if (background === WHITE) return groundOf({ ...SHADCN_LIGHT_SURFACES });
  return groundOf(deriveSurfaces(background, bestInk(background)));
}

/** Paletas base ya calculadas, por valor (tono + fondo): son pocas y constantes. */
const TEMPLATE_GROUND_CACHE = new Map<string, Ground>();

function cachedTemplateGround(tone: MenuTone, background: string): Ground {
  const key = `${tone}${background}`;
  let ground = TEMPLATE_GROUND_CACHE.get(key);
  if (!ground) {
    ground = templateGround(background);
    TEMPLATE_GROUND_CACHE.set(key, ground);
  }
  return ground;
}

/**
 * Colores del principal y del acento sobre una página. `surfaceShift` es hacia dónde se corrige
 * la superficie `primary` (negro en una plantilla clara, blanco en una oscura, como el tema de
 * antes); los textos se corrigen alejándose de la página (hacia negro con tinta oscura, hacia
 * blanco con tinta clara).
 */
function deriveSet(
  base: string,
  accent: string | null,
  ground: Ground,
  surfaceShift: typeof BLACK | typeof WHITE,
  softAmount: number,
): MenuColors {
  const { primary, onPrimary } = surface(base, surfaceShift);
  const textShift = ground.ink === MENU_INK ? BLACK : WHITE;
  // Texto legible sobre página, card, muted y su propio tinte suave. Para el principal ese tinte
  // es `primarySoft`; el acento NO se comprueba contra `primarySoft` (no va sobre él).
  const toText = (color: string) => {
    const soft = mix(color, ground.page, softAmount);
    return adjustUntil(color, textShift, [...ground.backgrounds, soft], AA_TEXT, ground.ink);
  };
  const primarySoft = mix(base, ground.page, softAmount);
  const primaryText = toText(base);
  const primaryBorder = contrastRatio(primary, ground.page) < AA_UI ? primaryText : "transparent";
  return {
    primary,
    onPrimary,
    primaryText,
    primarySoft,
    primaryBorder,
    accentText: accent ? toText(accent) : primaryText,
    hasCustomAccent: accent !== null,
    surfaces: ground.surfaces,
    tone: ground.ink === MENU_INK_DARK ? "dark" : "light",
  };
}

/**
 * Colores del negocio para la carta con la paleta base `ground` de la plantilla (spec §4.2):
 * - sin fondo elegido, la página es `ground.background`;
 * - con fondo en una plantilla clara, `lightPage(fondo)` (puede quedar oscura);
 * - con fondo en una plantilla oscura, `darkPage(fondo)`: la plantilla sigue siendo oscura.
 * Un `ground.background` no válido se trata como #FFFFFF (la red; los manifiestos se prueban).
 */
export function deriveMenuColors(input: string | null | undefined, options: MenuColorOptions): MenuColors {
  const base = normalizeHex(input);
  const accent = normalizeOptionalHex(options.accent);
  const background = normalizeOptionalHex(options.background);
  const darkTemplate = options.ground.tone === "dark";

  let ground = cachedTemplateGround(darkTemplate ? "dark" : "light", normalizeOptionalHex(options.ground.background) ?? WHITE);
  if (background) {
    const { page, ink } = darkTemplate ? darkPage(background) : lightPage(background);
    ground = groundOf(deriveSurfaces(page, ink));
  }
  return darkTemplate ? deriveSet(base, accent, ground, WHITE, 0.8) : deriveSet(base, accent, ground, BLACK, 0.9);
}

/**
 * Variables CSS para el atributo `style` de la raíz de la carta (y de las miniaturas).
 * `public-menu/menu-colors.css` las pasa a `--pm-*` y a los tokens de shadcn.
 * `--menu-accent-text` solo con acento elegido (si no, el CSS cae a `--menu-primary-text`).
 */
export function menuColorStyle(colors: MenuColors): Record<string, string> {
  const s = colors.surfaces;
  return {
    "--menu-primary": colors.primary,
    "--menu-on-primary": colors.onPrimary,
    "--menu-primary-text": colors.primaryText,
    "--menu-primary-soft": colors.primarySoft,
    "--menu-primary-border": colors.primaryBorder,
    ...(colors.hasCustomAccent ? { "--menu-accent-text": colors.accentText } : {}),
    "--menu-bg": s.background,
    "--menu-fg": s.foreground,
    "--menu-card": s.card,
    "--menu-muted": s.muted,
    "--menu-muted-fg": s.mutedForeground,
    "--menu-border": s.border,
  };
}

/**
 * Atributos de la raíz de la carta (y de las miniaturas), complemento de `menuColorStyle`:
 * `data-menu-colors` activa menu-colors.css y `data-theme-scope` fuerza el tono de la página
 * (tokens de ese tono en globals.css), sea cual sea el tema del dispositivo.
 */
export function menuColorAttributes(colors: MenuColors): {
  "data-menu-colors": "";
  "data-theme-scope": MenuTone;
} {
  return { "data-menu-colors": "", "data-theme-scope": colors.tone };
}

/**
 * Clave del CSS del `<body>` (tono + página). Va en `data-menu-body` de la raíz y en el `href`
 * del `<style>` (React deduplica por `href`): un `<style>` por combinación.
 */
export function menuBodyKey(colors: MenuColors): string {
  return `${colors.tone}-${colors.surfaces.background.slice(1)}`;
}

/**
 * CSS de `<html>` y `<body>` para la carta: `color-scheme` del tono (con `!important`, gana al
 * `color-scheme: light` de :root en globals.css) y el fondo de la página (lo que se ve al estirar el
 * scroll). Solo aplica mientras está en el documento la raíz con su `data-menu-body`: los
 * `<style>` que React deja en el <head> al cambiar de colores (vista previa) no interfieren.
 * Solo contiene colores `#RRGGBB` calculados aquí (sin datos del usuario sin normalizar).
 */
export function menuBodyCss(colors: MenuColors): string {
  const when = `:has([data-menu-body="${menuBodyKey(colors)}"])`;
  return `html${when}{color-scheme:${colors.tone}!important}body${when}{background-color:${colors.surfaces.background}}`;
}
