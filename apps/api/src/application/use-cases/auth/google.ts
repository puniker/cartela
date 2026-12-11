import { emailSchema, type AuthProvidersResponse, type AuthRedirectResponse, type OAuthStartResponse } from "@cartela/shared";

import { OAUTH_STATE_TTL_MS, addMs, isEmailVerified, type User } from "../../../domain/auth";
import { DomainError } from "../../../domain/errors";
import type { AppContext, RequestMeta } from "../../context";
import { toSessionUser } from "../../mappers";
import { OAuthExchangeError, type OAuthIdentity, type Repositories } from "../../ports";
import { issueSession } from "../../services/sessions";

function redirectUri(ctx: AppContext): string {
  return new URL("/auth/callback", ctx.settings.webBaseUrl).toString();
}

function assertConfigured(ctx: AppContext): void {
  if (!ctx.oauth.isConfigured) {
    throw new DomainError("oauth_unavailable", "El acceso con Google no está configurado.");
  }
}

function oauthFailed(message: string, cause?: unknown): DomainError {
  return new DomainError("oauth_failed", message, { cause });
}

/** `GET /v1/auth/providers`. */
export function getAuthProviders(ctx: AppContext): AuthProvidersResponse {
  return { password: true, google: ctx.oauth.isConfigured };
}

/**
 * `POST /v1/auth/oauth/google/start`: genera `state`, `code_verifier` (PKCE S256) y
 * `nonce`; guarda el hash del state (10 min, un solo uso) y devuelve la URL de Google.
 * La web guarda `state` en una cookie y lo compara en el callback.
 */
export async function startGoogleOAuth(ctx: AppContext, next: string | null): Promise<OAuthStartResponse> {
  assertConfigured(ctx);
  const now = ctx.clock.now();
  const state = ctx.tokens.generate();
  const codeVerifier = ctx.tokens.generate();
  const nonce = ctx.tokens.generate();

  await ctx.uow.run(async (repos) => {
    await repos.oauthStates.deleteExpired(now.toISOString());
    await repos.oauthStates.insert({
      stateHash: ctx.tokens.hash(state),
      provider: "google",
      codeVerifier,
      nonce,
      nextPath: next,
      createdAt: now.toISOString(),
      expiresAt: addMs(now, OAUTH_STATE_TTL_MS).toISOString(),
    });
  });

  const authorizationUrl = ctx.oauth.authorizationUrl({ state, codeVerifier, nonce, redirectUri: redirectUri(ctx) });
  return { authorization_url: authorizationUrl, state };
}

/**
 * Reglas de vinculación (plan, Anexo C):
 * 1. Authority `google` con ese `sub` → login.
 * 2. Usuario con ese email y el email verificado → se vincula `google`.
 * 3. Usuario con ese email SIN verificar → `account_exists_unverified`: no se vincula ni se
 *    borra nada ni se envía ningún email (evita la pre-apropiación sin quitarle la
 *    contraseña a un usuario legítimo; recuperar la contraseña verifica el email).
 * 4. No existe → se crea el usuario (verificado) con la authority `google`.
 * 5. Google dice `email_verified = false` → `oauth_failed`.
 */
async function resolveGoogleUser(
  repos: Repositories,
  ctx: AppContext,
  identity: OAuthIdentity,
  email: string,
): Promise<User> {
  const now = ctx.clock.now().toISOString();

  const linked = await repos.authorities.findBySubject("google", identity.subject);
  if (linked) {
    const user = await repos.users.findById(linked.userId);
    if (!user) throw oauthFailed("La authority de Google apunta a un usuario inexistente.");
    await repos.authorities.markUsed(linked.id, now);
    return user;
  }

  if (!identity.emailVerified) throw oauthFailed("Google no ha verificado el email de la cuenta.");

  const googleAuthority = (userId: string) => ({
    id: ctx.ids.uuid(),
    userId,
    provider: "google" as const,
    providerSubject: identity.subject,
    passwordHash: null,
    createdAt: now,
    lastUsedAt: now,
  });

  const existing = await repos.users.findByEmail(email);
  if (existing) {
    if (!isEmailVerified(existing)) {
      throw new DomainError(
        "account_exists_unverified",
        "Ya existe una cuenta sin verificar con ese email: entra con la contraseña o recupérala.",
      );
    }
    if (await repos.authorities.findForUser(existing.id, "google")) {
      throw oauthFailed("El usuario ya tiene vinculada otra cuenta de Google.");
    }
    await repos.authorities.insert(googleAuthority(existing.id));
    return existing;
  }

  const user: User = { id: ctx.ids.uuid(), email, emailVerifiedAt: now, createdAt: now, updatedAt: now };
  if (!(await repos.users.insert(user))) throw oauthFailed("No se pudo crear el usuario (email en uso).");
  await repos.authorities.insert(googleAuthority(user.id));
  return user;
}

/** `POST /v1/auth/oauth/google/callback`. */
export async function completeGoogleOAuth(
  ctx: AppContext,
  input: { code: string; state: string },
  meta: RequestMeta,
): Promise<AuthRedirectResponse> {
  assertConfigured(ctx);
  const now = ctx.clock.now().toISOString();

  const state = await ctx.uow.run((repos) => repos.oauthStates.consume(ctx.tokens.hash(input.state), now));
  if (!state) throw oauthFailed("El state de OAuth no es válido o ha caducado.");

  let identity: OAuthIdentity;
  try {
    identity = await ctx.oauth.exchangeCode({
      code: input.code,
      codeVerifier: state.codeVerifier,
      nonce: state.nonce,
      redirectUri: redirectUri(ctx),
    });
  } catch (error) {
    if (error instanceof OAuthExchangeError) throw oauthFailed(error.message, error);
    throw error;
  }

  const email = emailSchema.safeParse(identity.email);
  if (!email.success || identity.subject === "") throw oauthFailed("El id_token no trae un email o un sub válidos.");

  return ctx.uow.run(async (repos) => {
    const user = await resolveGoogleUser(repos, ctx, identity, email.data);
    const session = await issueSession(repos, ctx, user.id, meta);
    return { session, user: toSessionUser(user), next: state.nextPath };
  });
}
