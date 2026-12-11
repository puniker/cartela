import "server-only";

import { getTemplates } from "@/lib/catalog/data";

import type { TemplateOption } from "./validation";

/**
 * Catálogo de plantillas (`GET /v1/catalog/templates`, cacheado) ordenado por `position`.
 * `null` si no se ha podido cargar: la página muestra el error en la sección de aspecto.
 */
export async function getTemplateOptions(): Promise<TemplateOption[] | null> {
  try {
    return await getTemplates();
  } catch {
    return null;
  }
}
