/**
 * Algoritmo de color de la carta (garantiza contraste WCAG AA en claro y en oscuro): color
 * principal y, opcionales, color de acento y color de fondo del negocio.
 * Especificación: design/plantillas-carta.md, sección 2, y specs/diseno-carta/spec.md §6.
 * Parte de design/reference/menu-colors.ts (color principal), ampliado con acento y fondo
 * (plantillas-carta.md §2.5). Puro, determinista y sin dependencias.
 * Se usa en el servidor al renderizar la carta pública y en el panel para la vista previa.
 *
 * Sin fondo personalizado, los fondos son los tokens neutral de shadcn (src/app/globals.css),
 * iguales en las tres plantillas: claro `background`/`card` #FFFFFF y `muted` #F5F5F5; oscuro
 * `background` #0A0A0A, `card` #171717 y `muted` #262626. Con fondo personalizado se derivan
 * (por tema) página, texto, card, muted, texto secundario y borde (`MenuSurfaceSet`).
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
  /**
   * Acento para texto, iconos y bordes sobre los fondos del tema (>= 4.5:1). Sin acento
   * propio (`accent_color` nulo) es igual a `primaryText`.
   */
  accentText: string;
  /** El negocio ha elegido un color de acento (el precio de Clásica y Minimal solo lo usa entonces). */
  hasCustomAccent: boolean;
  /** Fondos y textos derivados del fondo personalizado; `null` = tokens de shadcn (sin fondo propio). */
  surfaces: MenuSurfaceSet | null;
  /**
   * La página efectiva es oscura (texto claro). Siempre en el tema oscuro; en el claro, solo con
   * un fondo oscuro elegido. Decide la placa blanca del logo y los tokens no sustituidos (`warning`...).
   */
  pageIsDark: boolean;
}

/** Fondos y textos de un tema con fondo personalizado (sustituyen a los tokens de shadcn en la carta). */
export interface MenuSurfaceSet {
  /** Página (`--background`). En claro, el color elegido salvo ajuste; en oscuro, él mismo o su tinte oscuro. */
  background: string;
  /** Texto (`--foreground`, `--card-foreground`): #0A0A0A o #FAFAFA. >= 7:1 con la página. */
  foreground: string;
  /** Tarjetas (`--card`). */
  card: string;
  /** Superficies secundarias (`--muted`, `--accent`). */
  muted: string;
  /** Texto secundario (`--muted-foreground`). >= 4.5:1 contra página, card y muted. */
  mutedForeground: string;
  /** Bordes decorativos (`--border`). >= 1.5:1 contra página y card; nunca lleva texto. */
  border: string;
}

/** Colores opcionales del negocio. `null`/`undefined` o no válido = automático. */
export interface MenuColorOptions {
  accent?: string | null;
  background?: string | null;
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

/** Contraste mínimo del texto principal sobre un fondo personalizado (margen sobre AA). */
const BG_TEXT = 7;
/** En oscuro, un fondo elegido con al menos este contraste con #FAFAFA se usa tal cual. */
const DARK_BG_MIN = 12;
/** Tinte oscuro: mezcla del fondo elegido hacia la página oscura de shadcn. */
const DARK_TINT = 0.88;
/** Borde decorativo con fondo personalizado. */
const BORDER_MIN = 1.5;
/*
 * Coeficientes de card y muted con fondo personalizado. Con página #FFFFFF (claro) o #0A0A0A
 * (oscuro) reproducen exactamente los tokens de shadcn: card #FFFFFF / muted #F5F5F5 y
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

/** Fondos efectivos de un tema: página, todos los fondos con texto y la tinta del texto. */
interface ThemeGround {
  page: string;
  /** Página, card y muted (los fondos sobre los que puede ir texto en el color del negocio). */
  backgrounds: readonly string[];
  /** Texto principal del tema; alternativa si un color no llega a AA. */
  ink: string;
  surfaces: MenuSurfaceSet | null;
}

const LIGHT_GROUND: ThemeGround = { page: LIGHT_PAGE, backgrounds: LIGHT_BACKGROUNDS, ink: MENU_INK, surfaces: null };
const DARK_GROUND: ThemeGround = { page: DARK_PAGE, backgrounds: DARK_BACKGROUNDS, ink: MENU_INK_DARK, surfaces: null };

/** La tinta (#0A0A0A o #FAFAFA) con más contraste sobre `bg`. */
function bestInk(bg: string): string {
  return contrastRatio(bg, MENU_INK) >= contrastRatio(bg, MENU_INK_DARK) ? MENU_INK : MENU_INK_DARK;
}

/** Página clara: el color elegido; si el texto no llega a 7:1, se lleva hacia el extremo más cercano. */
function lightPage(bg: string): { page: string; ink: string } {
  const ink = bestInk(bg);
  if (contrastRatio(bg, ink) >= BG_TEXT) return { page: bg, ink };
  // Texto oscuro → el fondo es claro y se aclara; texto claro → se oscurece.
  const target = ink === MENU_INK ? WHITE : BLACK;
  return { page: adjustUntil(bg, target, [ink], BG_TEXT, target), ink };
}

/** Página oscura: el color elegido si ya es oscuro; si no, su tinte oscuro. Texto #FAFAFA. */
function darkPage(bg: string): { page: string; ink: string } {
  let page = contrastRatio(bg, MENU_INK_DARK) >= DARK_BG_MIN ? bg : mix(bg, DARK_PAGE, DARK_TINT);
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

function customGround({ page, ink }: { page: string; ink: string }): ThemeGround {
  const surfaces = deriveSurfaces(page, ink);
  return { page, backgrounds: [page, surfaces.card, surfaces.muted], ink, surfaces };
}

/**
 * Colores de un tema. `surfaceShift` es hacia dónde se corrige la superficie `primary`
 * (negro en claro, blanco en oscuro); los textos se corrigen alejándose de la página
 * (hacia negro con tinta oscura, hacia blanco con tinta clara).
 */
function deriveSet(
  base: string,
  accent: string | null,
  ground: ThemeGround,
  surfaceShift: typeof BLACK | typeof WHITE,
  softAmount: number,
): MenuColorSet {
  const { primary, onPrimary } = surface(base, surfaceShift);
  const textShift = ground.ink === MENU_INK ? BLACK : WHITE;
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
    pageIsDark: ground.ink === MENU_INK_DARK,
  };
}

/**
 * Colores del negocio para la carta en los dos temas. Sin opciones (o con acento y fondo
 * nulos) el resultado es el de siempre: fondos de shadcn y acento = `primaryText`.
 * La plantilla ya no influye (las tres comparten fondos); se acepta por compatibilidad.
 */
export function deriveMenuColors(input: string | null | undefined, options?: MenuColorOptions): MenuColors;
/** @deprecated La plantilla no influye en los colores: usa `deriveMenuColors(input, options)`. */
export function deriveMenuColors(input: string | null | undefined, template?: MenuTemplateId): MenuColors;
export function deriveMenuColors(
  input: string | null | undefined,
  options?: MenuColorOptions | MenuTemplateId,
): MenuColors {
  const base = normalizeHex(input);
  const opts = typeof options === "object" && options !== null ? options : {};
  const accent = normalizeOptionalHex(opts.accent);
  const background = normalizeOptionalHex(opts.background);

  const light = background ? customGround(lightPage(background)) : LIGHT_GROUND;
  const dark = background ? customGround(darkPage(background)) : DARK_GROUND;
  return { ...deriveSet(base, accent, light, BLACK, 0.9), dark: deriveSet(base, accent, dark, WHITE, 0.8) };
}

/**
 * Variables CSS listas para el atributo `style` del contenedor raíz de la carta (y de la
 * vista previa del panel). `public-menu/menu-colors.css` elige las de cada tema con `.dark`.
 * Con los colores opcionales nulos devuelve exactamente las diez variables de siempre;
 * con fondo personalizado el contenedor debe llevar además `data-menu-bg`.
 */
export function menuColorStyle(colors: MenuColors): Record<string, string> {
  const { dark } = colors;
  const style: Record<string, string> = {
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
  // Sin acento propio no se inyecta: menu-colors.css cae a `--menu-primary-text` (mismo valor).
  if (colors.hasCustomAccent) {
    style["--menu-accent-text"] = colors.accentText;
    style["--menu-accent-text-dark"] = dark.accentText;
  }
  // Solo con fondo personalizado (con `data-menu-bg` en el contenedor).
  if (colors.surfaces && dark.surfaces) {
    Object.assign(style, surfaceVars(colors.surfaces, ""), surfaceVars(dark.surfaces, "-dark"));
  }
  return style;
}

function surfaceVars(s: MenuSurfaceSet, suffix: string): Record<string, string> {
  return {
    [`--menu-bg${suffix}`]: s.background,
    [`--menu-fg${suffix}`]: s.foreground,
    [`--menu-card${suffix}`]: s.card,
    [`--menu-muted${suffix}`]: s.muted,
    [`--menu-muted-fg${suffix}`]: s.mutedForeground,
    [`--menu-border${suffix}`]: s.border,
  };
}

/**
 * Atributos `data-*` del contenedor raíz de la carta (y de la vista previa), complemento de
 * `menuColorStyle`: `data-menu-bg` con fondo personalizado y `data-menu-tone="dark"` cuando la
 * página del tema claro es oscura (en el tema oscuro siempre lo es). Ver menu-colors.css y globals.css.
 */
export function menuColorAttributes(colors: MenuColors): {
  "data-menu-colors": "";
  "data-menu-bg"?: "";
  "data-menu-tone"?: "dark";
} {
  return {
    "data-menu-colors": "",
    ...(colors.surfaces ? { "data-menu-bg": "" as const } : {}),
    ...(colors.pageIsDark ? { "data-menu-tone": "dark" as const } : {}),
  };
}

/**
 * CSS del fondo de `<body>` para la carta con fondo personalizado (lo que se ve al estirar el
 * scroll más allá de la página). `null` sin fondo propio: el body ya usa `--background`.
 * Solo contiene colores `#RRGGBB` calculados aquí (sin datos del usuario sin normalizar).
 */
export function menuBodyBackgroundCss(colors: MenuColors): string | null {
  if (!colors.surfaces || !colors.dark.surfaces) return null;
  return `body{background-color:${colors.surfaces.background}}.dark body{background-color:${colors.dark.surfaces.background}}`;
}
