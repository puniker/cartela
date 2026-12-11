"use server";

import { apiRoutes } from "@cartela/shared/api-routes";
import type { BusinessSummary } from "@cartela/shared/schemas";
import { cookies } from "next/headers";

import type { ActionResult } from "@/lib/actions";
import { apiFetch, isApiError } from "@/lib/api/server";
import { getCurrentUser } from "@/lib/auth/session";
import { CURRENT_BUSINESS_COOKIE, ONE_YEAR_SECONDS } from "@/lib/cookies";
import { mapApiError, mapFieldErrors, messageForCode } from "@/lib/errors";
import { revalidateMenu } from "@/lib/menu/revalidate";
import { getSlugProblem, SLUG_PROBLEM_MESSAGES } from "@/lib/slug";
import { validateBusinessBasics } from "@/lib/validation";

export type CreateBusinessInput = { name: string; slug: string; location?: string | null };

/** Campo del formulario al que pertenece cada código de error de `POST /v1/businesses`. */
const FIELD_BY_CODE: Record<string, string> = {
  slug_taken: "slug",
  slug_invalid: "slug",
  slug_reserved: "slug",
  invalid_name: "name",
  invalid_location: "location",
};

/**
 * Crea el negocio (`POST /v1/businesses`: negocio + membresía `admin` en una transacción),
 * lo deja como negocio actual y revalida la carta (por si ese slug estaba cacheado como 404).
 * El logo se sube después desde el cliente y se guarda con `setBusinessLogoAction`.
 */
export async function createBusinessAction(
  input: CreateBusinessInput,
): Promise<ActionResult<{ businessId: string; slug: string }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: messageForCode("not_authenticated") };

  const name = String(input?.name ?? "").trim();
  const slug = String(input?.slug ?? "").trim().toLowerCase();
  const location = String(input?.location ?? "").trim();

  const fieldErrors = validateBusinessBasics({ name, location });
  const slugProblem = getSlugProblem(slug);
  if (slugProblem) fieldErrors.slug = SLUG_PROBLEM_MESSAGES[slugProblem];
  if (Object.keys(fieldErrors).length) {
    return { ok: false, error: "Revisa los campos marcados.", fieldErrors };
  }

  let business: BusinessSummary;
  try {
    business = await apiFetch<BusinessSummary>(apiRoutes.businesses(), {
      method: "POST",
      body: { name, slug, ...(location ? { location } : {}) },
    });
  } catch (error) {
    const message = mapApiError(error);
    if (!isApiError(error)) return { ok: false, error: message };
    const field = FIELD_BY_CODE[error.code];
    const apiFieldErrors = mapFieldErrors(error.fieldErrors);
    if (field) apiFieldErrors[field] ??= message;
    return Object.keys(apiFieldErrors).length
      ? { ok: false, error: message, fieldErrors: apiFieldErrors }
      : { ok: false, error: message };
  }

  (await cookies()).set(CURRENT_BUSINESS_COOKIE, business.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR_SECONDS,
  });

  revalidateMenu(business.id, { slugs: [business.slug] });
  return { ok: true, data: { businessId: business.id, slug: business.slug } };
}
