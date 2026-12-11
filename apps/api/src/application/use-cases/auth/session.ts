import type { MeResponse } from "@cartela/shared";

import { SESSION_TOUCH_INTERVAL_MS } from "../../../domain/auth";
import { DomainError } from "../../../domain/errors";
import type { AppContext, AuthContext } from "../../context";
import { toBusinessSummary, toSessionUser } from "../../mappers";

const BEARER_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,256}$/;

function notAuthenticated(): DomainError {
  return new DomainError("not_authenticated", "Debes iniciar sesión.");
}

/** Valida el token de sesión (Bearer) y actualiza `last_seen_at` como mucho una vez por minuto. */
export async function authenticateSession(ctx: AppContext, token: string | null): Promise<AuthContext> {
  if (!token || !BEARER_TOKEN_PATTERN.test(token)) throw notAuthenticated();
  const now = ctx.clock.now();
  const tokenHash = ctx.tokens.hash(token);

  return ctx.uow.run(async (repos) => {
    const session = await repos.sessions.findActiveByTokenHash(tokenHash, now.toISOString());
    if (!session) throw notAuthenticated();
    if (now.getTime() - Date.parse(session.lastSeenAt) >= SESSION_TOUCH_INTERVAL_MS) {
      await repos.sessions.touch(session.id, now.toISOString());
    }
    return { userId: session.userId, sessionId: session.id };
  });
}

/** `GET /v1/me`: usuario y membresías por antigüedad. */
export async function getMe(ctx: AppContext, userId: string): Promise<MeResponse> {
  return ctx.uow.run(async (repos) => {
    const user = await repos.users.findById(userId);
    if (!user) throw notAuthenticated();
    const memberships = await repos.memberships.listForUser(userId);
    return {
      user: toSessionUser(user),
      memberships: memberships.map((membership) => ({
        role: membership.role,
        business: toBusinessSummary(membership.business),
      })),
    };
  });
}
