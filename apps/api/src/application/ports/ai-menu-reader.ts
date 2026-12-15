import type { AllowedImageType } from "@cartela/shared";

export type AiMenuImage = { bytes: Uint8Array; contentType: AllowedImageType };

/**
 * El proveedor de IA no pudo leer la carta (red, respuesta no 2xx, no JSON, timeout o sin
 * configurar). El caso de uso lo traduce a `ai_unavailable`.
 */
export class AiMenuReaderError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AiMenuReaderError";
  }
}

/**
 * Lee las fotos de una carta y devuelve el JSON propuesto SIN validar (`unknown`): la forma
 * la comprueba y normaliza el dominio. Las fotos solo viven en memoria durante la llamada.
 */
export interface AiMenuReader {
  readMenu(images: readonly AiMenuImage[]): Promise<unknown>;
}
