import { AUTH_TOKEN_TTL_MS, addMs, type AuthTokenPurpose } from "../../domain/auth";
import type { AppContext } from "../context";
import type { Repositories } from "../ports";

/**
 * Crea un token de un solo uso (verificación de email o restablecimiento) e invalida los
 * anteriores del mismo propósito. Devuelve el token en claro (solo va en el email).
 */
export async function createAuthToken(
  repos: Repositories,
  ctx: AppContext,
  userId: string,
  purpose: AuthTokenPurpose,
  nextPath: string | null,
): Promise<string> {
  const now = ctx.clock.now();
  await repos.authTokens.invalidateForUser(userId, purpose, now.toISOString());

  const token = ctx.tokens.generate();
  await repos.authTokens.insert({
    id: ctx.ids.uuid(),
    userId,
    purpose,
    tokenHash: ctx.tokens.hash(token),
    nextPath,
    createdAt: now.toISOString(),
    expiresAt: addMs(now, AUTH_TOKEN_TTL_MS[purpose]).toISOString(),
    usedAt: null,
  });
  return token;
}
