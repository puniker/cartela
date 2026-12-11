import "server-only";

import { MAX_IMAGE_BYTES, type AllowedImageType } from "@cartela/shared/images";

import { getLogoUrl } from "@/lib/api/files";

/*
 * Logo del negocio para las descargas (solo servidor): se descarga de la API (`/files/...`)
 * y se incrusta como `data:` URI para que el SVG sea autocontenido. Si falla (red, tipo no
 * admitido, demasiado grande) se devuelve `null` y la descarga sale sin logo, nunca un 500.
 */

export type LogoImage = { bytes: Uint8Array; type: AllowedImageType; dataUri: string };

const LOGO_TIMEOUT_MS = 5_000;

/** Tipo real por la firma del fichero (no por la extensión ni la cabecera). */
export function sniffImageType(bytes: Uint8Array): AllowedImageType | null {
  const startsWith = (signature: number[], offset = 0) => signature.every((b, i) => bytes[offset + i] === b);
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

export function toLogoImage(bytes: Uint8Array): LogoImage | null {
  const type = sniffImageType(bytes);
  if (!type) return null;
  return { bytes, type, dataUri: `data:${type};base64,${Buffer.from(bytes).toString("base64")}` };
}

/**
 * El logo en PNG o JPEG: los WebP se convierten a PNG con `sharp`. Hace falta para el PDF
 * (pdf-lib solo incrusta PNG y JPEG) y para el PNG (`next/og` no pinta WebP: ni satori con
 * librsvg ni resvg). `sharp` ya lo instala Next para `next/image`; se declara explícito con
 * la misma versión. `null` si la conversión falla (la descarga sale sin logo).
 */
export async function toRasterLogo(logo: LogoImage): Promise<LogoImage | null> {
  if (logo.type !== "image/webp") return logo;
  try {
    const { default: sharp } = await import("sharp");
    const png = await sharp(logo.bytes, { limitInputPixels: 50_000_000 }).png().toBuffer();
    return toLogoImage(new Uint8Array(png));
  } catch (error) {
    console.warn("[qr] logo: no se pudo convertir de WebP a PNG", error instanceof Error ? error.name : "");
    return null;
  }
}

/** Descarga el logo del negocio. `null` si no tiene o si algo falla (se registra en el log). */
export async function fetchBusinessLogo(logoPath: string | null | undefined): Promise<LogoImage | null> {
  const url = getLogoUrl(logoPath);
  if (!url) return null;
  try {
    const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(LOGO_TIMEOUT_MS) });
    if (!response.ok) {
      console.warn(`[qr] logo: ${response.status}`);
      return null;
    }
    const declared = Number(response.headers.get("content-length") ?? 0);
    if (declared > MAX_IMAGE_BYTES.logo) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES.logo) return null;
    const logo = toLogoImage(bytes);
    if (!logo) console.warn("[qr] logo: tipo de imagen no admitido");
    return logo;
  } catch (error) {
    console.warn("[qr] logo: sin respuesta", error instanceof Error ? error.name : "");
    return null;
  }
}
