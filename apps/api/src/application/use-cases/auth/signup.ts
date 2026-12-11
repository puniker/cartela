import type { AuthSuccessResponse, resendVerificationRequestSchema, signupRequestSchema } from "@cartela/shared";
import type { z } from "zod";

import { isEmailVerified } from "../../../domain/auth";
import { DomainError } from "../../../domain/errors";
import type { AppContext, RequestMeta } from "../../context";
import { toSessionUser } from "../../mappers";
import { verificationEmail } from "../../services/auth-emails";
import { createAuthToken } from "../../services/auth-tokens";
import { issueSession } from "../../services/sessions";

type SignUpInput = Pick<z.output<typeof signupRequestSchema>, "email" | "password" | "next">;

function emailExists(): DomainError {
  return new DomainError("email_exists", "Ya existe una cuenta con ese email.");
}

/**
 * `POST /v1/auth/signup` (plan, Anexo C): crea el usuario (sin verificar) con la authority
 * `password` y abre sesión en el acto. Si el email ya tiene cuenta (con cualquier
 * authority) → `email_exists` sin crear nada. El email de verificación es opcional y se
 * envía en segundo plano, tras el commit.
 */
export async function signUp(ctx: AppContext, input: SignUpInput, meta: RequestMeta): Promise<AuthSuccessResponse> {
  const passwordHash = await ctx.passwords.hash(input.password);
  const now = ctx.clock.now().toISOString();

  const { result, token } = await ctx.uow.run(async (repos) => {
    if (await repos.users.findByEmail(input.email)) throw emailExists();

    const user = { id: ctx.ids.uuid(), email: input.email, emailVerifiedAt: null, createdAt: now, updatedAt: now };
    if (!(await repos.users.insert(user))) throw emailExists();

    await repos.authorities.insert({
      id: ctx.ids.uuid(),
      userId: user.id,
      provider: "password",
      providerSubject: user.id,
      passwordHash,
      createdAt: now,
      lastUsedAt: now,
    });

    const verificationToken = await createAuthToken(repos, ctx, user.id, "email_verification", input.next ?? null);
    const session = await issueSession(repos, ctx, user.id, meta);
    return { result: { session, user: toSessionUser(user) }, token: verificationToken };
  });

  await ctx.emails.send(verificationEmail(ctx.settings, input.email, token));
  return result;
}

type ResendInput = Pick<z.output<typeof resendVerificationRequestSchema>, "email" | "next">;

/**
 * `POST /v1/auth/resend-verification`: solo si el usuario existe, no está verificado y
 * tiene contraseña. Respuesta siempre igual; el email va en segundo plano.
 */
export async function resendVerification(ctx: AppContext, input: ResendInput): Promise<void> {
  const token = await ctx.uow.run(async (repos) => {
    const user = await repos.users.findByEmail(input.email);
    if (!user || isEmailVerified(user)) return null;
    if (!(await repos.authorities.findForUser(user.id, "password"))) return null;
    return createAuthToken(repos, ctx, user.id, "email_verification", input.next ?? null);
  });

  if (token) await ctx.emails.send(verificationEmail(ctx.settings, input.email, token));
}
