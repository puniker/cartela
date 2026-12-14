import "server-only";

import type { QrDesign } from "@cartela/shared/qr";
import {
  appendBezierCurve,
  closePath,
  concatTransformationMatrix,
  fill,
  LineCapStyle,
  LineJoinStyle,
  lineTo,
  moveTo,
  PDFDocument,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setCharacterSpacing,
  setFillingRgbColor,
  setLineCap,
  setLineJoin,
  setLineWidth,
  setStrokingRgbColor,
  StandardFonts,
  stroke,
  type PDFFont,
  type PDFImage,
  type PDFOperator,
  type PDFPage,
} from "pdf-lib";

import { PRODUCT_NAME } from "@/components/marketing/brand";

import { QR_PDF_WIDTH_MM } from "./download";
import { getQrGeometry, type QrGeometry } from "./geometry";
import { QR_ICON_PATHS, QR_ICON_STROKE, QR_ICON_VIEWBOX, qrIconPaint } from "./icons";
import type { LogoImage } from "./logo";
import { normalizeSvgPath, PathBuilder } from "./path";
import { getQrPosterTemplate, layoutPoster, POSTER_INK, printableQrGeometry, QR_POSTER_TAGLINE, type PosterElement, type QrPosterId } from "./posters";
import { measureText, PT_TO_MM, toWinAnsiText } from "./text";

/*
 * PDF del QR y de las plantillas (solo servidor) con pdf-lib. Vectorial: los mismos paths que
 * el SVG (`geometry.ts`), con operadores PDF nativos. Tamaño físico exacto en mm. Texto en
 * Helvetica estándar (WinAnsi, sin fuentes incrustadas): se pasa por `toWinAnsiText`.
 */

const MM_TO_PT = 72 / 25.4;

type Ctx = {
  page: PDFPage;
  /** Alto de la página en pt (para pasar de y hacia abajo en mm a y hacia arriba en pt). */
  pageHeightPt: number;
  regular: PDFFont;
  bold: PDFFont;
  /** Logo incrustado (PNG o JPEG) o `null`. */
  logo: PDFImage | null;
};

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Operadores de un path SVG (coordenadas del sistema actual). */
function pathOperators(d: string): PDFOperator[] {
  const ops: PDFOperator[] = [];
  for (const seg of normalizeSvgPath(d)) {
    switch (seg.op) {
      case "M":
        ops.push(moveTo(seg.x, seg.y));
        break;
      case "L":
        ops.push(lineTo(seg.x, seg.y));
        break;
      case "C":
        ops.push(appendBezierCurve(seg.x1, seg.y1, seg.x2, seg.y2, seg.x, seg.y));
        break;
      case "Z":
        ops.push(closePath());
        break;
    }
  }
  return ops;
}

/** (x, y) en mm con y hacia abajo → pt de la página. */
function toPt(ctx: Ctx, x: number, y: number) {
  return { x: x * MM_TO_PT, y: ctx.pageHeightPt - y * MM_TO_PT };
}

/** Logo encajado (contain) en una caja en mm. */
function drawLogo(ctx: Ctx, box: { x: number; y: number; width: number; height: number }, align: "center" | "start") {
  if (!ctx.logo) return;
  const scale = Math.min(box.width / ctx.logo.width, box.height / ctx.logo.height);
  const w = ctx.logo.width * scale;
  const h = ctx.logo.height * scale;
  const x = align === "start" ? box.x : box.x + (box.width - w) / 2;
  const y = box.y + (box.height - h) / 2;
  const origin = toPt(ctx, x, y + h);
  ctx.page.drawImage(ctx.logo, { x: origin.x, y: origin.y, width: w * MM_TO_PT, height: h * MM_TO_PT });
}

/** Texto en una línea base (mm). `x` es el centro (`middle`) o el inicio (`start`). */
function drawText(
  ctx: Ctx,
  options: { text: string; x: number; baseline: number; sizePt: number; bold: boolean; anchor: "start" | "middle"; letterSpacing: number; color: string },
) {
  const text = toWinAnsiText(options.text);
  if (!text) return;
  const widthMm = measureText(text, options.bold ? "bold" : "regular", options.letterSpacing) * options.sizePt * PT_TO_MM;
  const x = options.anchor === "middle" ? options.x - widthMm / 2 : options.x;
  const origin = toPt(ctx, x, options.baseline);
  const spacing = options.letterSpacing * options.sizePt;
  if (spacing) ctx.page.pushOperators(pushGraphicsState(), setCharacterSpacing(spacing));
  ctx.page.drawText(text, { x: origin.x, y: origin.y, size: options.sizePt, font: options.bold ? ctx.bold : ctx.regular, color: hexToRgb(options.color) });
  if (spacing) ctx.page.pushOperators(popGraphicsState());
}

/** Bloque QR (geometría) en la caja en mm `box`, con su fondo, icono y título. */
function drawQr(ctx: Ctx, geometry: QrGeometry, box: { x: number; y: number; width: number; height: number }) {
  const s = box.width / geometry.width; // mm por unidad del lienzo
  const origin = toPt(ctx, box.x, box.y);
  const k = s * MM_TO_PT;
  const fg = hexToRgb(geometry.foreground);
  const bg = hexToRgb(geometry.background);

  // Sistema de la geometría: unidades del lienzo, y hacia abajo.
  ctx.page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(k, 0, 0, -k, origin.x, origin.y),
    setFillingRgbColor(bg.red, bg.green, bg.blue),
    ...pathOperators(new PathBuilder().rect(0, 0, geometry.width, geometry.height).toString()),
    fill(),
    setFillingRgbColor(fg.red, fg.green, fg.blue),
    ...pathOperators(geometry.modulesPath),
    ...pathOperators(geometry.eyesPath),
    fill(),
  );

  const icon = geometry.icon;
  const showIcon = icon && (icon.kind === "preset" || ctx.logo);
  if (icon && showIcon) {
    const { plate } = icon;
    ctx.page.pushOperators(
      setFillingRgbColor(bg.red, bg.green, bg.blue),
      ...pathOperators(new PathBuilder().roundedRect(plate.x, plate.y, plate.size, plate.size, plate.radius).toString()),
      fill(),
    );
    if (icon.kind === "preset") {
      const scale = icon.size / QR_ICON_VIEWBOX;
      ctx.page.pushOperators(pushGraphicsState(), concatTransformationMatrix(scale, 0, 0, scale, icon.x, icon.y));
      if (qrIconPaint(icon.preset) === "fill") {
        ctx.page.pushOperators(setFillingRgbColor(fg.red, fg.green, fg.blue));
        for (const d of QR_ICON_PATHS[icon.preset]) ctx.page.pushOperators(...pathOperators(d), fill());
      } else {
        ctx.page.pushOperators(
          setStrokingRgbColor(fg.red, fg.green, fg.blue),
          setLineWidth(QR_ICON_STROKE.width),
          setLineCap(LineCapStyle.Round),
          setLineJoin(LineJoinStyle.Round),
        );
        for (const d of QR_ICON_PATHS[icon.preset]) ctx.page.pushOperators(...pathOperators(d), stroke());
      }
      ctx.page.pushOperators(popGraphicsState());
    }
  }
  ctx.page.pushOperators(popGraphicsState());

  // El logo y el título, con las coordenadas de la página (pdf-lib los dibuja con y hacia arriba).
  if (icon && icon.kind === "logo" && ctx.logo) {
    drawLogo(ctx, { x: box.x + icon.x * s, y: box.y + icon.y * s, width: icon.size * s, height: icon.size * s }, "center");
  }
  const title = geometry.title;
  if (title) {
    drawText(ctx, {
      text: title.text,
      x: box.x + title.x * s,
      baseline: box.y + title.baseline * s,
      sizePt: (title.fontSize * s) / PT_TO_MM,
      bold: true,
      anchor: "middle",
      letterSpacing: 0,
      color: geometry.foreground,
    });
  }
}

function drawElements(ctx: Ctx, elements: PosterElement[], qr: QrGeometry) {
  for (const el of elements) {
    switch (el.kind) {
      case "rect":
      case "line": {
        if (el.previewOnly) break;
        const color = el.stroke ? hexToRgb(el.stroke) : null;
        if (!color) break;
        const d =
          el.kind === "rect"
            ? new PathBuilder().rect(el.x, el.y, el.width, el.height).toString()
            : `M${el.x1} ${el.y1}L${el.x2} ${el.y2}`;
        ctx.page.pushOperators(
          pushGraphicsState(),
          concatTransformationMatrix(MM_TO_PT, 0, 0, -MM_TO_PT, 0, ctx.pageHeightPt),
          setStrokingRgbColor(color.red, color.green, color.blue),
          setLineWidth(el.strokeWidth ?? 0),
          ...pathOperators(d),
          stroke(),
          popGraphicsState(),
        );
        break;
      }
      case "text":
        drawText(ctx, { ...el, bold: el.weight === "bold", color: POSTER_INK });
        break;
      case "logo":
        drawLogo(ctx, el, el.align);
        break;
      case "qr":
        drawQr(ctx, qr, el);
        break;
      case "group": {
        // Giro de 180° alrededor de (cx, cy): en pt, (x, y) → (2cx − x, 2cy − y).
        const c = toPt(ctx, el.rotate180.cx, el.rotate180.cy);
        ctx.page.pushOperators(pushGraphicsState(), concatTransformationMatrix(-1, 0, 0, -1, 2 * c.x, 2 * c.y));
        drawElements(ctx, el.children, qr);
        ctx.page.pushOperators(popGraphicsState());
        break;
      }
    }
  }
}

async function embedLogo(doc: PDFDocument, logo: LogoImage | null): Promise<PDFImage | null> {
  if (!logo) return null;
  try {
    if (logo.type === "image/png") return await doc.embedPng(logo.bytes);
    if (logo.type === "image/jpeg") return await doc.embedJpg(logo.bytes);
  } catch (error) {
    console.warn("[qr] pdf: no se pudo incrustar el logo", error instanceof Error ? error.name : "");
  }
  return null;
}

export type QrPdfInput = {
  url: string;
  design: QrDesign;
  /** Logo en PNG o JPEG (los WebP, convertidos antes con `toRasterLogo`) o `null`. */
  logo: LogoImage | null;
  businessName: string;
  shortUrl: string;
};

/**
 * PDF de `solo-qr` (página de `QR_PDF_WIDTH_MM` de ancho y el alto del bloque QR, sin
 * márgenes) o de una plantilla (su tamaño exacto).
 */
export async function renderQrPdf(input: QrPdfInput & { template: "solo-qr" | QrPosterId }): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const logo = await embedLogo(doc, input.logo);
  const geometry = printableQrGeometry(getQrGeometry(input.url, input.design, { hasLogo: logo !== null }));
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let widthMm: number;
  let heightMm: number;
  let elements: PosterElement[];
  if (input.template === "solo-qr") {
    widthMm = QR_PDF_WIDTH_MM;
    heightMm = (QR_PDF_WIDTH_MM * geometry.height) / geometry.width;
    elements = [{ kind: "qr", x: 0, y: 0, width: widthMm, height: heightMm }];
    doc.setTitle(`Código QR de la carta de ${input.businessName}`);
  } else {
    const layout = layoutPoster(input.template, {
      qr: { width: geometry.width, height: geometry.height },
      qrHasTitle: geometry.title !== null,
      hasLogo: logo !== null,
      businessName: input.businessName,
      shortUrl: input.shortUrl,
    });
    widthMm = layout.widthMm;
    heightMm = layout.heightMm;
    elements = layout.elements;
    doc.setTitle(`${getQrPosterTemplate(input.template).name}: ${input.businessName}`);
    doc.setSubject(QR_POSTER_TAGLINE);
  }

  const page = doc.addPage([widthMm * MM_TO_PT, heightMm * MM_TO_PT]);
  drawElements({ page, pageHeightPt: heightMm * MM_TO_PT, regular, bold, logo }, elements, geometry);
  doc.setCreator(PRODUCT_NAME);
  return doc.save();
}
