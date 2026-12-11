import "server-only";

import type { QrDesign } from "@cartela/shared/qr";
import { ImageResponse } from "next/og";

import { QR_PNG_SIZE } from "./download";
import { getQrGeometry } from "./geometry";
import { isSafeLogoHref, serializeQrSvg } from "./render-svg";
import { toPngTitleText } from "./text";

/*
 * PNG del QR (solo servidor) con `next/og` (satori + resvg/sharp, sin dependencias nuevas).
 *
 * El símbolo es el mismo SVG de `renderQrSvg`, sin el `<text>` del título: dentro de una
 * imagen SVG el rasterizador no tiene fuentes fiables (resvg no carga ninguna; librsvg usa las
 * del sistema, que en Vercel casi no hay). El título lo compone satori con Geist (la fuente
 * que trae `next/og`) en la misma caja y con el mismo tamaño que en el SVG, con los mismos
 * caracteres que el PDF (`toPngTitleText`): sin peticiones a CDN externos.
 */

/** Grosor del trazo que imita el semibold del SVG (satori solo tiene Geist Regular). */
const TITLE_STROKE_EM = 0.025;

export type QrPngInput = {
  url: string;
  design: QrDesign;
  /** `data:` URI del logo en PNG o JPEG (los WebP, convertidos antes con `toRasterLogo`) o `null`. */
  logoDataUri: string | null;
};

export async function renderQrPng(input: QrPngInput): Promise<{ png: Uint8Array<ArrayBuffer>; width: number; height: number }> {
  const logoHref = input.logoDataUri && isSafeLogoHref(input.logoDataUri) ? input.logoDataUri : null;
  const geometry = getQrGeometry(input.url, input.design, { hasLogo: logoHref !== null });
  const width = QR_PNG_SIZE;
  const scale = width / geometry.width;
  const height = Math.round(geometry.height * scale);
  const svg = serializeQrSvg(geometry, { logoHref, includeTitle: false });
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  // Sin glifos que falten en Geist: satori no descarga nada de fuera (emojis, otras fuentes).
  const titleText = geometry.title ? toPngTitleText(geometry.title.text) : "";
  const title = titleText ? geometry.title : null;

  const response = new ImageResponse(
    (
      <div style={{ display: "flex", position: "relative", width, height, backgroundColor: geometry.background }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- satori: imagen rasterizada, no HTML */}
        <img src={src} width={width} height={height} style={{ position: "absolute", left: 0, top: 0, width, height }} />
        {title ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: title.boxTop * scale,
              width,
              height: title.boxHeight * scale,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: geometry.foreground,
              fontSize: title.fontSize * scale,
              lineHeight: 1.2,
              whiteSpace: "nowrap",
              WebkitTextStroke: `${title.fontSize * scale * TITLE_STROKE_EM}px ${geometry.foreground}`,
            }}
          >
            {titleText}
          </div>
        ) : null}
      </div>
    ),
    { width, height },
  );
  const png = new Uint8Array(await response.arrayBuffer());
  return { png, width, height };
}
