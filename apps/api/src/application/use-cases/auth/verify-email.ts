import type { AuthRedirectResponse } from "@cartela/shared";

import { DomainError } from "../../../domain/errors";
import type { AppContext, RequestMeta } from "../../context";
import { toSessionUser } from "../../mappers";
import { issueSession } from "../../services/sessions";

/** `POST /v1/auth/verify-email`: consume el token, marca el email verificado y abre sesión. */
export async function verifyEmail(ctx: AppContext, token: string, meta: RequestMeta): Promise<AuthRedirectResponse> {
  const now = ctx.clock.now().toISOString();
  const tokenHash = ctx.tokens.hash(token);

  return ctx.uow.run(async (repos) => {
    const authToken = await repos.authTokens.consume(tokenHash, "email_verification", now);
    if (!authToken) throw new DomainError("token_invalid", "El enlace de verificación no es válido o ha caducado.");

    const user = await repos.users.findById(authToken.userId);
    if (!user) throw new DomainError("token_invalid", "El usuario del token no existe.");

    if (user.emailVerifiedAt === null) await repos.users.markEmailVerified(user.id, now);
    const session = await issueSession(repos, ctx, user.id, meta);

    return {
      session,
      user: toSessionUser({ ...user, emailVerifiedAt: user.emailVerifiedAt ?? now }),
      next: authToken.nextPath,
    };
  });
}
