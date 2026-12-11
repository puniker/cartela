import { isQrPosterId, type QrPosterId } from "./posters";

/*
 * Descargas del QR (`GET /panel/qr/descargar`). Módulo puro: los enlaces del editor y la
 * validación de parámetros del route handler salen de aquí.
 */

export type QrDownloadFormat = "png" | "svg" | "pdf";
export type QrDownloadTemplate = "solo-qr" | QrPosterId;

export const QR_DOWNLOAD_FORMATS: readonly QrDownloadFormat[] = ["png", "svg", "pdf"];
export const QR_DOWNLOAD_PATH = "/panel/qr/descargar";

/** Ancho del PNG en px (≥ 2048, para imprimir); el alto es proporcional (crece con el título). */
export const QR_PNG_SIZE = 2048;

/** Ancho de la página del PDF de `solo-qr` (ux.md §5.1: «10 cm de ancho»). */
export const QR_PDF_WIDTH_MM = 100;

/** Enlace de descarga: `/panel/qr/descargar?formato=…[&plantilla=…]` (sin `plantilla` = `solo-qr`). */
export function qrDownloadHref(format: QrDownloadFormat, template?: QrDownloadTemplate): string {
  const params = new URLSearchParams({ formato: format });
  if (template && template !== "solo-qr") params.set("plantilla", template);
  return `${QR_DOWNLOAD_PATH}?${params.toString()}`;
}

export type QrDownloadRequest =
  | { ok: true; format: QrDownloadFormat; template: QrDownloadTemplate }
  | { ok: false; error: string };

/**
 * Valida los parámetros de la descarga. `plantilla` es opcional (`solo-qr`); PNG y SVG solo
 * existen para `solo-qr` (las plantillas son PDF).
 */
export function parseQrDownloadParams(params: URLSearchParams): QrDownloadRequest {
  const format = params.get("formato");
  const template = params.get("plantilla") ?? "solo-qr";
  if (!format || !(QR_DOWNLOAD_FORMATS as readonly string[]).includes(format)) {
    return { ok: false, error: "Formato no válido. Usa ?formato=png, ?formato=svg o ?formato=pdf." };
  }
  if (template !== "solo-qr" && !isQrPosterId(template)) {
    return { ok: false, error: "Plantilla no válida." };
  }
  if (template !== "solo-qr" && format !== "pdf") {
    return { ok: false, error: "Las plantillas solo se descargan en PDF (?formato=pdf)." };
  }
  return { ok: true, format: format as QrDownloadFormat, template };
}

/** Nombre del fichero: `qr-carta-<slug>[-<plantilla>].<ext>`. */
export function qrDownloadFilename(slug: string, format: QrDownloadFormat, template: QrDownloadTemplate): string {
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, "") || "local";
  return `qr-carta-${safeSlug}${template === "solo-qr" ? "" : `-${template}`}.${format}`;
}
