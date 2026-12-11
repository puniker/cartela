import { HEX_COLOR_PATTERN } from "@cartela/shared/business";
import { DEFAULT_QR_DESIGN, QR_ICON_SIZE_MAX, QR_ICON_SIZE_MIN, type QrDesign, type QrIconPreset } from "@cartela/shared/qr";

import { createQrMatrix, QR_QUIET_ZONE } from "./matrix";
import { PathBuilder } from "./path";
import { measureText } from "./text";

/*
 * Geometría del QR con su diseño, independiente del formato de salida. Módulo puro.
 *
 * `render-svg.ts` la serializa a SVG (vista previa, descarga SVG, plantillas) y `pdf.ts` la
 * dibuja con operadores PDF (mismos paths). Todas las medidas van en unidades del lienzo:
 * `QR_UNITS_PER_MODULE` unidades por módulo, origen arriba a la izquierda.
 */

export const QR_UNITS_PER_MODULE = 10;

/**
 * Radio de los puntos (estilo `dots`), en módulos. 0,5 (puntos vecinos tangentes): con 0,45 el
 * hueco entre puntos hacía fallar a algunos lectores (jsQR) a resolución de cámara.
 */
const DOT_RADIUS = 0.5;
/** Radio de las esquinas redondeadas de los módulos (`rounded`), en módulos: extremos semicirculares. */
const MODULE_RADIUS = 0.5;
/** Tamaño de letra del título como fracción del ancho del lienzo (antes de ajustarlo al ancho). */
const TITLE_SIZE_RATIO = 0.07;
/** Margen por la izquierda y la derecha del título, en módulos (la mitad de la zona de silencio). */
const TITLE_SIDE_MARGIN = QR_QUIET_ZONE / 2;
/** Holgura sobre las métricas de Helvetica Bold para fuentes algo más anchas (Geist, Arial). */
const TITLE_WIDTH_SAFETY = 1.08;

export type QrTitleGeometry = {
  text: string;
  /** Centro horizontal y línea base. */
  x: number;
  baseline: number;
  fontSize: number;
  /** Caja de la línea (para quien no dibuja por línea base, como el PNG). */
  boxTop: number;
  boxHeight: number;
};

export type QrIconGeometry = {
  kind: "logo" | "preset";
  preset: QrIconPreset;
  /** Caja cuadrada del icono. */
  x: number;
  y: number;
  size: number;
  /** Placa del color del fondo bajo el icono. */
  plate: { x: number; y: number; size: number; radius: number };
};

export type QrGeometry = {
  width: number;
  height: number;
  version: number;
  ecc: "Q" | "H";
  /** Lado del símbolo en módulos (sin zona de silencio). */
  modules: number;
  foreground: string;
  background: string;
  /** Bloque del símbolo con su zona de silencio (cuadrado). */
  symbol: { x: number; y: number; size: number };
  /** Módulos de datos (sin ojos ni la zona del icono). Relleno `nonzero`. */
  modulesPath: string;
  /** Los tres ojos (marco con hueco en sentido inverso + centro). Relleno `nonzero`. */
  eyesPath: string;
  title: QrTitleGeometry | null;
  icon: QrIconGeometry | null;
};

function safeColor(value: string, fallback: string): string {
  return HEX_COLOR_PATTERN.test(value) ? value.toUpperCase() : fallback;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Tamaño de letra del título (en módulos): proporcional al lienzo y reducido si no cabe. */
export function qrTitleFontSize(text: string, canvasModules: number): number {
  const base = canvasModules * TITLE_SIZE_RATIO;
  const em = measureText(text, "bold") * TITLE_WIDTH_SAFETY;
  const available = canvasModules - 2 * TITLE_SIDE_MARGIN;
  return em > 0 ? Math.min(base, available / em) : base;
}

/**
 * Construye la geometría. `hasLogo` decide si `icon: "logo"` dibuja algo (sin logo no hay
 * icono, aunque la corrección de errores siga siendo H, porque depende solo del diseño).
 */
export function buildQrGeometry(url: string, design: QrDesign, options: { hasLogo: boolean }): QrGeometry {
  const matrix = createQrMatrix(url, design);
  const n = matrix.size;
  const q = QR_QUIET_ZONE;
  const U = QR_UNITS_PER_MODULE;
  const canvasModules = n + 2 * q;

  // --- Título: banda arriba o abajo que amplía el lienzo ---
  const titleText = design.title_position === "none" ? "" : design.title_text.trim();
  let symbolTop = 0;
  let height = canvasModules;
  let title: QrTitleGeometry | null = null;
  if (titleText) {
    const fontSize = qrTitleFontSize(titleText, canvasModules);
    const pad = q / 2;
    const boxHeight = fontSize * 1.2;
    const band = pad + boxHeight;
    height = canvasModules + band;
    let boxTop: number;
    if (design.title_position === "top") {
      symbolTop = band;
      boxTop = pad;
    } else {
      boxTop = canvasModules;
    }
    // Línea base que centra la altura de las mayúsculas (≈ 0,7 em) en la caja.
    const baseline = boxTop + boxHeight / 2 + fontSize * 0.35;
    title = {
      text: titleText,
      x: round2((canvasModules / 2) * U),
      baseline: round2(baseline * U),
      fontSize: round2(fontSize * U),
      boxTop: round2(boxTop * U),
      boxHeight: round2(boxHeight * U),
    };
  }

  // --- Icono central: zona excavada (icono + 1 módulo), sin tocar patrones protegidos ---
  const wantsIcon = design.icon === "preset" || (design.icon === "logo" && options.hasLogo);
  let cleared: { from: number; to: number } | null = null;
  let icon: QrIconGeometry | null = null;
  if (wantsIcon) {
    const iconSize = Math.min(QR_ICON_SIZE_MAX, Math.max(QR_ICON_SIZE_MIN, design.icon_size));
    const half = (iconSize * n) / 2;
    const middle = (n - 1) / 2;
    // Módulos [middle - k, middle + k] cuyo CENTRO cae dentro de la caja del icono más 1 módulo
    // de margen (|d| < half + 1): el margen real queda entre 0,5 y 1,5 módulos. Con "cualquier
    // módulo que la toque" la zona crecía casi un módulo más por lado (13 × 13 en vez de 11 × 11
    // con un icono del 25 % en un QR de 37), con más errores a corregir sin ganar nada visible.
    let k = Math.max(0, Math.ceil(half + 1) - 1);
    const touchesProtected = (radius: number) => {
      for (let r = middle - radius; r <= middle + radius; r++) {
        for (let c = middle - radius; c <= middle + radius; c++) if (matrix.isProtected(r, c)) return true;
      }
      return false;
    };
    while (k > 0 && touchesProtected(k)) k--;
    // La zona excavada mide 2k + 1 módulos (k + 0,5 desde el centro); si se ha tenido que
    // limitar, el icono se reduce para dejar al menos medio módulo de margen.
    const iconHalf = Math.min(half, k);
    if (iconHalf >= 1) {
      cleared = { from: middle - k, to: middle + k };
      const center = (q + n / 2) * U;
      const plateHalf = Math.min(iconHalf + 0.5, k + 0.5);
      icon = {
        kind: design.icon === "logo" ? "logo" : "preset",
        preset: design.icon_preset,
        x: round2(center - iconHalf * U),
        y: round2(symbolTop * U + center - iconHalf * U),
        size: round2(2 * iconHalf * U),
        plate: {
          x: round2(center - plateHalf * U),
          y: round2(symbolTop * U + center - plateHalf * U),
          size: round2(2 * plateHalf * U),
          radius: round2(plateHalf * 0.25 * U),
        },
      };
    }
  }

  // --- Módulos de datos ---
  const isCleared = (r: number, c: number) =>
    cleared !== null && r >= cleared.from && r <= cleared.to && c >= cleared.from && c <= cleared.to;
  const drawn = (r: number, c: number) =>
    r >= 0 && c >= 0 && r < n && c < n && matrix.isDark(r, c) && !matrix.isEye(r, c) && !isCleared(r, c);

  const modules = new PathBuilder(U);
  const ox = q;
  const oy = symbolTop + q;
  for (let r = 0; r < n; r++) {
    if (design.module_style === "dots") {
      for (let c = 0; c < n; c++) if (drawn(r, c)) modules.circle(ox + c + 0.5, oy + r + 0.5, DOT_RADIUS);
      continue;
    }
    // Tramos horizontales: un rectángulo por tramo (un solo path, sin costuras entre módulos).
    let c = 0;
    while (c < n) {
      if (!drawn(r, c)) {
        c++;
        continue;
      }
      const start = c;
      while (c < n && drawn(r, c)) c++;
      const end = c - 1;
      if (design.module_style === "rounded") {
        // Esquina redondeada si sus dos vecinos exteriores están vacíos (estilo "líquido").
        modules.roundedRect(ox + start, oy + r, end - start + 1, 1, {
          tl: drawn(r - 1, start) ? 0 : MODULE_RADIUS,
          tr: drawn(r - 1, end) ? 0 : MODULE_RADIUS,
          br: drawn(r + 1, end) ? 0 : MODULE_RADIUS,
          bl: drawn(r + 1, start) ? 0 : MODULE_RADIUS,
        });
      } else {
        modules.rect(ox + start, oy + r, end - start + 1, 1);
      }
    }
  }

  // --- Ojos ---
  const eyes = new PathBuilder(U);
  const corners: [number, number][] = [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ];
  for (const [row, col] of corners) {
    const x = ox + col;
    const y = oy + row;
    switch (design.eye_frame_style) {
      case "rounded":
        eyes.roundedRect(x, y, 7, 7, 2).roundedRect(x + 1, y + 1, 5, 5, 1, true);
        break;
      case "circle":
        eyes.circle(x + 3.5, y + 3.5, 3.5).circle(x + 3.5, y + 3.5, 2.5, true);
        break;
      default:
        eyes.rect(x, y, 7, 7).rect(x + 1, y + 1, 5, 5, true);
    }
    switch (design.eye_dot_style) {
      case "rounded":
        eyes.roundedRect(x + 2, y + 2, 3, 3, 0.9);
        break;
      case "circle":
        eyes.circle(x + 3.5, y + 3.5, 1.5);
        break;
      default:
        eyes.rect(x + 2, y + 2, 3, 3);
    }
  }

  return {
    width: canvasModules * U,
    height: round2(height * U),
    version: matrix.version,
    ecc: matrix.ecc,
    modules: n,
    foreground: safeColor(design.foreground, DEFAULT_QR_DESIGN.foreground),
    background: safeColor(design.background, DEFAULT_QR_DESIGN.background),
    symbol: { x: 0, y: round2(symbolTop * U), size: canvasModules * U },
    modulesPath: modules.toString(),
    eyesPath: eyes.toString(),
    title,
    icon,
  };
}

// Memo de las últimas geometrías: el editor pinta la misma en la vista previa y en varias
// miniaturas de plantillas a la vez. No cambia el resultado (es una función pura).
const MEMO_SIZE = 4;
const memo = new Map<string, QrGeometry>();

export function getQrGeometry(url: string, design: QrDesign, options: { hasLogo: boolean }): QrGeometry {
  const key = `${url}\n${options.hasLogo ? 1 : 0}\n${JSON.stringify(design)}`;
  const cached = memo.get(key);
  if (cached) {
    memo.delete(key);
    memo.set(key, cached);
    return cached;
  }
  const geometry = buildQrGeometry(url, design, options);
  memo.set(key, geometry);
  if (memo.size > MEMO_SIZE) memo.delete(memo.keys().next().value!);
  return geometry;
}
