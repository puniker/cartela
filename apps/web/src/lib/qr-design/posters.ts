import type { QrDesign } from "@cartela/shared/qr";

import { getQrGeometry, type QrGeometry } from "./geometry";
import { formatNumber } from "./path";
import { isSafeLogoHref, QR_PRINT_FONT_FAMILY, serializeQrSvg, type QrLogoSource } from "./render-svg";
import { escapeXml, fitAddress, fitText, PT_TO_MM, toWinAnsiText, type FittedText, type FontWeight } from "./text";

/*
 * Plantillas imprimibles del QR (ux.md §6). Módulo puro.
 *
 * Una única maqueta en mm por plantilla (`layoutPoster`) que usan las miniaturas SVG
 * (`renderPosterSvg`, en el editor) y el PDF (`pdf.ts`). Hoja siempre blanca y texto negro;
 * tipografía Helvetica (la estándar del PDF) con el texto ajustado por `fitText`.
 */

export type QrPosterId = "cartel-a4" | "cartel-a5" | "tarjeta-mesa" | "tarjeta-plegable" | "pegatinas";

export type QrPosterTemplate = {
  id: QrPosterId;
  name: string;
  description: string;
  /** Consejo de impresión bajo la galería. */
  tip: string;
  widthMm: number;
  heightMm: number;
};

/** Catálogo (textos de ux.md §6.2). */
export const QR_POSTER_TEMPLATES: readonly QrPosterTemplate[] = Object.freeze([
  {
    id: "cartel-a4",
    name: "Cartel A4",
    description: "Para la puerta, el escaparate o la barra.",
    tip: "Imprime a tamaño real (100 %), sin «Ajustar a la página».",
    widthMm: 210,
    heightMm: 297,
  },
  {
    id: "cartel-a5",
    name: "Cartel A5",
    description: "Media hoja, para la barra o la pared.",
    tip: "Página A5 (14,8 × 21 cm). En una impresora con A4, elige «Tamaño real» y recorta.",
    widthMm: 148,
    heightMm: 210,
  },
  {
    id: "tarjeta-mesa",
    name: "Tarjeta de mesa",
    description: "Tamaño A6, para un portamenús de mesa.",
    tip: "Página A6 (10,5 × 14,8 cm). En una impresora con A4, elige «Tamaño real» y recorta.",
    widthMm: 105,
    heightMm: 148,
  },
  {
    id: "tarjeta-plegable",
    name: "Tarjeta plegable",
    description: "Se dobla por la mitad y se lee desde los dos lados.",
    tip: "Imprime al 100 % y dobla por la mitad a lo largo: queda de pie y se lee por los dos lados.",
    widthMm: 297,
    heightMm: 210,
  },
  {
    id: "pegatinas",
    name: "Pegatinas",
    description: "6 pegatinas de 8 × 8 cm en una hoja A4.",
    tip: "Imprime al 100 % en papel adhesivo A4 y recorta por las líneas grises.",
    widthMm: 210,
    heightMm: 297,
  },
]);

export const QR_POSTER_IDS: readonly QrPosterId[] = QR_POSTER_TEMPLATES.map((t) => t.id);

export function isQrPosterId(value: unknown): value is QrPosterId {
  return typeof value === "string" && (QR_POSTER_IDS as readonly string[]).includes(value);
}

export function getQrPosterTemplate(id: QrPosterId): QrPosterTemplate {
  return QR_POSTER_TEMPLATES.find((t) => t.id === id)!;
}

/** Texto fijo bajo el nombre del local. */
export const QR_POSTER_TAGLINE = "Carta · Menu · Karta";

// -----------------------------------------------------------------------------
// Maqueta
// -----------------------------------------------------------------------------

export const POSTER_INK = "#000000";
export const POSTER_PAPER = "#FFFFFF";
/** Gris medio: marcas de pliegue y borde de la miniatura. */
export const POSTER_MARK_GRAY = "#808080";
/** Gris claro (≈ 70 % de blanco): guías de corte de las pegatinas. */
export const POSTER_GUIDE_GRAY = "#B3B3B3";
/** 0,3 pt en mm (marcas y guías). */
const HAIRLINE_MM = 0.3 * PT_TO_MM;
/** Altura de línea del texto (× tamaño de letra). */
const LINE_HEIGHT = 1.2;
/** Línea base dentro de la caja de una línea: medio interlineado + ascendente de Helvetica (0,718 em). */
const BASELINE_IN_LINE = (LINE_HEIGHT - (0.718 + 0.207)) / 2 + 0.718;
/** Espaciado de letras de «Carta · Menu · Karta» (em). */
const TAGLINE_TRACKING = 0.04;

export type PosterElement =
  | { kind: "rect"; x: number; y: number; width: number; height: number; fill?: string; stroke?: string; strokeWidth?: number; previewOnly?: boolean }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; strokeWidth: number; dash?: number[]; previewOnly?: boolean }
  | {
      kind: "text";
      /** `anchor: "middle"` → centro; `"start"` → borde izquierdo. */
      x: number;
      baseline: number;
      text: string;
      sizePt: number;
      weight: FontWeight;
      anchor: "start" | "middle";
      /** Espaciado de letras en em. */
      letterSpacing: number;
    }
  /** Caja máxima del logo: se encaja (contain) alineado al centro o a la izquierda. */
  | { kind: "logo"; x: number; y: number; width: number; height: number; align: "center" | "start" }
  /** Caja exacta del bloque QR (misma proporción que la geometría). */
  | { kind: "qr"; x: number; y: number; width: number; height: number }
  /** Grupo girado 180° alrededor de (cx, cy) (cara superior de la tarjeta plegable). */
  | { kind: "group"; rotate180: { cx: number; cy: number }; children: PosterElement[] };

export type PosterLayout = { widthMm: number; heightMm: number; elements: PosterElement[] };

export type PosterLayoutInput = {
  /** Proporción del bloque QR (ancho y alto en cualquier unidad). */
  qr: { width: number; height: number };
  /** Si el bloque QR lleva título (cambia la caja del QR en los carteles). */
  qrHasTitle: boolean;
  hasLogo: boolean;
  businessName: string;
  shortUrl: string;
};

/** Bloque QR encajado (contain) en una caja; devuelve ancho y alto. */
function containQr(qr: { width: number; height: number }, boxW: number, boxH: number) {
  const scale = Math.min(boxW / qr.width, boxH / qr.height);
  return { width: qr.width * scale, height: qr.height * scale };
}

function lineHeightMm(sizePt: number): number {
  return sizePt * PT_TO_MM * LINE_HEIGHT;
}

function textLines(
  fitted: FittedText,
  options: { x: number; top: number; weight: FontWeight; anchor: "start" | "middle"; letterSpacing?: number },
): PosterElement[] {
  const lh = lineHeightMm(fitted.sizePt);
  return fitted.lines.map((text, i) => ({
    kind: "text" as const,
    x: options.x,
    baseline: options.top + i * lh + fitted.sizePt * PT_TO_MM * BASELINE_IN_LINE,
    text,
    sizePt: fitted.sizePt,
    weight: options.weight,
    anchor: options.anchor,
    letterSpacing: options.letterSpacing ?? 0,
  }));
}

/** Elemento de una columna: alto, hueco antes y cómo se dibuja a partir de su `top`. */
type StackItem = { height: number; gap: number; draw: (top: number) => PosterElement[] };

/** Apila los elementos (el primero sin hueco) centrando el grupo en vertical en [top, top + height]. */
function stack(items: StackItem[], areaTop: number, areaHeight: number): PosterElement[] {
  const total = items.reduce((sum, item, i) => sum + item.height + (i === 0 ? 0 : item.gap), 0);
  let y = areaTop + (areaHeight - total) / 2;
  const out: PosterElement[] = [];
  items.forEach((item, i) => {
    if (i > 0) y += item.gap;
    out.push(...item.draw(y));
    y += item.height;
  });
  return out;
}

type ColumnSpec = {
  /** Área útil. */
  x: number;
  y: number;
  width: number;
  height: number;
  logo: { width: number; height: number };
  name: { maxPt: number; minPt: number; gap: number };
  tagline: { pt: number; gap: number };
  qr: { width: number; height: number; heightWithTitle: number; gap: number };
  address: { maxPt: number; minPt: number; gap: number };
};

/** Columna centrada de los carteles y la tarjeta de mesa (ux.md §6.5). */
function verticalPoster(spec: ColumnSpec, input: PosterLayoutInput): PosterElement[] {
  const cx = spec.x + spec.width / 2;
  const items: StackItem[] = [];
  if (input.hasLogo) {
    const { width, height } = spec.logo;
    items.push({ height, gap: 0, draw: (top) => [{ kind: "logo", x: cx - width / 2, y: top, width, height, align: "center" }] });
  }
  const name = fitText({ text: input.businessName, weight: "bold", maxWidthMm: spec.width, maxPt: spec.name.maxPt, minPt: spec.name.minPt, maxLines: 2 });
  if (name.lines.length > 0) {
    items.push({
      height: name.lines.length * lineHeightMm(name.sizePt),
      gap: spec.name.gap,
      draw: (top) => textLines(name, { x: cx, top, weight: "bold", anchor: "middle" }),
    });
  }
  const tagline = fitText({ text: QR_POSTER_TAGLINE, weight: "bold", maxWidthMm: spec.width, maxPt: spec.tagline.pt, minPt: spec.tagline.pt, maxLines: 1, letterSpacing: TAGLINE_TRACKING });
  items.push({
    height: lineHeightMm(tagline.sizePt),
    gap: spec.tagline.gap,
    draw: (top) => textLines(tagline, { x: cx, top, weight: "bold", anchor: "middle", letterSpacing: TAGLINE_TRACKING }),
  });
  const qr = containQr(input.qr, spec.qr.width, input.qrHasTitle ? spec.qr.heightWithTitle : spec.qr.height);
  items.push({ height: qr.height, gap: spec.qr.gap, draw: (top) => [{ kind: "qr", x: cx - qr.width / 2, y: top, width: qr.width, height: qr.height }] });
  const address = fitAddress({ text: input.shortUrl, maxWidthMm: spec.width, maxPt: spec.address.maxPt, minPt: spec.address.minPt });
  if (address.lines.length > 0 && address.lines[0]) {
    items.push({
      height: address.lines.length * lineHeightMm(address.sizePt),
      gap: spec.address.gap,
      draw: (top) => textLines(address, { x: cx, top, weight: "regular", anchor: "middle" }),
    });
  }
  return stack(items, spec.y, spec.height);
}

/** Cara de la tarjeta plegable (orientación normal: la mitad inferior de la hoja). */
function foldedFace(input: PosterLayoutInput): PosterElement[] {
  const area = { x: 15, y: 117, width: 267, height: 78 };
  const qr = containQr(input.qr, 75, 78);
  const out: PosterElement[] = [
    { kind: "qr", x: area.x + area.width - qr.width, y: area.y + (area.height - qr.height) / 2, width: qr.width, height: qr.height },
  ];
  const left = area.x;
  const columnWidth = 177;
  const items: StackItem[] = [];
  if (input.hasLogo) {
    items.push({ height: 20, gap: 0, draw: (top) => [{ kind: "logo", x: left, y: top, width: 50, height: 20, align: "start" }] });
  }
  const name = fitText({ text: input.businessName, weight: "bold", maxWidthMm: columnWidth, maxPt: 22, minPt: 16, maxLines: 2 });
  if (name.lines.length > 0) {
    items.push({ height: name.lines.length * lineHeightMm(name.sizePt), gap: 5, draw: (top) => textLines(name, { x: left, top, weight: "bold", anchor: "start" }) });
  }
  const tagline = fitText({ text: QR_POSTER_TAGLINE, weight: "bold", maxWidthMm: columnWidth, maxPt: 13, minPt: 13, maxLines: 1, letterSpacing: TAGLINE_TRACKING });
  items.push({
    height: lineHeightMm(tagline.sizePt),
    gap: 3,
    draw: (top) => textLines(tagline, { x: left, top, weight: "bold", anchor: "start", letterSpacing: TAGLINE_TRACKING }),
  });
  const address = fitAddress({ text: input.shortUrl, maxWidthMm: columnWidth, maxPt: 9, minPt: 7 });
  if (address.lines.length > 0 && address.lines[0]) {
    items.push({ height: address.lines.length * lineHeightMm(address.sizePt), gap: 6, draw: (top) => textLines(address, { x: left, top, weight: "regular", anchor: "start" }) });
  }
  out.push(...stack(items, area.y, area.height));
  return out;
}

/** Una pegatina de 80 × 80 mm con esquina superior izquierda en (x, y). */
function sticker(x: number, y: number, input: PosterLayoutInput): PosterElement[] {
  const inner = { x: x + 4, y: y + 4, width: 72, height: 72 };
  const cx = inner.x + inner.width / 2;
  const items: StackItem[] = [];
  const name = fitText({ text: input.businessName, weight: "bold", maxWidthMm: inner.width, maxPt: 9, minPt: 7, maxLines: 1 });
  if (name.lines.length > 0) {
    items.push({ height: lineHeightMm(name.sizePt), gap: 0, draw: (top) => textLines(name, { x: cx, top, weight: "bold", anchor: "middle" }) });
  }
  const qr = containQr(input.qr, 58, 58);
  items.push({ height: qr.height, gap: 2, draw: (top) => [{ kind: "qr", x: cx - qr.width / 2, y: top, width: qr.width, height: qr.height }] });
  const tagline = fitText({ text: QR_POSTER_TAGLINE, weight: "bold", maxWidthMm: inner.width, maxPt: 7.5, minPt: 7.5, maxLines: 1, letterSpacing: TAGLINE_TRACKING });
  items.push({
    height: lineHeightMm(tagline.sizePt),
    gap: 2,
    draw: (top) => textLines(tagline, { x: cx, top, weight: "bold", anchor: "middle", letterSpacing: TAGLINE_TRACKING }),
  });
  return [
    { kind: "rect", x, y, width: 80, height: 80, stroke: POSTER_GUIDE_GRAY, strokeWidth: HAIRLINE_MM },
    ...stack(items, inner.y, inner.height),
  ];
}

/**
 * Maqueta de una plantilla en mm (origen arriba a la izquierda). Los elementos
 * `previewOnly` solo se dibujan en la miniatura (borde de la hoja, línea de pliegue).
 */
export function layoutPoster(id: QrPosterId, input: PosterLayoutInput): PosterLayout {
  const { widthMm, heightMm } = getQrPosterTemplate(id);
  const elements: PosterElement[] = [];

  switch (id) {
    case "cartel-a4":
      elements.push(
        ...verticalPoster(
          {
            x: 20, y: 20, width: 170, height: 257,
            logo: { width: 60, height: 30 },
            name: { maxPt: 28, minPt: 20, gap: 8 },
            tagline: { pt: 16, gap: 4 },
            qr: { width: 120, height: 120, heightWithTitle: 140, gap: 10 },
            address: { maxPt: 11, minPt: 9, gap: 8 },
          },
          input,
        ),
      );
      break;
    case "cartel-a5":
      elements.push(
        ...verticalPoster(
          {
            x: 14, y: 14, width: 120, height: 182,
            logo: { width: 44, height: 22 },
            name: { maxPt: 20, minPt: 15, gap: 6 },
            tagline: { pt: 12, gap: 3 },
            qr: { width: 90, height: 90, heightWithTitle: 104, gap: 7 },
            address: { maxPt: 9, minPt: 7, gap: 6 },
          },
          input,
        ),
      );
      break;
    case "tarjeta-mesa":
      elements.push(
        ...verticalPoster(
          {
            x: 8, y: 8, width: 89, height: 132,
            logo: { width: 30, height: 15 },
            name: { maxPt: 14, minPt: 11, gap: 4 },
            tagline: { pt: 9, gap: 2 },
            qr: { width: 64, height: 64, heightWithTitle: 74, gap: 5 },
            address: { maxPt: 7, minPt: 6, gap: 4 },
          },
          input,
        ),
      );
      break;
    case "tarjeta-plegable": {
      const face = foldedFace(input);
      elements.push(
        { kind: "line", x1: 0, y1: 105, x2: widthMm, y2: 105, stroke: POSTER_MARK_GRAY, strokeWidth: 0.3, dash: [2, 1.5], previewOnly: true },
        ...face,
        { kind: "group", rotate180: { cx: widthMm / 2, cy: 105 }, children: face },
        { kind: "line", x1: 0, y1: 105, x2: 5, y2: 105, stroke: POSTER_MARK_GRAY, strokeWidth: HAIRLINE_MM },
        { kind: "line", x1: widthMm - 5, y1: 105, x2: widthMm, y2: 105, stroke: POSTER_MARK_GRAY, strokeWidth: HAIRLINE_MM },
      );
      break;
    }
    case "pegatinas":
      for (const y of [18.5, 108.5, 198.5]) for (const x of [20, 110]) elements.push(...sticker(x, y, input));
      break;
  }

  elements.push({ kind: "rect", x: 0, y: 0, width: widthMm, height: heightMm, stroke: POSTER_MARK_GRAY, strokeWidth: 0.3, previewOnly: true });
  return { widthMm, heightMm, elements };
}

// -----------------------------------------------------------------------------
// Miniatura SVG
// -----------------------------------------------------------------------------

export type QrPosterContent = {
  url: string;
  design: QrDesign;
  logo: QrLogoSource;
  businessName: string;
  shortUrl: string;
};

/** Geometría del QR para imprimir: el título en WinAnsi (lo mismo que dibuja el PDF). */
export function printableQrGeometry(geometry: QrGeometry): QrGeometry {
  if (!geometry.title) return geometry;
  return { ...geometry, title: { ...geometry.title, text: toWinAnsiText(geometry.title.text) } };
}

function serializeElements(elements: PosterElement[], ctx: { qr: QrGeometry; logoHref: string | null }): string {
  const f = formatNumber;
  const out: string[] = [];
  for (const el of elements) {
    switch (el.kind) {
      case "rect":
        out.push(
          `<rect x="${f(el.x)}" y="${f(el.y)}" width="${f(el.width)}" height="${f(el.height)}" fill="${el.fill ?? "none"}"${el.stroke ? ` stroke="${el.stroke}" stroke-width="${f3(el.strokeWidth ?? 0)}"` : ""}/>`,
        );
        break;
      case "line":
        out.push(
          `<line x1="${f(el.x1)}" y1="${f(el.y1)}" x2="${f(el.x2)}" y2="${f(el.y2)}" stroke="${el.stroke}" stroke-width="${f3(el.strokeWidth)}"${el.dash ? ` stroke-dasharray="${el.dash.map(f).join(" ")}"` : ""}/>`,
        );
        break;
      case "text": {
        const size = el.sizePt * PT_TO_MM;
        out.push(
          `<text x="${f3(el.x)}" y="${f3(el.baseline)}" font-family="${escapeXml(QR_PRINT_FONT_FAMILY)}" font-size="${f3(size)}" font-weight="${el.weight === "bold" ? 700 : 400}"${el.anchor === "middle" ? ' text-anchor="middle"' : ""}${el.letterSpacing ? ` letter-spacing="${f3(el.letterSpacing * size)}"` : ""} fill="${POSTER_INK}">${escapeXml(el.text)}</text>`,
        );
        break;
      }
      case "logo":
        if (ctx.logoHref) {
          out.push(
            `<image href="${escapeXml(ctx.logoHref)}" x="${f3(el.x)}" y="${f3(el.y)}" width="${f3(el.width)}" height="${f3(el.height)}" preserveAspectRatio="${el.align === "start" ? "xMinYMid" : "xMidYMid"} meet"/>`,
          );
        }
        break;
      case "qr":
        out.push(
          serializeQrSvg(ctx.qr, {
            logoHref: ctx.logoHref,
            fontFamily: QR_PRINT_FONT_FAMILY,
            nested: { x: el.x, y: el.y, width: el.width, height: el.height },
          }),
        );
        break;
      case "group":
        out.push(`<g transform="rotate(180 ${f(el.rotate180.cx)} ${f(el.rotate180.cy)})">`, serializeElements(el.children, ctx), "</g>");
        break;
    }
  }
  return out.join("");
}

/** Número con 3 decimales (mm de las plantillas: los grosores de 0,1 mm necesitan más de 2). */
function f3(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

/**
 * Miniatura SVG de una plantilla (`viewBox` en mm de la página), con el diseño en edición.
 * Pura y determinista. Misma maqueta que el PDF, más el borde de la hoja y, en la plegable,
 * la línea de pliegue.
 */
export function renderPosterSvg(id: QrPosterId, content: QrPosterContent): { svg: string; widthMm: number; heightMm: number } {
  const logoHref = content.logo && isSafeLogoHref(content.logo.href) ? content.logo.href : null;
  const qr = printableQrGeometry(getQrGeometry(content.url, content.design, { hasLogo: logoHref !== null }));
  const layout = layoutPoster(id, {
    qr: { width: qr.width, height: qr.height },
    qrHasTitle: qr.title !== null,
    hasLogo: logoHref !== null,
    businessName: content.businessName,
    shortUrl: content.shortUrl,
  });
  const template = getQrPosterTemplate(id);
  const { widthMm: w, heightMm: h } = layout;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">`,
    `<title>${escapeXml(`${template.name}: ${content.businessName}`)}</title>`,
    `<rect width="${w}" height="${h}" fill="${POSTER_PAPER}"/>`,
    serializeElements(layout.elements, { qr, logoHref }),
    "</svg>",
  ].join("");
  return { svg, widthMm: w, heightMm: h };
}
