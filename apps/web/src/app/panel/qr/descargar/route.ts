import { requireCurrentBusiness } from "@/lib/auth/session";
import { getMenuPublicUrl, getMenuQrUrl, shortMenuUrl } from "@/lib/qr";
import { getQrDesign } from "@/lib/qr-design/api";
import { parseQrDownloadParams, qrDownloadFilename, type QrDownloadFormat } from "@/lib/qr-design/download";
import { fetchBusinessLogo, toRasterLogo } from "@/lib/qr-design/logo";
import { renderQrPdf } from "@/lib/qr-design/pdf";
import { renderQrPng } from "@/lib/qr-design/png";
import { renderQrSvg } from "@/lib/qr-design/render-svg";

/**
 * Descarga del QR del negocio actual con su **diseño guardado** (no el que se está editando):
 * `?formato=png|svg|pdf[&plantilla=solo-qr|cartel-a4|cartel-a5|tarjeta-mesa|tarjeta-plegable|pegatinas]`.
 * PNG y SVG solo con `solo-qr`. Administrador y personal. Sin sesión → login; sin negocio →
 * onboarding. El logo se descarga aquí y se incrusta (si falla, sale sin logo).
 */

const BASE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

const CONTENT_TYPES: Record<QrDownloadFormat, string> = {
  png: "image/png",
  svg: "image/svg+xml; charset=utf-8",
  pdf: "application/pdf",
};

function textResponse(status: number, message: string): Response {
  return new Response(message, { status, headers: { ...BASE_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
}

export async function GET(request: Request) {
  const { business } = await requireCurrentBusiness("/panel/qr");
  const params = parseQrDownloadParams(new URL(request.url).searchParams);
  if (!params.ok) return textResponse(400, params.error);
  const { format, template } = params;

  let design;
  try {
    design = (await getQrDesign(business.id)).design;
  } catch (error) {
    console.error("[qr] descarga: no se pudo leer el diseño", error instanceof Error ? error.message : "");
    return textResponse(502, "No se ha podido cargar el diseño del QR. Inténtalo de nuevo en unos segundos.");
  }

  // El código lleva `#qr` (contador de visitas); el texto impreso, la dirección limpia.
  const url = getMenuQrUrl(business.slug);
  // El logo solo hace falta si lo usa el QR o la plantilla (las pegatinas no lo llevan).
  const needsLogo = design.icon === "logo" || (template !== "solo-qr" && template !== "pegatinas");
  const logo = needsLogo ? await fetchBusinessLogo(business.logo_path) : null;

  let body: BodyInit;
  try {
    if (format === "svg") {
      body = renderQrSvg({
        url,
        design,
        logo: logo ? { href: logo.dataUri } : null,
        label: `Código QR que abre la carta de ${business.name}`,
      }).svg;
    } else if (format === "png") {
      const raster = logo ? await toRasterLogo(logo) : null;
      body = (await renderQrPng({ url, design, logoDataUri: raster?.dataUri ?? null })).png;
    } else {
      const pdf = await renderQrPdf({
        url,
        design,
        logo: logo ? await toRasterLogo(logo) : null,
        businessName: business.name,
        shortUrl: shortMenuUrl(getMenuPublicUrl(business.slug)),
        template,
      });
      body = new Uint8Array(pdf);
    }
  } catch (error) {
    console.error(`[qr] descarga ${format}/${template}: error al generar`, error instanceof Error ? error.message : "");
    return textResponse(500, "No se ha podido generar el fichero. Inténtalo de nuevo.");
  }

  return new Response(body, {
    headers: {
      ...BASE_HEADERS,
      "Content-Type": CONTENT_TYPES[format],
      "Content-Disposition": `attachment; filename="${qrDownloadFilename(business.slug, format, template)}"`,
    },
  });
}
