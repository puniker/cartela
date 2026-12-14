import type { QrDesign } from "@cartela/shared/qr";

import { getQrGeometry, type QrGeometry } from "./geometry";
import { QR_ICON_PATHS, QR_ICON_STROKE, QR_ICON_VIEWBOX, qrIconPaint } from "./icons";
import { formatNumber } from "./path";
import { escapeXml } from "./text";

/*
 * SVG del QR con su diseño. Módulo PURO (sin `server-only`): la vista previa del editor, las
 * miniaturas de las plantillas y la descarga SVG salen de aquí.
 *
 * Se inserta en línea en el DOM (varias copias a la vez): sin atributos `id` ni referencias
 * `url(#…)`, todo el texto escapado y los colores validados (`HEX_COLOR_PATTERN`). Lleva
 * `viewBox` y su tamaño intrínseco; el tamaño final lo pone el CSS.
 */

/** URL pública del logo (vista previa) o `data:` URI (descargas: SVG autocontenido). */
export type QrLogoSource = { href: string } | null;

export type QrRenderInput = {
  url: string;
  design: QrDesign;
  logo: QrLogoSource;
  /** Nombre accesible (`<title>`). Por defecto «Código QR de la carta». */
  label?: string;
};

export type QrRenderResult = { svg: string; width: number; height: number; ecc: "Q" | "H" };

/**
 * Familia del título en la vista previa y la descarga SVG. Geist no es la letra del panel (es
 * Hanken Grotesk): es la que trae `next/og` y con la que satori compone el título del PNG
 * (png.tsx); si está instalada, SVG y PNG coinciden. Si no, Arial/Helvetica (métricas de geometry.ts).
 */
export const QR_TITLE_FONT_FAMILY = "Geist, 'Geist Fallback', Arial, Helvetica, sans-serif";
/** Familia de las plantillas imprimibles (misma que el PDF: Helvetica estándar). */
export const QR_PRINT_FONT_FAMILY = "Helvetica, Arial, sans-serif";

const DEFAULT_LABEL = "Código QR de la carta";

/**
 * Solo se aceptan `data:` de imagen rasterizada (PNG, JPEG, WebP) y URLs http(s). Cualquier
 * otra cosa (p. ej. `javascript:` o un SVG) hace que el logo no se dibuje.
 */
export function isSafeLogoHref(href: string): boolean {
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(href) || /^https?:\/\/[^\s"'<>]+$/i.test(href);
}

export type SerializeOptions = {
  logoHref: string | null;
  /** Texto del `<title>`. Solo en el SVG raíz (`nested: false`). */
  label?: string;
  fontFamily?: string;
  /** `false` = sin `<text>` del título (el PNG lo dibuja aparte); el lienzo no cambia. */
  includeTitle?: boolean;
  /**
   * SVG anidado en otro (plantillas): sin `xmlns`, `role` ni `<title>`, colocado en
   * `x`/`y` con el tamaño `width`/`height` (unidades del SVG padre).
   */
  nested?: { x: number; y: number; width: number; height: number };
};

/** Serializa una geometría a SVG. Determinista. */
export function serializeQrSvg(geometry: QrGeometry, options: SerializeOptions): string {
  const f = formatNumber;
  const { width, height, foreground: fg, background: bg } = geometry;
  const parts: string[] = [];

  if (options.nested) {
    const { x, y, width: w, height: h } = options.nested;
    parts.push(`<svg x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(width)} ${f(height)}">`);
  } else {
    parts.push(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(width)} ${f(height)}" width="${f(width)}" height="${f(height)}" role="img">`,
      `<title>${escapeXml(options.label?.trim() || DEFAULT_LABEL)}</title>`,
    );
  }

  parts.push(`<rect width="${f(width)}" height="${f(height)}" fill="${bg}"/>`);
  if (geometry.modulesPath) parts.push(`<path fill="${fg}" d="${geometry.modulesPath}"/>`);
  parts.push(`<path fill="${fg}" d="${geometry.eyesPath}"/>`);

  const icon = geometry.icon;
  const logoHref = options.logoHref && isSafeLogoHref(options.logoHref) ? options.logoHref : null;
  if (icon && (icon.kind === "preset" || logoHref)) {
    const { plate } = icon;
    parts.push(
      `<rect x="${f(plate.x)}" y="${f(plate.y)}" width="${f(plate.size)}" height="${f(plate.size)}" rx="${f(plate.radius)}" fill="${bg}"/>`,
    );
    if (icon.kind === "logo" && logoHref) {
      parts.push(
        `<image href="${escapeXml(logoHref)}" x="${f(icon.x)}" y="${f(icon.y)}" width="${f(icon.size)}" height="${f(icon.size)}" preserveAspectRatio="xMidYMid meet"/>`,
      );
    } else if (icon.kind === "preset") {
      const scale = icon.size / QR_ICON_VIEWBOX;
      const paint =
        qrIconPaint(icon.preset) === "fill"
          ? `fill="${fg}"`
          : `fill="none" stroke="${fg}" stroke-width="${QR_ICON_STROKE.width}" stroke-linecap="${QR_ICON_STROKE.linecap}" stroke-linejoin="${QR_ICON_STROKE.linejoin}"`;
      parts.push(
        `<g transform="translate(${f(icon.x)} ${f(icon.y)}) scale(${formatScale(scale)})" ${paint}>`,
        ...QR_ICON_PATHS[icon.preset].map((d) => `<path d="${d}"/>`),
        "</g>",
      );
    }
  }

  const title = geometry.title;
  if (title && options.includeTitle !== false) {
    parts.push(
      `<text x="${f(title.x)}" y="${f(title.baseline)}" font-family="${escapeXml(options.fontFamily ?? QR_TITLE_FONT_FAMILY)}" font-size="${f(title.fontSize)}" font-weight="600" text-anchor="middle" fill="${fg}">${escapeXml(title.text)}</text>`,
    );
  }

  parts.push("</svg>");
  return parts.join("");
}

/** Escala con 4 decimales (los iconos miden unas decenas de unidades: 2 decimales se quedan cortos). */
function formatScale(value: number): string {
  return String(Math.round(value * 10000) / 10000);
}

/** SVG del QR con el diseño. Puro y determinista: misma entrada → mismo string. */
export function renderQrSvg(input: QrRenderInput): QrRenderResult {
  const logoHref = input.logo && isSafeLogoHref(input.logo.href) ? input.logo.href : null;
  const geometry = getQrGeometry(input.url, input.design, { hasLogo: logoHref !== null });
  const svg = serializeQrSvg(geometry, { logoHref, label: input.label });
  return { svg, width: geometry.width, height: geometry.height, ecc: geometry.ecc };
}

/** `data:` URI de un SVG para usarlo en `<img src>` sin inyectar HTML. */
export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
