import { HEX_COLOR_PATTERN } from "@cartela/shared/business";
import {
  DEFAULT_QR_DESIGN,
  QR_ICON_SIZE_MAX,
  QR_ICON_SIZE_MIN,
  QR_TITLE_MAX_LENGTH,
  relativeLuminance,
  type QrDesign,
  type QrEyeDotStyle,
  type QrEyeFrameStyle,
  type QrLegibility,
  type QrLegibilityIssueCode,
  type QrModuleStyle,
  type QrTitlePosition,
} from "@cartela/shared/qr";
import type { PutQrDesignRequest } from "@cartela/shared/schemas";

import { COLOR_SWATCHES } from "@/lib/settings/validation";

import { QR_ICON_PRESET_LABELS } from "./icons";

/*
 * Lógica pura del editor de QR (`/panel/qr`, `specs/qr-personalizable/ux.md`): sin React ni
 * Next. La usan el componente de cliente (`components/qr/qr-editor.tsx`) y la server action
 * (`app/panel/qr/actions.ts`).
 */

// -----------------------------------------------------------------------------
// Claves del diseño y payload del PUT
// -----------------------------------------------------------------------------

/** Las 11 claves de `QrDesign`, en orden. El `PUT` es estricto: ni una más ni una menos. */
export const QR_DESIGN_KEYS = [
  "version",
  "foreground",
  "background",
  "module_style",
  "eye_frame_style",
  "eye_dot_style",
  "title_text",
  "title_position",
  "icon",
  "icon_preset",
  "icon_size",
] as const satisfies readonly (keyof QrDesign)[];

export type QrDesignKey = (typeof QR_DESIGN_KEYS)[number];

// Falla al compilar si `QrDesign` gana una clave que no está en la lista.
type MissingKeys = Exclude<keyof QrDesign, QrDesignKey>;
const _allKeysListed: MissingKeys extends never ? true : never = true;
void _allKeysListed;

/**
 * Diseño normalizado como lo guarda la API: colores en mayúsculas y título recortado, con
 * exactamente las 11 claves (descarta cualquier otra que traiga el objeto).
 */
export function normalizeQrDesign(design: QrDesign): QrDesign {
  return {
    version: design.version,
    foreground: design.foreground.toUpperCase(),
    background: design.background.toUpperCase(),
    module_style: design.module_style,
    eye_frame_style: design.eye_frame_style,
    eye_dot_style: design.eye_dot_style,
    title_text: design.title_text.trim(),
    title_position: design.title_position,
    icon: design.icon,
    icon_preset: design.icon_preset,
    icon_size: design.icon_size,
  };
}

/** Cuerpo del `PUT /v1/businesses/:id/qr-design` a partir del diseño en edición. */
export function buildQrDesignPayload(design: QrDesign): PutQrDesignRequest {
  return normalizeQrDesign(design);
}

const STRING_KEYS = QR_DESIGN_KEYS.filter((key) => key !== "version" && key !== "icon_size");

/**
 * Lee el diseño que llega a la server action (JSON en un campo del `FormData`). Devuelve un
 * objeto con exactamente las 11 claves, o `null` si no es un objeto, falta alguna clave o
 * alguna tiene un tipo imposible. Los valores (enums, rangos, contraste) los valida la API.
 */
export function parseQrDesignPayload(raw: unknown): PutQrDesignRequest | null {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (!QR_DESIGN_KEYS.every((key) => Object.hasOwn(input, key))) return null;
  if (typeof input.version !== "number" || typeof input.icon_size !== "number") return null;
  if (!STRING_KEYS.every((key) => typeof input[key] === "string")) return null;

  const picked = Object.fromEntries(QR_DESIGN_KEYS.map((key) => [key, input[key]]));
  return picked as PutQrDesignRequest;
}

// -----------------------------------------------------------------------------
// Cambios, bloqueo de guardar y restablecer
// -----------------------------------------------------------------------------

/** Igualdad campo a campo, con el título ya recortado y los colores en mayúsculas. */
export function isSameQrDesign(a: QrDesign, b: QrDesign): boolean {
  const na = normalizeQrDesign(a);
  const nb = normalizeQrDesign(b);
  return QR_DESIGN_KEYS.every((key) => na[key] === nb[key]);
}

/** `true` si el diseño en edición difiere del guardado. */
export function hasUnsavedChanges(design: QrDesign, saved: QrDesign): boolean {
  return !isSameQrDesign(design, saved);
}

/** `true` si ya es el diseño por defecto («Restablecer diseño» no haría nada). */
export function isDefaultQrDesign(design: QrDesign): boolean {
  return isSameQrDesign(design, DEFAULT_QR_DESIGN);
}

/** Título visible pero vacío: la API lo rechaza con `invalid_qr_title`. */
export function isQrTitleMissing(design: Pick<QrDesign, "title_position" | "title_text">): boolean {
  return design.title_position !== "none" && design.title_text.trim() === "";
}

export type QrSaveBlockReason = "saving" | "low_contrast" | "title_missing" | "no_changes";

/**
 * Motivo por el que «Guardar diseño» no hace nada, o `null` si se puede guardar. Por orden:
 * guardando, contraste < 2:1, título vacío y sin cambios.
 */
export function qrSaveBlockReason(input: {
  design: QrDesign;
  saved: QrDesign;
  legibility: Pick<QrLegibility, "level">;
  saving?: boolean;
}): QrSaveBlockReason | null {
  if (input.saving) return "saving";
  if (input.legibility.level === "error") return "low_contrast";
  if (isQrTitleMissing(input.design)) return "title_missing";
  if (!hasUnsavedChanges(input.design, input.saved)) return "no_changes";
  return null;
}

/** Texto del motivo (`#qr-guardar-motivo`). `saving` no tiene: el botón dice «Guardando…». */
export const QR_SAVE_BLOCK_MESSAGES: Record<Exclude<QrSaveBlockReason, "saving">, string> = {
  low_contrast: "Para guardar, aumenta el contraste entre los colores.",
  title_missing: "Para guardar, escribe el título o elige «Sin título».",
  no_changes: "No hay cambios que guardar.",
};

/** Estado de guardado que se muestra junto a los botones (ux §4.1). */
export type QrSaveStatus = "saving" | "dirty" | "saved" | "default";

export function qrSaveStatus(input: { saving: boolean; dirty: boolean; updatedAt: string | null }): QrSaveStatus {
  if (input.saving) return "saving";
  if (input.dirty) return "dirty";
  return input.updatedAt ? "saved" : "default";
}

export const QR_SAVE_STATUS_LABELS: Record<QrSaveStatus, string> = {
  saving: "Guardando…",
  dirty: "Cambios sin guardar",
  saved: "Diseño guardado",
  default: "Diseño por defecto",
};

// -----------------------------------------------------------------------------
// Título
// -----------------------------------------------------------------------------

export const QR_TITLE_DEFAULT_TEXT = "Escanea para ver la carta";

export const QR_TITLE_SUGGESTIONS = [
  QR_TITLE_DEFAULT_TEXT,
  "Nuestra carta",
  "Carta · Menu · Karta",
  "Escanéame · Scan me",
] as const;

/**
 * Longitud del título como la cuenta la API: zod 4 (`.max(40)`) cuenta code points, no
 * unidades UTF-16 (un emoji cuenta 1). Sobre el texto recortado, que es lo que se guarda.
 */
export function qrTitleLength(text: string): number {
  return Array.from(text.trim()).length;
}

/**
 * Recorta lo que se escribe para que el título (ya sin espacios al principio y al final) no
 * pase de `QR_TITLE_MAX_LENGTH` code points. No se usa `maxLength` en el input: cuenta
 * unidades UTF-16 y cortaría a 20 emojis.
 */
export function clampQrTitle(text: string): string {
  if (qrTitleLength(text) <= QR_TITLE_MAX_LENGTH) return text;
  const chars = Array.from(text);
  const leading = chars.length - Array.from(text.trimStart()).length;
  return chars.slice(0, leading + QR_TITLE_MAX_LENGTH).join("");
}

/** Desde `QR_TITLE_MAX_LENGTH - 5` el contador pasa a color de aviso. */
export const QR_TITLE_COUNTER_WARNING = 35;

/**
 * Cambia la posición del título. Al pasar de «Sin título» a Arriba/Abajo con el texto vacío,
 * lo rellena con la primera sugerencia (evita el estado inválido nada más elegir).
 */
export function withTitlePosition(design: QrDesign, position: QrTitlePosition): QrDesign {
  const fill = position !== "none" && design.title_text.trim() === "";
  return { ...design, title_position: position, title_text: fill ? QR_TITLE_DEFAULT_TEXT : design.title_text };
}

// -----------------------------------------------------------------------------
// Tamaño del icono
// -----------------------------------------------------------------------------

export const QR_ICON_PERCENT_MIN = Math.round(QR_ICON_SIZE_MIN * 100);
export const QR_ICON_PERCENT_MAX = Math.round(QR_ICON_SIZE_MAX * 100);

export function iconSizeToPercent(size: number): number {
  return Math.round(size * 100);
}

export function percentToIconSize(percent: number): number {
  const clamped = Math.min(QR_ICON_PERCENT_MAX, Math.max(QR_ICON_PERCENT_MIN, Math.round(percent)));
  return clamped / 100;
}

// -----------------------------------------------------------------------------
// Formato de números (castellano)
// -----------------------------------------------------------------------------

const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/**
 * Contraste «3,4» (sin «:1»). Se trunca a un decimal en vez de redondear para que un 1,96 no
 * se lea «2» junto a «mínimo 2:1» (ni un 3,96 como «4» junto a «recomendamos 4:1»).
 */
export function formatContrast(contrast: number): string {
  return decimal.format(Math.floor(contrast * 10 + 1e-9) / 10);
}

/** «22 %», con espacio duro antes del signo. */
export function formatPercent(percent: number): string {
  return `${decimal.format(percent)} %`;
}

// -----------------------------------------------------------------------------
// Muestras de color (datos: excepción «muestras del selector de color», sistema-visual §3.1)
// -----------------------------------------------------------------------------

export type QrSwatch = { hex: string; name: string };

const QR_BLACK: QrSwatch = { hex: "#000000", name: "Negro" };
/** Negro de las muestras de la carta: se omite, casi igual que el negro puro. */
const MENU_BLACK = "#1C1A17";

/** Fondos claros sugeridos (orden de ux §3.1). */
export const QR_BACKGROUND_SWATCHES: readonly QrSwatch[] = [
  { hex: "#FFFFFF", name: "Blanco" },
  { hex: "#FBF7EE", name: "Marfil" },
  { hex: "#F0F0F0", name: "Gris claro" },
  { hex: "#F3E8D2", name: "Arena" },
];

/**
 * Muestras para los módulos: negro, el color de la carta (si no coincide con otra muestra) y
 * las muestras de color de la carta menos su negro.
 */
export function qrModuleSwatches(primaryColor: string | null | undefined): QrSwatch[] {
  const base = COLOR_SWATCHES.filter((swatch) => swatch.hex.toUpperCase() !== MENU_BLACK);
  const swatches: QrSwatch[] = [QR_BLACK];
  const primary = primaryColor && HEX_COLOR_PATTERN.test(primaryColor) ? primaryColor.toUpperCase() : null;
  if (primary && primary !== QR_BLACK.hex && !base.some((swatch) => swatch.hex.toUpperCase() === primary)) {
    swatches.push({ hex: primary, name: "Color de tu carta" });
  }
  return [...swatches, ...base.map((swatch) => ({ hex: swatch.hex.toUpperCase(), name: swatch.name }))];
}

// -----------------------------------------------------------------------------
// Textos de las opciones y descripción accesible de la vista previa
// -----------------------------------------------------------------------------

export const QR_MODULE_STYLE_LABELS: Record<QrModuleStyle, string> = {
  square: "Cuadrados",
  rounded: "Redondeados",
  dots: "Puntos",
};

export const QR_EYE_STYLE_LABELS: Record<QrEyeFrameStyle & QrEyeDotStyle, string> = {
  square: "Cuadrado",
  rounded: "Redondeado",
  circle: "Círculo",
};

export const QR_TITLE_POSITION_LABELS: Record<QrTitlePosition, string> = {
  none: "Sin título",
  top: "Arriba",
  bottom: "Abajo",
};

const EYE_ADJECTIVE: Record<QrEyeFrameStyle & QrEyeDotStyle, string> = {
  square: "cuadrado",
  rounded: "redondeado",
  circle: "circular",
};

/** Texto de `#qr-preview-desc` (ux §2.3). */
export function describeQrDesign(design: QrDesign, context: { hasLogo: boolean }): string {
  const modules = QR_MODULE_STYLE_LABELS[design.module_style].toLocaleLowerCase("es");
  const eyes = `ojos con marco ${EYE_ADJECTIVE[design.eye_frame_style]} y centro ${EYE_ADJECTIVE[design.eye_dot_style]}`;
  const title = design.title_text.trim();
  const titlePart =
    design.title_position === "none" || !title
      ? "sin título"
      : `título «${title}» ${design.title_position === "top" ? "arriba" : "abajo"}`;
  const size = formatPercent(iconSizeToPercent(design.icon_size));
  let iconPart: string;
  if (design.icon === "none") iconPart = "sin icono";
  else if (design.icon === "logo")
    iconPart = context.hasLogo ? `con el logo del local al ${size}` : "sin icono (el local no tiene logo)";
  else if (design.icon_preset === "cartela") iconPart = `con el símbolo de Cartela al ${size}`;
  else iconPart = `con icono de ${QR_ICON_PRESET_LABELS[design.icon_preset].toLocaleLowerCase("es")} al ${size}`;
  return `Módulos ${modules}, ${eyes}, ${titlePart}, ${iconPart}.`;
}

// -----------------------------------------------------------------------------
// Legibilidad: textos y anuncio a lectores de pantalla
// -----------------------------------------------------------------------------

/** Título corto de cada aviso (lista junto a la vista previa y `AlertTitle`). */
export const QR_ISSUE_TITLES: Record<QrLegibilityIssueCode, string> = {
  low_contrast: "El QR no se podrá leer",
  contrast_below_recommended: "Contraste justo",
  inverted: "QR invertido",
  icon_too_large: "Icono grande",
  logo_missing: "Tu local no tiene logo",
};

/** Texto largo de cada aviso (`AlertDescription`), salvo el enlace de `logo_missing`. */
export function qrIssueDescription(
  code: QrLegibilityIssueCode,
  context: { contrast: number; iconSize: number; isAdmin: boolean },
): string {
  const contrast = formatContrast(context.contrast);
  switch (code) {
    case "low_contrast":
      return `El contraste entre los módulos y el fondo es de ${contrast}:1 y el mínimo es 2:1. Elige colores más distintos para poder guardar.`;
    case "contrast_below_recommended":
      return `El contraste es de ${contrast}:1. Algunos móviles pueden tardar en leerlo o fallar con poca luz. Recomendamos 4:1 o más, por ejemplo módulos oscuros sobre fondo claro.`;
    case "inverted":
      return "Los módulos son más claros que el fondo. Algunos lectores de QR no leen códigos invertidos: pruébalo con varios móviles antes de imprimir.";
    case "icon_too_large":
      return `Con el icono al ${formatPercent(iconSizeToPercent(context.iconSize))}, a algunos móviles les puede costar leer el QR. Recomendamos 25 % o menos y probarlo antes de imprimir.`;
    case "logo_missing":
      return context.isAdmin
        ? "El QR se muestra sin icono hasta que subas un logo en Ajustes del local, o elige otro tipo de icono."
        : "El QR se muestra sin icono hasta que el administrador suba un logo en Ajustes del local. También puedes elegir otro tipo de icono.";
  }
}

const ANNOUNCE_FRAGMENTS: Record<Exclude<QrLegibilityIssueCode, "low_contrast">, string> = {
  contrast_below_recommended: "contraste por debajo de lo recomendado",
  inverted: "QR invertido",
  icon_too_large: "icono demasiado grande",
  logo_missing: "el local no tiene logo",
};

/** Firma del conjunto de avisos: el anuncio solo cambia cuando cambia esto (no el contraste). */
export function legibilitySignature(legibility: Pick<QrLegibility, "issues">): string {
  return legibility.issues
    .map((issue) => issue.code)
    .sort()
    .join(",");
}

/** Texto para la región `aria-live` (ux §3.6). */
export function legibilityAnnouncement(legibility: Pick<QrLegibility, "level" | "issues">): string {
  if (legibility.level === "ok") return "El QR se lee bien.";
  if (legibility.level === "error") return "No se puede guardar: contraste demasiado bajo.";
  const fragments = legibility.issues
    .filter((issue) => issue.code !== "low_contrast")
    .map((issue) => ANNOUNCE_FRAGMENTS[issue.code as Exclude<QrLegibilityIssueCode, "low_contrast">]);
  return `Aviso: ${fragments.join(", ")}.`;
}

/** Texto del badge de legibilidad (ux §3.5 b). */
export function legibilityBadgeLabel(legibility: Pick<QrLegibility, "level" | "issues">): string {
  if (legibility.level === "ok") return "Se lee bien";
  if (legibility.level === "error") return "No se puede guardar";
  const n = legibility.issues.length;
  return n === 1 ? "1 aviso" : `${n} avisos`;
}

/** Texto junto al badge: «Contraste 7,2:1» (con «(mínimo 2:1)» si bloquea). */
export function legibilityContrastLabel(legibility: Pick<QrLegibility, "level" | "contrast">): string {
  const base = `Contraste ${formatContrast(legibility.contrast)}:1`;
  return legibility.level === "error" ? `${base} (mínimo 2:1)` : base;
}

/** Color claro (luminancia > 0,5): el check de una muestra así tiene que ser oscuro para verse. */
export function isLightColor(hex: string): boolean {
  return HEX_COLOR_PATTERN.test(hex) && relativeLuminance(hex) > 0.5;
}
