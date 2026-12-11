import "server-only";

import { apiRoutes } from "@cartela/shared/api-routes";
import type { MeResponse, SessionUser } from "@cartela/shared/auth";
import { can, type MemberRole, type Permission } from "@cartela/shared/roles";
import type { BusinessSummary, Membership } from "@cartela/shared/schemas";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { apiFetch, isApiError } from "@/lib/api/server";
import { isAdminRole } from "@/lib/auth/roles";
import { CURRENT_BUSINESS_COOKIE, SESSION_COOKIE } from "@/lib/cookies";
import { getApiEnv } from "@/lib/env";
import { withNext } from "@/lib/navigation";

/*
 * Capa de acceso a sesión y negocio actual (Data Access Layer).
 *
 * - Una sola llamada a `GET /v1/me` por petición (memoizada con `React.cache`).
 * - Lee cookies: úsalo SOLO en rutas dinámicas (panel, onboarding, auth) y en server
 *   actions; nunca dentro de `'use cache'`.
 * - La autorización real la hace la API (guard de tenant + `can()`); estas comprobaciones
 *   solo dan buena UX y cortocircuitan antes de llamarla.
 */

export type { BusinessSummary, MemberRole, Membership, SessionUser };

export type CurrentBusiness = Membership & {
  user: SessionUser;
  /** Rol con permiso `business:update` (ajustes, idiomas, logo…). Texto visible: "Administrador". */
  isAdmin: boolean;
  /** Todas las membresías del usuario (para el selector de negocio). */
  memberships: Membership[];
};

/**
 * `GET /v1/me` con la cookie de sesión. `null` sin cookie, sin configuración o si la API
 * responde 401 (sesión caducada o revocada). Otros errores (red, 5xx) se lanzan.
 */
const getMe = cache(async (): Promise<MeResponse | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !getApiEnv()) return null;
  try {
    return await apiFetch<MeResponse>(apiRoutes.me(), { token });
  } catch (error) {
    if (isApiError(error) && error.status === 401) return null;
    throw error;
  }
});

/** Usuario autenticado o `null`. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => (await getMe())?.user ?? null);

/** Membresías del usuario actual, por antigüedad. `[]` si no hay sesión. */
export const getMemberships = cache(async (): Promise<Membership[]> => (await getMe())?.memberships ?? []);

/**
 * Negocio actual: el de la cookie `negocio_actual` si el usuario es miembro; si no, el primero.
 * `null` si no hay sesión o el usuario no tiene ningún negocio.
 */
export const getCurrentBusiness = cache(async (): Promise<CurrentBusiness | null> => {
  const me = await getMe();
  if (!me || me.memberships.length === 0) return null;

  const selectedId = (await cookies()).get(CURRENT_BUSINESS_COOKIE)?.value;
  const current = me.memberships.find((m) => m.business.id === selectedId) ?? me.memberships[0]!;

  return { ...current, user: me.user, isAdmin: isAdminRole(current.role), memberships: me.memberships };
});

/**
 * Para páginas del panel: garantiza sesión y negocio.
 * Sin sesión → `/login?next=<returnTo>`; sin negocio → `/onboarding`.
 */
export async function requireCurrentBusiness(returnTo = "/panel"): Promise<CurrentBusiness> {
  const user = await getCurrentUser();
  if (!user) redirect(withNext("/login", returnTo));
  const current = await getCurrentBusiness();
  if (!current) redirect("/onboarding");
  return current;
}

/** Para páginas solo del administrador (ajustes, idiomas): el personal vuelve a `/panel`. */
export async function requireAdmin(returnTo = "/panel"): Promise<CurrentBusiness> {
  const current = await requireCurrentBusiness(returnTo);
  if (!current.isAdmin) redirect("/panel");
  return current;
}

/** Para páginas que solo exigen sesión (onboarding). */
export async function requireUser(returnTo: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(withNext("/login", returnTo));
  return user;
}

/**
 * Para SERVER ACTIONS: comprueba que el usuario es miembro del negocio indicado y que su rol
 * tiene `permission` (por defecto `business:read`). No redirige: devuelve `null` y la acción
 * responde con error. La API vuelve a comprobarlo en cada llamada.
 */
export async function getMembershipFor(
  businessId: string,
  options: { permission?: Permission } = {},
): Promise<(Membership & { user: SessionUser }) | null> {
  const me = await getMe();
  if (!me) return null;
  const membership = me.memberships.find((m) => m.business.id === businessId);
  if (!membership) return null;
  if (!can(membership.role, options.permission ?? "business:read")) return null;
  return { ...membership, user: me.user };
}

/** Destino tras iniciar sesión cuando ya hay sesión: `next` o `/panel` / `/onboarding`. */
export async function getPostLoginPath(next?: string | null): Promise<string> {
  if (next) return next;
  const memberships = await getMemberships();
  return memberships.length > 0 ? "/panel" : "/onboarding";
}

/**
 * Número de negocios de una sesión recién emitida (login, Google, verificación), con su
 * token explícito: la cookie todavía no viaja en esta petición.
 */
export async function countMembershipsWithToken(token: string): Promise<number> {
  const me = await apiFetch<MeResponse>(apiRoutes.me(), { token });
  return me.memberships.length;
}
