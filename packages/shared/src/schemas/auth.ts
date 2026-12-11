import { z } from "zod";

import {
  EMAIL_MAX_LENGTH,
  EMAIL_PATTERN,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  isInternalPath,
  isOpaqueToken,
} from "../auth";

/** Email normalizado (recortado y en minúsculas). */
export const emailSchema = z
  .string({ error: "invalid_email" })
  .trim()
  .toLowerCase()
  .max(EMAIL_MAX_LENGTH, { error: "invalid_email" })
  .regex(EMAIL_PATTERN, { error: "invalid_email" });

/** Contraseña nueva (registro y restablecimiento). */
export const newPasswordSchema = z
  .string({ error: "weak_password" })
  .min(MIN_PASSWORD_LENGTH, { error: "weak_password" })
  .max(MAX_PASSWORD_LENGTH, { error: "weak_password" });

/** Contraseña de login: no revela la política, cualquier fallo es `invalid_credentials`. */
export const loginPasswordSchema = z
  .string({ error: "invalid_credentials" })
  .min(1, { error: "invalid_credentials" })
  .max(MAX_PASSWORD_LENGTH, { error: "invalid_credentials" });

/**
 * Ruta interna a la que volver tras verificar el email o entrar con Google.
 * La web la sanea antes (`safeNextPath`); aquí solo se exige que sea una ruta del propio
 * sitio: empieza por `/`, sin `//`, `/\`, barras invertidas ni caracteres de control.
 */
export const nextPathSchema = z.string().refine(isInternalPath);

/** Token opaco de un solo uso (verificación de email, restablecimiento): base64url. */
export const authTokenSchema = z.string({ error: "token_invalid" }).refine(isOpaqueToken, { error: "token_invalid" });

// -----------------------------------------------------------------------------
// Requests
// -----------------------------------------------------------------------------

export const signupRequestSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  accepted_privacy: z.literal(true),
  next: nextPathSchema.optional(),
});
export type SignupRequest = z.input<typeof signupRequestSchema>;

export const resendVerificationRequestSchema = z.object({
  email: emailSchema,
  next: nextPathSchema.optional(),
});
export type ResendVerificationRequest = z.input<typeof resendVerificationRequestSchema>;

export const verifyEmailRequestSchema = z.object({
  token: authTokenSchema,
});
export type VerifyEmailRequest = z.input<typeof verifyEmailRequestSchema>;

export const loginRequestSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});
export type LoginRequest = z.input<typeof loginRequestSchema>;

export const passwordResetRequestSchema = z.object({
  email: emailSchema,
});
export type PasswordResetRequest = z.input<typeof passwordResetRequestSchema>;

export const passwordResetCompleteRequestSchema = z.object({
  token: authTokenSchema,
  password: newPasswordSchema,
});
export type PasswordResetCompleteRequest = z.input<typeof passwordResetCompleteRequestSchema>;

export const oauthStartRequestSchema = z.object({
  next: nextPathSchema.optional(),
});
export type OAuthStartRequest = z.input<typeof oauthStartRequestSchema>;

export const oauthCallbackRequestSchema = z.object({
  code: z
    .string({ error: "oauth_failed" })
    .min(1, { error: "oauth_failed" })
    .max(2048, { error: "oauth_failed" }),
  state: z
    .string({ error: "oauth_failed" })
    .min(1, { error: "oauth_failed" })
    .max(256, { error: "oauth_failed" }),
});
export type OAuthCallbackRequest = z.input<typeof oauthCallbackRequestSchema>;
