import { HEX_COLOR_PATTERN } from "./business";

/**
 * Diseño del QR del local (spec `specs/qr-personalizable/spec.md`, §3.1). Sin dependencias:
 * válido en el JS de cliente (vista previa en vivo del editor) y en la API y el servidor de
 * la web (validación y descargas). El esquema zod que lo valida está en `./schemas`.
 */

export const QR_DESIGN_VERSION = 1;

/** Estilo de los módulos (los "píxeles" del símbolo). */
export const QR_MODULE_STYLES = ["square", "rounded", "dots"] as const;
/** Marco exterior de los ojos (7×7). */
export const QR_EYE_FRAME_STYLES = ["square", "rounded", "circle"] as const;
/** Centro de los ojos (3×3). */
export const QR_EYE_DOT_STYLES = ["square", "rounded", "circle"] as const;
export const QR_TITLE_POSITIONS = ["none", "top", "bottom"] as const;
export const QR_ICON_KINDS = ["none", "logo", "preset"] as const;
/** `cartela`: el símbolo de la marca (relleno); el resto, iconos de Lucide (trazo). */
export const QR_ICON_PRESETS = [
  "cartela",
  "cubiertos",
  "copa",
  "cafe",
  "cerveza",
  "coctel",
  "carta",
  "pizza",
  "gorro-chef",
  "helado",
  "cruasan",
] as const;

export type QrModuleStyle = (typeof QR_MODULE_STYLES)[number];
export type QrEyeFrameStyle = (typeof QR_EYE_FRAME_STYLES)[number];
export type QrEyeDotStyle = (typeof QR_EYE_DOT_STYLES)[number];
export type QrTitlePosition = (typeof QR_TITLE_POSITIONS)[number];
export type QrIconKind = (typeof QR_ICON_KINDS)[number];
export type QrIconPreset = (typeof QR_ICON_PRESETS)[number];

export const QR_TITLE_MAX_LENGTH = 40;
/** Tamaño del icono central: fracción del ancho del símbolo (sin zona de silencio). */
export const QR_ICON_SIZE_MIN = 0.12;
export const QR_ICON_SIZE_MAX = 0.3;
export const QR_ICON_SIZE_DEFAULT = 0.22;
/** Aviso si `icon_size` supera este valor. */
export const QR_ICON_SIZE_WARNING = 0.25;
/** Contraste mínimo entre módulos y fondo: por debajo no se puede guardar. */
export const QR_CONTRAST_MIN = 2;
/** Contraste recomendado: por debajo se avisa. */
export const QR_CONTRAST_RECOMMENDED = 4;

export type QrDesign = {
  version: 1;
  /** `#RRGGBB` en mayúsculas. */
  foreground: string;
  /** `#RRGGBB` en mayúsculas. */
  background: string;
  module_style: QrModuleStyle;
  eye_frame_style: QrEyeFrameStyle;
  eye_dot_style: QrEyeDotStyle;
  /** 0–40 caracteres tras recortar; se conserva aunque `title_position` sea `"none"`. */
  title_text: string;
  title_position: QrTitlePosition;
  icon: QrIconKind;
  /** Siempre presente; solo se usa si `icon === "preset"`. */
  icon_preset: QrIconPreset;
  /** `QR_ICON_SIZE_MIN`–`QR_ICON_SIZE_MAX`, fracción del ancho del símbolo. */
  icon_size: number;
};

/**
 * Diseño de un negocio que nunca lo ha guardado (y destino de "Restablecer diseño"): negro
 * sobre blanco con el símbolo de Cartela en el centro (corrección `H`). Los diseños guardados
 * son documentos completos y no dependen de esta constante.
 */
export const DEFAULT_QR_DESIGN: QrDesign = Object.freeze({
  version: 1,
  foreground: "#000000",
  background: "#FFFFFF",
  module_style: "square",
  eye_frame_style: "square",
  eye_dot_style: "square",
  title_text: "",
  title_position: "none",
  icon: "preset",
  icon_preset: "cartela",
  icon_size: QR_ICON_SIZE_DEFAULT,
});

/** Nivel de corrección de errores: `H` si hay icono (tapa parte del símbolo), `Q` si no. */
export function qrErrorCorrectionLevel(design: Pick<QrDesign, "icon">): "Q" | "H" {
  return design.icon === "none" ? "Q" : "H";
}

/**
 * Luminancia relativa WCAG 2.x de un color `#RRGGBB` (sin distinguir mayúsculas), en [0, 1].
 * Misma fórmula que `apps/web/src/lib/menu-colors.ts`. Lanza `RangeError` si el color no
 * tiene ese formato.
 */
export function relativeLuminance(hex: string): number {
  if (!HEX_COLOR_PATTERN.test(hex)) throw new RangeError(`Color no válido: ${JSON.stringify(hex)}`);
  const n = parseInt(hex.slice(1), 16);
  const linear = (channel: number) => {
    const s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear((n >> 16) & 255) + 0.7152 * linear((n >> 8) & 255) + 0.0722 * linear(n & 255);
}

/** Relación de contraste WCAG 2.x entre dos colores `#RRGGBB`, en [1, 21]. Simétrica. */
export function contrastRatio(hexA: string, hexB: string): number {
  const a = relativeLuminance(hexA);
  const b = relativeLuminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export type QrLegibilityIssueCode =
  /** Error: contraste < `QR_CONTRAST_MIN`. */
  | "low_contrast"
  /** Aviso: contraste < `QR_CONTRAST_RECOMMENDED`. */
  | "contrast_below_recommended"
  /** Aviso: módulos más claros que el fondo. */
  | "inverted"
  /** Aviso: `icon !== "none"` y `icon_size > QR_ICON_SIZE_WARNING`. */
  | "icon_too_large"
  /** Aviso: `icon === "logo"` y el negocio no tiene logo (se dibuja sin icono). */
  | "logo_missing";

export type QrLegibilityIssue = { code: QrLegibilityIssueCode; severity: "warning" | "error" };

export type QrLegibility = { level: "ok" | "warning" | "error"; contrast: number; issues: QrLegibilityIssue[] };

/**
 * Legibilidad del diseño: solo bloquea (`error`) un contraste < `QR_CONTRAST_MIN`, que es la
 * misma regla que aplica `qrDesignSchema`; el resto son avisos. `low_contrast` y
 * `contrast_below_recommended` son excluyentes. Si algún color no es `#RRGGBB` (p. ej. a
 * medio escribir en el editor) el contraste cuenta como 1 (`low_contrast`) en vez de lanzar.
 */
export function assessQrLegibility(design: QrDesign, context: { hasLogo: boolean }): QrLegibility {
  const validColors = HEX_COLOR_PATTERN.test(design.foreground) && HEX_COLOR_PATTERN.test(design.background);
  const contrast = validColors ? contrastRatio(design.foreground, design.background) : 1;
  const issues: QrLegibilityIssue[] = [];

  if (contrast < QR_CONTRAST_MIN) {
    issues.push({ code: "low_contrast", severity: "error" });
  } else if (contrast < QR_CONTRAST_RECOMMENDED) {
    issues.push({ code: "contrast_below_recommended", severity: "warning" });
  }
  if (validColors && relativeLuminance(design.foreground) > relativeLuminance(design.background)) {
    issues.push({ code: "inverted", severity: "warning" });
  }
  if (design.icon !== "none" && design.icon_size > QR_ICON_SIZE_WARNING) {
    issues.push({ code: "icon_too_large", severity: "warning" });
  }
  if (design.icon === "logo" && !context.hasLogo) {
    issues.push({ code: "logo_missing", severity: "warning" });
  }

  const level = issues.some((issue) => issue.severity === "error")
    ? "error"
    : issues.length > 0
      ? "warning"
      : "ok";
  return { level, contrast, issues };
}
