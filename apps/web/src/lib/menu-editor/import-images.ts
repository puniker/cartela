import {
  IMPORT_CLIENT_TOTAL_BYTES,
  IMPORT_IMAGE_MAX_SIDE,
  IMPORT_MAX_IMAGES,
  IMPORT_MAX_IMAGE_BYTES,
} from "@cartela/shared/menu-import";

/*
 * Reducción de las fotos en el NAVEGADOR antes de enviarlas (lado mayor 1600 px, JPEG). La
 * lógica de tamaños y de calidad es pura y se prueba en Node; el dibujo en canvas
 * (`browserPhotoPreparer`) solo existe en el navegador.
 */

export const IMPORT_ACCEPT = "image/png,image/jpeg,image/webp";
export const IMPORT_ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

/** Calidades JPEG que se prueban, de mejor a peor, hasta que el total quepa. */
export const JPEG_QUALITIES = [0.85, 0.72, 0.6, 0.48, 0.36] as const;

/** Tamaño reducido: el lado mayor como máximo `maxSide`; nunca se amplía. */
export function fitWithin(width: number, height: number, maxSide: number = IMPORT_IMAGE_MAX_SIDE): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide || longest <= 0) return { width, height };
  const scale = maxSide / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Fotos que caben al añadir: se conservan las primeras (hasta 6 en total). */
export function addPhotos<T>(current: readonly T[], added: readonly T[]): { photos: T[]; overflow: boolean } {
  const room = Math.max(0, IMPORT_MAX_IMAGES - current.length);
  return { photos: [...current, ...added.slice(0, room)], overflow: added.length > room };
}

/** Una foto no se puede abrir en el navegador (formato roto o no admitido). */
export class UnreadablePhotoError extends Error {
  constructor(readonly fileName: string) {
    super(`No se pudo abrir ${fileName}`);
    this.name = "UnreadablePhotoError";
  }
}

export function unreadablePhotoMessage(name: string): string {
  return `No hemos podido abrir «${name}». Prueba con otra foto en formato PNG, JPG o WebP.`;
}

/** Prepara una foto (decodifica y escala una vez) y devuelve cómo codificarla a una calidad. */
export type PhotoPreparer = (file: File) => Promise<(quality: number) => Promise<Blob>>;

export type ReducedPhotos =
  | { ok: true; files: File[]; quality: number; totalBytes: number }
  | { ok: false; reason: "too_big" };

function jpegName(index: number): string {
  return `foto-${index + 1}.jpg`;
}

/**
 * Reduce todas las fotos a JPEG y, si el total supera ~4 MB (límite de cuerpo de Vercel), baja la
 * calidad paso a paso hasta que quepa. Si ni con la menor calidad cabe, `too_big`. Cada foto
 * reducida tampoco puede pasar de 5 MB (límite de la API).
 */
export async function reducePhotos(
  files: readonly File[],
  prepare: PhotoPreparer,
  options: { onProgress?: (done: number, total: number) => void; totalLimit?: number } = {},
): Promise<ReducedPhotos> {
  const totalLimit = options.totalLimit ?? IMPORT_CLIENT_TOTAL_BYTES;
  const encoders: Array<(quality: number) => Promise<Blob>> = [];
  for (const [index, file] of files.entries()) {
    encoders.push(await prepare(file));
    options.onProgress?.(index + 1, files.length);
  }

  for (const quality of JPEG_QUALITIES) {
    const blobs: Blob[] = [];
    for (const encode of encoders) blobs.push(await encode(quality));
    const totalBytes = blobs.reduce((sum, blob) => sum + blob.size, 0);
    if (totalBytes <= totalLimit && blobs.every((blob) => blob.size <= IMPORT_MAX_IMAGE_BYTES)) {
      return {
        ok: true,
        quality,
        totalBytes,
        files: blobs.map((blob, index) => new File([blob], jpegName(index), { type: "image/jpeg" })),
      };
    }
  }
  return { ok: false, reason: "too_big" };
}

/** Decodificación y escalado con canvas (solo navegador). */
export const browserPhotoPreparer: PhotoPreparer = async (file) => {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new UnreadablePhotoError(file.name);
  }
  const { width, height } = fitWithin(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new UnreadablePhotoError(file.name);
  // Fondo blanco: un PNG con transparencia no debe quedar negro al pasar a JPEG.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return (quality) =>
    new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new UnreadablePhotoError(file.name))),
        "image/jpeg",
        quality,
      );
    });
};

/** ¿Es un tipo que el navegador debe aceptar como foto de la carta? */
export function isAcceptedPhoto(file: { type: string }): boolean {
  return (IMPORT_ACCEPTED_TYPES as readonly string[]).includes(file.type);
}
