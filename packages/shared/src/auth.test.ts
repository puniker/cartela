import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "./auth";
import { issuesToApiError } from "./errors";
import {
  loginRequestSchema,
  oauthCallbackRequestSchema,
  passwordResetCompleteRequestSchema,
  signupRequestSchema,
  verifyEmailRequestSchema,
} from "./schemas";

const TOKEN = "q3Z0bG9yZW0taXBzdW0tZG9sb3Itc2l0LWFtZXQ";

function code(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) throw new Error("Se esperaba un error");
  return issuesToApiError(result.error.issues).code;
}

describe("signup", () => {
  const valid = { email: "  Ana@Example.COM ", password: "12345678", accepted_privacy: true };

  it("normaliza el email", () => {
    expect(signupRequestSchema.parse(valid)).toEqual({ ...valid, email: "ana@example.com" });
  });

  it("límites de contraseña", () => {
    expect(MIN_PASSWORD_LENGTH).toBe(8);
    expect(MAX_PASSWORD_LENGTH).toBe(128);
    expect(code(signupRequestSchema, { ...valid, password: "1234567" })).toBe("weak_password");
    expect(code(signupRequestSchema, { ...valid, password: "x".repeat(129) })).toBe("weak_password");
    expect(signupRequestSchema.safeParse({ ...valid, password: "x".repeat(128) }).success).toBe(true);
  });

  it("email no válido", () => {
    for (const email of ["ana", "ana@example", "a b@example.com", `${"a".repeat(250)}@x.es`, 3]) {
      expect(code(signupRequestSchema, { ...valid, email })).toBe("invalid_email");
    }
  });

  it("hay que aceptar la privacidad", () => {
    expect(code(signupRequestSchema, { ...valid, accepted_privacy: false })).toBe("validation_failed");
    expect(code(signupRequestSchema, { email: valid.email, password: valid.password })).toBe("validation_failed");
  });

  it("next solo admite rutas internas", () => {
    expect(signupRequestSchema.parse({ ...valid, next: "/panel/carta?x=1" }).next).toBe("/panel/carta?x=1");
    for (const next of ["https://evil.com", "//evil.com", "/\\evil.com", "panel", "/a\nb"]) {
      expect(code(signupRequestSchema, { ...valid, next })).toBe("validation_failed");
    }
  });
});

describe("login", () => {
  it("no revela la política de contraseñas", () => {
    expect(code(loginRequestSchema, { email: "ana@example.com", password: "" })).toBe("invalid_credentials");
    expect(loginRequestSchema.safeParse({ email: "ana@example.com", password: "corta" }).success).toBe(true);
  });
});

describe("tokens", () => {
  it("verify-email y reset aceptan tokens base64url", () => {
    expect(verifyEmailRequestSchema.parse({ token: TOKEN })).toEqual({ token: TOKEN });
    expect(code(verifyEmailRequestSchema, { token: "corto" })).toBe("token_invalid");
    expect(code(verifyEmailRequestSchema, { token: `${TOKEN}+/=` })).toBe("token_invalid");
    expect(code(passwordResetCompleteRequestSchema, { token: TOKEN, password: "corta" })).toBe("weak_password");
  });

  it("oauth callback", () => {
    expect(oauthCallbackRequestSchema.safeParse({ code: "abc", state: "def" }).success).toBe(true);
    expect(code(oauthCallbackRequestSchema, { code: "", state: "def" })).toBe("oauth_failed");
  });
});
