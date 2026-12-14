import {
  type QrDesign,
  type QrEyeDotStyle,
  type QrEyeFrameStyle,
  type QrIconPreset,
  type QrModuleStyle,
} from "@cartela/shared/qr";

import { clampQrTitle } from "./editor-state";
import { QR_ICON_PRESET_LABELS } from "./icons";
import type { QrPosterId } from "./posters";

/*
 * Controles simplificados del editor de QR del rediseño v4 (Pencil Dl3YS, «Personalizar»):
 * «Forma de los puntos», «Texto encima del código» y «Centro del código». Traducen cada elección
 * a los campos del diseño (`QrDesign`, sin cambios en la API). Puros: se prueban sin React.
 */

// -----------------------------------------------------------------------------
// Forma de los puntos: módulos y ojos a juego
// -----------------------------------------------------------------------------

export type QrDotShape = QrModuleStyle;

export const QR_DOT_SHAPES: readonly {
  value: QrDotShape;
  label: string;
  eyeFrame: QrEyeFrameStyle;
  eyeDot: QrEyeDotStyle;
}[] = [
  { value: "square", label: "Cuadrados", eyeFrame: "square", eyeDot: "square" },
  { value: "rounded", label: "Redondeados", eyeFrame: "rounded", eyeDot: "rounded" },
  { value: "dots", label: "Puntos", eyeFrame: "circle", eyeDot: "circle" },
];

/** Forma marcada: la de los módulos (los ojos pueden venir de un diseño anterior y no casar). */
export function qrDotShapeOf(design: Pick<QrDesign, "module_style">): QrDotShape {
  return design.module_style;
}

/** Aplica una forma: módulos y ojos (marco y centro) a juego. */
export function withDotShape(design: QrDesign, shape: QrDotShape): QrDesign {
  const option = QR_DOT_SHAPES.find((o) => o.value === shape) ?? QR_DOT_SHAPES[0]!;
  return { ...design, module_style: option.value, eye_frame_style: option.eyeFrame, eye_dot_style: option.eyeDot };
}

// -----------------------------------------------------------------------------
// Texto encima del código
// -----------------------------------------------------------------------------

/** Texto del campo: el título si se muestra; vacío si es «sin título» (aunque se conserve). */
export function qrTitleFieldValue(design: Pick<QrDesign, "title_position" | "title_text">): string {
  return design.title_position === "none" ? "" : design.title_text;
}

/**
 * Escribe el título. Con texto, se muestra (arriba, o donde estuviera: un diseño anterior puede
 * tenerlo abajo); vacío, pasa a «sin título», sin error de título vacío.
 */
export function withTitleText(design: QrDesign, text: string): QrDesign {
  const title = clampQrTitle(text);
  if (title.trim() === "") return { ...design, title_text: title, title_position: "none" };
  return { ...design, title_text: title, title_position: design.title_position === "none" ? "top" : design.title_position };
}

// -----------------------------------------------------------------------------
// Centro del código
// -----------------------------------------------------------------------------

/** `none`, `logo` o un icono predefinido. */
export type QrCenterChoice = "none" | "logo" | QrIconPreset;

/** Opciones del diseño, en orden: el símbolo de Cartela, Cubiertos y Sin icono. */
const MAIN_PRESETS: readonly QrIconPreset[] = ["cartela", "cubiertos"];

export function qrCenterChoiceOf(design: Pick<QrDesign, "icon" | "icon_preset">): QrCenterChoice {
  if (design.icon === "preset") return design.icon_preset;
  return design.icon;
}


/**
 * Opciones de «Centro del código»: las del diseño que la API admite y, si el diseño guardado usa
 * otra (logo o un icono de los anteriores), esa también, para no perderla al editar.
 */
export function qrCenterOptions(design: Pick<QrDesign, "icon" | "icon_preset">): { value: QrCenterChoice; label: string }[] {
  const options: { value: QrCenterChoice; label: string }[] = [
    ...MAIN_PRESETS.map((p) => ({ value: p, label: QR_ICON_PRESET_LABELS[p] })),
    { value: "none", label: "Sin icono" },
  ];
  const current = qrCenterChoiceOf(design);
  if (current !== "none" && !options.some((o) => o.value === current)) {
    options.splice(options.length - 1, 0, { value: current, label: current === "logo" ? "Tu logo" : QR_ICON_PRESET_LABELS[current] });
  }
  return options;
}

/** Aplica una opción de «Centro del código». */
export function withCenterChoice(design: QrDesign, choice: QrCenterChoice): QrDesign {
  if (choice === "none" || choice === "logo") return { ...design, icon: choice };
  return { ...design, icon: "preset", icon_preset: choice };
}

// -----------------------------------------------------------------------------
// Carteles para imprimir
// -----------------------------------------------------------------------------

/** Tamaño de cada cartel bajo su nombre (Pencil Dl3YS, «Carteles para imprimir»). */
export const QR_POSTER_SIZE_LABELS: Readonly<Record<QrPosterId, string>> = {
  "cartel-a4": "210 × 297 mm",
  "cartel-a5": "148 × 210 mm",
  "tarjeta-mesa": "A6 · 105 × 148 mm",
  "tarjeta-plegable": "A4 apaisado",
  pegatinas: "6 de 8 × 8 cm",
};
