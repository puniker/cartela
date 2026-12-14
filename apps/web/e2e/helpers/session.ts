import type { Page } from "@playwright/test";

import { CURRENT_BUSINESS_COOKIE, loadState, SESSION_COOKIE } from "./state";

/**
 * Inicia sesión «sin UI» en el contexto del test: cookie httpOnly `cartela_sesion` con el token
 * del usuario (sembrado por global-setup) y, opcionalmente, `negocio_actual` con el local elegido.
 * Se lee el estado dentro del test (no al cargar el fichero: Playwright carga los tests antes del
 * globalSetup).
 */
export async function signIn(page: Page, user: "a" | "b" | "c", businessId?: string): Promise<void> {
  const { users } = loadState();
  const base = { domain: "localhost", path: "/", httpOnly: true, secure: false, sameSite: "Lax" as const };
  const cookies = [{ ...base, name: SESSION_COOKIE, value: users[user].token }];
  if (businessId) cookies.push({ ...base, name: CURRENT_BUSINESS_COOKIE, value: businessId });
  await page.context().clearCookies();
  await page.context().addCookies(cookies);
}
