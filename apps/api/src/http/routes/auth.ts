import {
  API_ROUTE_PATTERNS as routes,
  loginRequestSchema,
  oauthCallbackRequestSchema,
  oauthStartRequestSchema,
  passwordResetCompleteRequestSchema,
  passwordResetRequestSchema,
  resendVerificationRequestSchema,
  signupRequestSchema,
  verifyEmailRequestSchema,
  type PasswordResetRequestedResponse,
  type VerificationSentResponse,
} from "@cartela/shared";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";

import type { UseCases } from "../../application/use-cases";
import { SECURITY, TAGS } from "../openapi/document";
import { INTERNAL_ERRORS, SESSION_ERRORS, errorResponses } from "../openapi/errors";
import {
  authProvidersSchema,
  authRedirectSchema,
  authSuccessSchema,
  meSchema,
  noContentSchema,
  oauthStartSchema,
  resetRequestedSchema,
  verificationSentSchema,
} from "../openapi/schemas";
import type { RateLimits } from "../plugins/security";
import { authOf, requestMeta } from "../request-context";

const VERIFICATION_SENT: VerificationSentResponse = { status: "verification_sent" };
const RESET_REQUESTED: PasswordResetRequestedResponse = { status: "reset_requested" };

const tags = [TAGS.auth];

/** Auth (plan §6.2). Todas con `X-Internal-Key` y rate limit estricto. */
export function registerAuthRoutes(app: FastifyInstance, useCases: UseCases, limits: RateLimits): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const strict = { rateLimit: limits.auth };
  const email = { rateLimit: limits.authEmail };

  r.get(
    routes.authProviders,
    {
      schema: {
        tags,
        summary: "Métodos de acceso",
        description: "Indica si el acceso con Google está configurado (el de email y contraseña siempre lo está).",
        security: SECURITY.internal,
        response: { ...errorResponses(INTERNAL_ERRORS), 200: authProvidersSchema },
      },
    },
    async () => useCases.auth.getAuthProviders(),
  );

  r.post(
    routes.authSignup,
    {
      config: email,
      schema: {
        tags,
        summary: "Registro con email y contraseña",
        description:
          "Crea la cuenta y abre sesión en el acto (la verificación del email es opcional). Si el email ya tiene cuenta, con contraseña o con Google, responde `409 email_exists` sin crear nada: revela que existe, mitigado con el rate limit de 5/min. El email de verificación, con un enlace a `/auth/confirm?type=signup` de la web, se envía en segundo plano; `next` es la ruta interna a la que volver tras verificar.",
        security: SECURITY.internal,
        body: signupRequestSchema,
        response: {
          ...errorResponses(INTERNAL_ERRORS, ["validation_failed", "invalid_email", "weak_password", "email_exists"]),
          201: authSuccessSchema,
        },
      },
    },
    async (request, reply) => reply.code(201).send(await useCases.auth.signUp(request.body, requestMeta(request))),
  );

  r.post(
    routes.authResendVerification,
    {
      config: email,
      schema: {
        tags,
        summary: "Reenviar el email de verificación",
        description:
          "Si la cuenta existe, tiene contraseña y no está verificada, envía un enlace nuevo en segundo plano. Responde igual en cualquier caso.",
        security: SECURITY.internal,
        body: resendVerificationRequestSchema,
        response: {
          ...errorResponses(INTERNAL_ERRORS, ["validation_failed", "invalid_email"]),
          202: verificationSentSchema,
        },
      },
    },
    async (request, reply) => {
      await useCases.auth.resendVerification(request.body);
      return reply.code(202).send(VERIFICATION_SENT);
    },
  );

  r.post(
    routes.authVerifyEmail,
    {
      config: strict,
      schema: {
        tags,
        summary: "Verificar el email",
        description:
          "Opcional: consume el token del enlace (un solo uso, 24 h), marca el email como verificado e inicia sesión.",
        security: SECURITY.internal,
        body: verifyEmailRequestSchema,
        response: {
          ...errorResponses(INTERNAL_ERRORS, ["validation_failed", "token_invalid"]),
          200: authRedirectSchema,
        },
      },
    },
    async (request) => useCases.auth.verifyEmail(request.body.token, requestMeta(request)),
  );

  r.post(
    routes.authLogin,
    {
      config: strict,
      schema: {
        tags,
        summary: "Iniciar sesión",
        description: "Email y contraseña. No exige el email verificado.",
        security: SECURITY.internal,
        body: loginRequestSchema,
        response: {
          ...errorResponses(INTERNAL_ERRORS, ["validation_failed", "invalid_email", "invalid_credentials"]),
          200: authSuccessSchema,
        },
      },
    },
    async (request) => useCases.auth.login(request.body, requestMeta(request)),
  );

  r.post(
    routes.authLogout,
    {
      preValidation: [app.authenticate],
      schema: {
        tags,
        summary: "Cerrar sesión",
        description: "Revoca la sesión del token enviado.",
        security: SECURITY.session,
        response: { ...errorResponses(SESSION_ERRORS), 204: noContentSchema },
      },
    },
    async (request, reply) => {
      await useCases.auth.logout(authOf(request).sessionId);
      return reply.code(204).send();
    },
  );

  r.post(
    routes.authPasswordResetRequest,
    {
      config: email,
      schema: {
        tags,
        summary: "Pedir el restablecimiento de contraseña",
        description:
          "Si la cuenta existe, envía en segundo plano un enlace (un solo uso, 1 h) a `/auth/confirm?type=recovery` de la web. Responde igual en cualquier caso.",
        security: SECURITY.internal,
        body: passwordResetRequestSchema,
        response: {
          ...errorResponses(INTERNAL_ERRORS, ["validation_failed", "invalid_email"]),
          202: resetRequestedSchema,
        },
      },
    },
    async (request, reply) => {
      await useCases.auth.requestPasswordReset(request.body.email);
      return reply.code(202).send(RESET_REQUESTED);
    },
  );

  r.post(
    routes.authPasswordResetComplete,
    {
      config: strict,
      schema: {
        tags,
        summary: "Restablecer la contraseña",
        description:
          "Consume el token del enlace, cambia la contraseña (o la crea, si la cuenta solo entraba con Google), marca el email como verificado, cierra todas las sesiones abiertas e inicia una nueva.",
        security: SECURITY.internal,
        body: passwordResetCompleteRequestSchema,
        response: {
          ...errorResponses(INTERNAL_ERRORS, ["validation_failed", "token_invalid", "weak_password"]),
          200: authSuccessSchema,
        },
      },
    },
    async (request) => useCases.auth.completePasswordReset(request.body, requestMeta(request)),
  );

  r.post(
    routes.authGoogleStart,
    {
      config: strict,
      schema: {
        tags,
        summary: "Empezar el acceso con Google",
        description: "Genera `state`, nonce y PKCE (S256) y devuelve la URL de autorización de Google.",
        security: SECURITY.internal,
        body: oauthStartRequestSchema,
        response: {
          ...errorResponses(INTERNAL_ERRORS, ["validation_failed", "oauth_unavailable"]),
          200: oauthStartSchema,
        },
      },
    },
    async (request) => useCases.auth.startGoogleOAuth(request.body.next ?? null),
  );

  r.post(
    routes.authGoogleCallback,
    {
      config: strict,
      schema: {
        tags,
        summary: "Completar el acceso con Google",
        description:
          "Valida `state` (un solo uso, 10 min), canjea `code` y verifica el `id_token` (Google debe dar el email por verificado; si no, `oauth_failed`). Después: si el `sub` ya está vinculado, inicia sesión; si existe una cuenta con ese email verificado, vincula Google; si existe pero SIN verificar, responde `409 account_exists_unverified` sin vincular ni borrar nada (la web pide entrar con la contraseña o recuperarla, lo que verifica el email); si no existe, crea la cuenta ya verificada.",
        security: SECURITY.internal,
        body: oauthCallbackRequestSchema,
        response: {
          ...errorResponses(INTERNAL_ERRORS, [
            "validation_failed",
            "oauth_failed",
            "oauth_unavailable",
            "account_exists_unverified",
          ]),
          200: authRedirectSchema,
        },
      },
    },
    async (request) => useCases.auth.completeGoogleOAuth(request.body, requestMeta(request)),
  );

  r.get(
    routes.me,
    {
      preValidation: [app.authenticate],
      schema: {
        tags,
        summary: "Usuario de la sesión",
        description: "El usuario y sus locales (con su rol en cada uno).",
        security: SECURITY.session,
        response: { ...errorResponses(SESSION_ERRORS), 200: meSchema },
      },
    },
    async (request) => useCases.auth.getMe(authOf(request).userId),
  );
}
