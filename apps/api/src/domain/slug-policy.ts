import { slugError, type SlugAvailabilityReason } from "@cartela/shared";

import { DomainError } from "./errors";

/** Consulta de ocupación de slugs (negocios y redirecciones de cualquier tenant). */
export interface SlugLookup {
  /**
   * `true` si el slug lo usa otro negocio o está en las redirecciones de otro negocio
   * (protege los QR impresos). `exceptBusinessId` = negocio que lo quiere usar.
   */
  isSlugTaken(slug: string, exceptBusinessId: string | null): Promise<boolean>;
}

/**
 * Reglas de slug (antiguo `private.slug_error`), en el mismo orden que la BD:
 * formato → reservados → ocupado. El slug llega ya normalizado (minúsculas, sin espacios).
 */
export const SlugPolicy = {
  async evaluate(
    slug: string,
    exceptBusinessId: string | null,
    lookup: SlugLookup,
  ): Promise<SlugAvailabilityReason | null> {
    const formatError = slugError(slug);
    if (formatError) return formatError;
    return (await lookup.isSlugTaken(slug, exceptBusinessId)) ? "slug_taken" : null;
  },

  async assertAvailable(slug: string, exceptBusinessId: string | null, lookup: SlugLookup): Promise<void> {
    const problem = await SlugPolicy.evaluate(slug, exceptBusinessId, lookup);
    if (problem) throw new DomainError(problem, `El slug no está disponible (${problem}).`);
  },
};
