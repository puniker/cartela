import type { AuthSuccessResponse } from "@cartela/shared";

import { DomainError } from "../../../domain/errors";
import type { AppContext, RequestMeta } from "../../context";
import { toSessionUser } from "../../mappers";
import { issueSession } from "../../services/sessions";

function invalidCredentials(): DomainError {
  return new DomainError("invalid_credentials", "Email o contraseña incorrectos.");
}

/**
 * `POST /v1/auth/login`. Siempre se verifica un hash (el ficticio si el usuario no existe
 * o no tiene contraseña) para igualar tiempos. No exige el email verificado (plan, Anexo C).
 */
export async function login(
  ctx: AppContext,
  input: { email: string; password: string },
  meta: RequestMeta,
): Promise<AuthSuccessResponse> {
  const found = await ctx.uow.run(async (repos) => {
    const user = await repos.users.findByEmail(input.email);
    const authority = user ? await repos.authorities.findForUser(user.id, "password") : null;
    return { user, authority };
  });

  const hash = found.authority?.passwordHash ?? (await ctx.passwords.dummyHash());
  const passwordMatches = await ctx.passwords.verify(hash, input.password);

  const { user, authority } = found;
  if (!user || !authority || !passwordMatches) throw invalidCredentials();

  return ctx.uow.run(async (repos) => {
    await repos.authorities.markUsed(authority.id, ctx.clock.now().toISOString());
    const session = await issueSession(repos, ctx, user.id, meta);
    return { session, user: toSessionUser(user) };
  });
}

/** `POST /v1/auth/logout`: borra la sesión actual. */
export async function logout(ctx: AppContext, sessionId: string): Promise<void> {
  await ctx.uow.run((repos) => repos.sessions.delete(sessionId));
}
