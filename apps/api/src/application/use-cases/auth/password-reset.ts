import type { AuthSuccessResponse } from "@cartela/shared";

import { DomainError } from "../../../domain/errors";
import type { AppContext, RequestMeta } from "../../context";
import { toSessionUser } from "../../mappers";
import { recoveryEmail } from "../../services/auth-emails";
import { createAuthToken } from "../../services/auth-tokens";
import { issueSession } from "../../services/sessions";

/**
 * `POST /v1/auth/password-reset/request`: si el usuario existe (también si solo entra con
 * Google) le envía el enlace, en segundo plano. Respuesta siempre igual.
 */
export async function requestPasswordReset(ctx: AppContext, email: string): Promise<void> {
  const token = await ctx.uow.run(async (repos) => {
    const user = await repos.users.findByEmail(email);
    if (!user) return null;
    return createAuthToken(repos, ctx, user.id, "password_reset", null);
  });

  if (token) await ctx.emails.send(recoveryEmail(ctx.settings, email, token));
}

/**
 * `POST /v1/auth/password-reset/complete`:
 * - fija la contraseña (crea la authority `password` si no la tenía: así se vincula
 *   email + contraseña a una cuenta de Google);
 * - marca el email como verificado (el enlace llegó a su buzón);
 * - revoca TODAS las sesiones del usuario y abre una nueva.
 */
export async function completePasswordReset(
  ctx: AppContext,
  input: { token: string; password: string },
  meta: RequestMeta,
): Promise<AuthSuccessResponse> {
  const passwordHash = await ctx.passwords.hash(input.password);
  const now = ctx.clock.now().toISOString();
  const tokenHash = ctx.tokens.hash(input.token);

  return ctx.uow.run(async (repos) => {
    const authToken = await repos.authTokens.consume(tokenHash, "password_reset", now);
    if (!authToken) throw new DomainError("token_invalid", "El enlace para restablecer la contraseña no es válido o ha caducado.");

    const user = await repos.users.findById(authToken.userId);
    if (!user) throw new DomainError("token_invalid", "El usuario del token no existe.");

    const authority = await repos.authorities.findForUser(user.id, "password");
    if (authority) {
      await repos.authorities.updatePasswordHash(user.id, passwordHash);
    } else {
      await repos.authorities.insert({
        id: ctx.ids.uuid(),
        userId: user.id,
        provider: "password",
        providerSubject: user.id,
        passwordHash,
        createdAt: now,
        lastUsedAt: null,
      });
    }

    if (user.emailVerifiedAt === null) await repos.users.markEmailVerified(user.id, now);
    await repos.authTokens.invalidateForUser(user.id, "password_reset", now);
    await repos.sessions.deleteForUser(user.id);

    const session = await issueSession(repos, ctx, user.id, meta);
    return { session, user: toSessionUser({ ...user, emailVerifiedAt: user.emailVerifiedAt ?? now }) };
  });
}
