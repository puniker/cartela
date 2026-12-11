import type { AuthSession } from "@cartela/shared";

import {
  DAY_MS,
  SESSION_IP_MAX_LENGTH,
  SESSION_USER_AGENT_MAX_LENGTH,
  addMs,
} from "../../domain/auth";
import type { AppContext, RequestMeta } from "../context";
import type { Repositories } from "../ports";

function truncate(value: string | null, max: number): string | null {
  if (value === null || value === "") return null;
  return value.length > max ? value.slice(0, max) : value;
}

/**
 * Abre una sesión: token opaco de 32 bytes (base64url) para la cookie de la web; en BD
 * solo su SHA-256. Caducidad absoluta de `SESSION_TTL_DAYS` (sin renovación deslizante).
 */
export async function issueSession(
  repos: Repositories,
  ctx: AppContext,
  userId: string,
  meta: RequestMeta,
): Promise<AuthSession> {
  const now = ctx.clock.now();
  const token = ctx.tokens.generate();
  const expiresAt = addMs(now, ctx.settings.sessionTtlDays * DAY_MS).toISOString();

  await repos.sessions.deleteExpired(now.toISOString());
  await repos.sessions.insert({
    id: ctx.ids.uuid(),
    userId,
    tokenHash: ctx.tokens.hash(token),
    createdAt: now.toISOString(),
    expiresAt,
    lastSeenAt: now.toISOString(),
    userAgent: truncate(meta.userAgent, SESSION_USER_AGENT_MAX_LENGTH),
    ip: truncate(meta.ip, SESSION_IP_MAX_LENGTH),
  });

  return { token, expires_at: expiresAt };
}
