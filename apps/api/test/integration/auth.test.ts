import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DisabledOAuthProvider } from "../../src/infrastructure/oauth/google-oauth-provider";
import {
  DEFAULT_PASSWORD,
  WEB_BASE_URL,
  call,
  createBusiness,
  createTestApp,
  errorCode,
  registerUser,
  type TestApp,
} from "../helpers/test-app";

type AuthBody = { session: { token: string; expires_at: string }; user: { id: string; email: string; email_verified: boolean }; next?: string | null };

function countRows(t: TestApp, sql: string, ...params: unknown[]): number {
  return (t.sqlite.prepare(sql).get(...params) as { n: number }).n;
}

describe("auth: registro, verificación y login", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  it("signup → email de verificación en castellano con enlace a la web → verify abre sesión → login", async () => {
    const signup = await call(t, "POST", "/v1/auth/signup", {
      body: { email: "  Ana@Example.TEST ", password: DEFAULT_PASSWORD, accepted_privacy: true, next: "/onboarding" },
    });
    expect(signup.statusCode).toBe(201);
    const registered = signup.json() as AuthBody;
    expect(registered.user).toMatchObject({ email: "ana@example.test", email_verified: false });

    const email = t.emails.last("ana@example.test");
    expect(email?.subject).toBe("Confirma tu email en Cartela");
    expect(email?.text).toContain(`${WEB_BASE_URL}/auth/confirm?type=signup&token=`);
    expect(email?.html).toContain("Confirmar mi email");

    // Sin verificar también se puede entrar (verificación opcional); la contraseña incorrecta no.
    const unverifiedLogin = await call(t, "POST", "/v1/auth/login", {
      body: { email: "ana@example.test", password: DEFAULT_PASSWORD },
    });
    expect(unverifiedLogin.statusCode).toBe(200);
    const wrongUnverified = await call(t, "POST", "/v1/auth/login", {
      body: { email: "ana@example.test", password: "otra-contraseña" },
    });
    expect(errorCode(wrongUnverified)).toBe("invalid_credentials");

    const verify = await call(t, "POST", "/v1/auth/verify-email", {
      body: { token: t.emails.tokenFor("ana@example.test", "signup") },
    });
    expect(verify.statusCode).toBe(200);
    const verified = verify.json() as AuthBody;
    expect(verified.user).toMatchObject({ email: "ana@example.test", email_verified: true });
    expect(verified.next).toBe("/onboarding");
    expect(verified.session.expires_at).toBe("2027-01-10T10:00:00.000Z");

    const me = await call(t, "GET", "/v1/me", { token: verified.session.token });
    expect(me.json()).toEqual({ user: verified.user, memberships: [] });

    const login = await call(t, "POST", "/v1/auth/login", {
      body: { email: "ANA@example.test", password: DEFAULT_PASSWORD },
    });
    expect(login.statusCode).toBe(200);
    expect((login.json() as AuthBody).user.id).toBe(verified.user.id);
  });

  it("en BD solo se guardan hashes (sesiones, tokens) y la contraseña con argon2id", async () => {
    const row = t.sqlite
      .prepare("SELECT password_hash FROM user_authorities WHERE provider = 'password' LIMIT 1")
      .get() as { password_hash: string };
    expect(row.password_hash.startsWith("$argon2id$")).toBe(true);
    const session = t.sqlite.prepare("SELECT token_hash FROM sessions LIMIT 1").get() as { token_hash: string };
    expect(session.token_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("el token de verificación es de un solo uso", async () => {
    await call(t, "POST", "/v1/auth/signup", {
      body: { email: "unico@example.test", password: DEFAULT_PASSWORD, accepted_privacy: true },
    });
    const token = t.emails.tokenFor("unico@example.test", "signup");
    expect((await call(t, "POST", "/v1/auth/verify-email", { body: { token } })).statusCode).toBe(200);
    const again = await call(t, "POST", "/v1/auth/verify-email", { body: { token } });
    expect(again.statusCode).toBe(400);
    expect(errorCode(again)).toBe("token_invalid");
  });

  it("el token de verificación caduca a las 24 h y el reenvío invalida el anterior", async () => {
    await call(t, "POST", "/v1/auth/signup", {
      body: { email: "tarde@example.test", password: DEFAULT_PASSWORD, accepted_privacy: true },
    });
    const first = t.emails.tokenFor("tarde@example.test", "signup");

    const resend = await call(t, "POST", "/v1/auth/resend-verification", { body: { email: "tarde@example.test" } });
    expect(resend.statusCode).toBe(202);
    const second = t.emails.tokenFor("tarde@example.test", "signup");
    expect(second).not.toBe(first);
    expect(errorCode(await call(t, "POST", "/v1/auth/verify-email", { body: { token: first } }))).toBe("token_invalid");

    t.clock.advance(24 * 60 * 60 * 1000 + 1);
    expect(errorCode(await call(t, "POST", "/v1/auth/verify-email", { body: { token: second } }))).toBe("token_invalid");
  });

  it("signup con email existente: 409 email_exists, no envía nada ni cambia la contraseña", async () => {
    await registerUser(t, "existe@example.test");
    const sentBefore = t.emails.sent.length;
    const again = await call(t, "POST", "/v1/auth/signup", {
      body: { email: "existe@example.test", password: "otra-contraseña-9", accepted_privacy: true },
    });
    expect(again.statusCode).toBe(409);
    expect(errorCode(again)).toBe("email_exists");
    expect(t.emails.sent.length).toBe(sentBefore);
    const login = await call(t, "POST", "/v1/auth/login", {
      body: { email: "existe@example.test", password: "otra-contraseña-9" },
    });
    expect(errorCode(login)).toBe("invalid_credentials");
  });

  it("resend-verification: 202 siempre; no envía a cuentas verificadas ni inexistentes", async () => {
    const sentBefore = t.emails.sent.length;
    expect((await call(t, "POST", "/v1/auth/resend-verification", { body: { email: "nadie@example.test" } })).statusCode).toBe(202);
    expect((await call(t, "POST", "/v1/auth/resend-verification", { body: { email: "existe@example.test" } })).statusCode).toBe(202);
    expect(t.emails.sent.length).toBe(sentBefore);
  });

  it("validación de signup: contraseña débil, sin aceptar privacidad, next externo", async () => {
    const weak = await call(t, "POST", "/v1/auth/signup", {
      body: { email: "debil@example.test", password: "1234567", accepted_privacy: true },
    });
    expect(errorCode(weak)).toBe("weak_password");
    const tooLong = await call(t, "POST", "/v1/auth/signup", {
      body: { email: "larga@example.test", password: "x".repeat(129), accepted_privacy: true },
    });
    expect(errorCode(tooLong)).toBe("weak_password");
    const privacy = await call(t, "POST", "/v1/auth/signup", {
      body: { email: "priv@example.test", password: DEFAULT_PASSWORD, accepted_privacy: false },
    });
    expect(privacy.statusCode).toBe(400);
    expect(errorCode(privacy)).toBe("validation_failed");
    const next = await call(t, "POST", "/v1/auth/signup", {
      body: { email: "next@example.test", password: DEFAULT_PASSWORD, accepted_privacy: true, next: "//malo.test" },
    });
    expect(errorCode(next)).toBe("validation_failed");
  });

  it("login: usuario inexistente y contraseña incorrecta dan el mismo error 401", async () => {
    const missing = await call(t, "POST", "/v1/auth/login", { body: { email: "nadie@example.test", password: "x" } });
    const wrong = await call(t, "POST", "/v1/auth/login", { body: { email: "existe@example.test", password: "x" } });
    expect(missing.statusCode).toBe(401);
    expect(wrong.statusCode).toBe(401);
    expect(missing.json()).toEqual(wrong.json());
    expect(errorCode(missing)).toBe("invalid_credentials");
  });

  it("logout borra la sesión", async () => {
    const { token } = await registerUser(t, "logout@example.test");
    const logout = await call(t, "POST", "/v1/auth/logout", { token });
    expect(logout.statusCode).toBe(204);
    expect((await call(t, "GET", "/v1/me", { token })).statusCode).toBe(401);
  });
});

describe("auth: restablecer contraseña", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  it("request 202 siempre; complete cambia la contraseña y revoca las demás sesiones", async () => {
    const { token: oldSession, userId } = await registerUser(t, "reset@example.test");
    const other = await call(t, "POST", "/v1/auth/login", {
      body: { email: "reset@example.test", password: DEFAULT_PASSWORD },
    });
    const otherSession = (other.json() as AuthBody).session.token;

    const missing = await call(t, "POST", "/v1/auth/password-reset/request", { body: { email: "nadie@example.test" } });
    expect(missing.statusCode).toBe(202);
    expect(missing.json()).toEqual({ status: "reset_requested" });
    expect(t.emails.last("nadie@example.test")).toBeUndefined();

    const request = await call(t, "POST", "/v1/auth/password-reset/request", { body: { email: "reset@example.test" } });
    expect(request.statusCode).toBe(202);
    expect(t.emails.last("reset@example.test")?.text).toContain(`${WEB_BASE_URL}/auth/confirm?type=recovery&token=`);
    const resetToken = t.emails.tokenFor("reset@example.test", "recovery");

    const weak = await call(t, "POST", "/v1/auth/password-reset/complete", { body: { token: resetToken, password: "corta" } });
    expect(errorCode(weak)).toBe("weak_password");

    const complete = await call(t, "POST", "/v1/auth/password-reset/complete", {
      body: { token: resetToken, password: "nueva-contraseña-2" },
    });
    expect(complete.statusCode).toBe(200);
    const body = complete.json() as AuthBody;
    expect(body.user.id).toBe(userId);

    expect((await call(t, "GET", "/v1/me", { token: oldSession })).statusCode).toBe(401);
    expect((await call(t, "GET", "/v1/me", { token: otherSession })).statusCode).toBe(401);
    expect((await call(t, "GET", "/v1/me", { token: body.session.token })).statusCode).toBe(200);

    expect(errorCode(await call(t, "POST", "/v1/auth/login", { body: { email: "reset@example.test", password: DEFAULT_PASSWORD } }))).toBe(
      "invalid_credentials",
    );
    expect((await call(t, "POST", "/v1/auth/login", { body: { email: "reset@example.test", password: "nueva-contraseña-2" } })).statusCode).toBe(200);

    // Un solo uso.
    const reused = await call(t, "POST", "/v1/auth/password-reset/complete", {
      body: { token: resetToken, password: "otra-contraseña-3" },
    });
    expect(errorCode(reused)).toBe("token_invalid");
  });

  it("el enlace caduca a la hora", async () => {
    await registerUser(t, "hora@example.test");
    await call(t, "POST", "/v1/auth/password-reset/request", { body: { email: "hora@example.test" } });
    const token = t.emails.tokenFor("hora@example.test", "recovery");
    t.clock.advance(60 * 60 * 1000 + 1);
    const late = await call(t, "POST", "/v1/auth/password-reset/complete", { body: { token, password: "nueva-contraseña-2" } });
    expect(errorCode(late)).toBe("token_invalid");
  });

  it("restablecer verifica el email de una cuenta sin verificar", async () => {
    await call(t, "POST", "/v1/auth/signup", {
      body: { email: "sinverificar@example.test", password: DEFAULT_PASSWORD, accepted_privacy: true },
    });
    await call(t, "POST", "/v1/auth/password-reset/request", { body: { email: "sinverificar@example.test" } });
    const complete = await call(t, "POST", "/v1/auth/password-reset/complete", {
      body: { token: t.emails.tokenFor("sinverificar@example.test", "recovery"), password: "nueva-contraseña-2" },
    });
    expect((complete.json() as AuthBody).user.email_verified).toBe(true);
  });

  it("vincula email + contraseña a un usuario que solo entraba con Google", async () => {
    t.oauth.willReturn("code-solo-google", { subject: "google-sub-reset", email: "solo.google@example.test", emailVerified: true });
    const start = await call(t, "POST", "/v1/auth/oauth/google/start", { body: {} });
    const { state } = start.json() as { state: string };
    const callback = await call(t, "POST", "/v1/auth/oauth/google/callback", { body: { code: "code-solo-google", state } });
    expect(callback.statusCode).toBe(200);
    const userId = (callback.json() as AuthBody).user.id;

    expect(errorCode(await call(t, "POST", "/v1/auth/login", { body: { email: "solo.google@example.test", password: "nueva-contraseña-2" } }))).toBe(
      "invalid_credentials",
    );

    await call(t, "POST", "/v1/auth/password-reset/request", { body: { email: "solo.google@example.test" } });
    const complete = await call(t, "POST", "/v1/auth/password-reset/complete", {
      body: { token: t.emails.tokenFor("solo.google@example.test", "recovery"), password: "nueva-contraseña-2" },
    });
    expect(complete.statusCode).toBe(200);

    const login = await call(t, "POST", "/v1/auth/login", {
      body: { email: "solo.google@example.test", password: "nueva-contraseña-2" },
    });
    expect(login.statusCode).toBe(200);
    expect((login.json() as AuthBody).user.id).toBe(userId);
    expect(countRows(t, "SELECT count(*) AS n FROM user_authorities WHERE user_id = ?", userId)).toBe(2);
  });
});

describe("auth: Google OAuth", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  async function googleLogin(code: string, next?: string) {
    const start = await call(t, "POST", "/v1/auth/oauth/google/start", { body: next ? { next } : {} });
    expect(start.statusCode).toBe(200);
    const { state, authorization_url } = start.json() as { state: string; authorization_url: string };
    expect(new URL(authorization_url).searchParams.get("state")).toBe(state);
    return call(t, "POST", "/v1/auth/oauth/google/callback", { body: { code, state } });
  }

  it("start: guarda solo el hash del state, con redirect_uri de la web, PKCE y nonce", async () => {
    const start = await call(t, "POST", "/v1/auth/oauth/google/start", { body: { next: "/panel" } });
    const { state } = start.json() as { state: string };
    const recorded = t.oauth.started.at(-1);
    expect(recorded?.redirectUri).toBe(`${WEB_BASE_URL}/auth/callback`);
    expect(recorded?.codeVerifier.length).toBeGreaterThanOrEqual(43);
    expect(recorded?.nonce.length).toBeGreaterThanOrEqual(32);
    expect(countRows(t, "SELECT count(*) AS n FROM oauth_states WHERE state_hash = ?", state)).toBe(0);
  });

  it("crea un usuario verificado y devuelve next; segunda vez entra con la misma authority", async () => {
    t.oauth.willReturn("code-nuevo", { subject: "sub-nuevo", email: "Nuevo@Example.test", emailVerified: true });
    const first = await googleLogin("code-nuevo", "/panel/carta");
    expect(first.statusCode).toBe(200);
    const body = first.json() as AuthBody;
    expect(body.user).toMatchObject({ email: "nuevo@example.test", email_verified: true });
    expect(body.next).toBe("/panel/carta");

    const second = await googleLogin("code-nuevo");
    expect((second.json() as AuthBody).user.id).toBe(body.user.id);
    expect((second.json() as AuthBody).next).toBeNull();
  });

  it("state reutilizado, inventado o caducado → oauth_failed", async () => {
    t.oauth.willReturn("code-state", { subject: "sub-state", email: "state@example.test", emailVerified: true });
    const start = await call(t, "POST", "/v1/auth/oauth/google/start", { body: {} });
    const { state } = start.json() as { state: string };
    expect((await call(t, "POST", "/v1/auth/oauth/google/callback", { body: { code: "code-state", state } })).statusCode).toBe(200);
    const reused = await call(t, "POST", "/v1/auth/oauth/google/callback", { body: { code: "code-state", state } });
    expect(errorCode(reused)).toBe("oauth_failed");

    const invented = await call(t, "POST", "/v1/auth/oauth/google/callback", {
      body: { code: "code-state", state: "inventado" },
    });
    expect(errorCode(invented)).toBe("oauth_failed");

    const late = await call(t, "POST", "/v1/auth/oauth/google/start", { body: {} });
    t.clock.advance(10 * 60 * 1000 + 1);
    const expired = await call(t, "POST", "/v1/auth/oauth/google/callback", {
      body: { code: "code-state", state: (late.json() as { state: string }).state },
    });
    expect(errorCode(expired)).toBe("oauth_failed");
  });

  it("código que el proveedor rechaza → oauth_failed (400)", async () => {
    const response = await googleLogin("code-desconocido");
    expect(response.statusCode).toBe(400);
    expect(errorCode(response)).toBe("oauth_failed");
  });

  it("email no verificado por Google → oauth_failed", async () => {
    t.oauth.willReturn("code-sin-verificar", { subject: "sub-sin-verificar", email: "nv@example.test", emailVerified: false });
    expect(errorCode(await googleLogin("code-sin-verificar"))).toBe("oauth_failed");
  });

  it("vincula Google a una cuenta con contraseña y email verificado (conserva la contraseña)", async () => {
    const { userId, token } = await registerUser(t, "vincular@example.test");
    await createBusiness(t, token, "bar-vincular");
    t.oauth.willReturn("code-vincular", { subject: "sub-vincular", email: "vincular@example.test", emailVerified: true });

    const response = await googleLogin("code-vincular");
    expect(response.statusCode).toBe(200);
    const body = response.json() as AuthBody;
    expect(body.user.id).toBe(userId);
    const me = await call(t, "GET", "/v1/me", { token: body.session.token });
    expect((me.json() as { memberships: unknown[] }).memberships).toHaveLength(1);

    expect((await call(t, "POST", "/v1/auth/login", { body: { email: "vincular@example.test", password: DEFAULT_PASSWORD } })).statusCode).toBe(200);
    expect((await call(t, "GET", "/v1/me", { token })).statusCode).toBe(200);
  });

  it("anti pre-apropiación: con una cuenta NO verificada, Google responde 409 sin vincular ni borrar nada", async () => {
    const signup = await call(t, "POST", "/v1/auth/signup", {
      body: { email: "victima@example.test", password: "contraseña-previa", accepted_privacy: true },
    });
    const userId = (signup.json() as AuthBody).user.id;
    const sentBefore = t.emails.sent.length;

    t.oauth.willReturn("code-victima", { subject: "sub-victima", email: "victima@example.test", emailVerified: true });
    const response = await googleLogin("code-victima");
    expect(response.statusCode).toBe(409);
    expect(errorCode(response)).toBe("account_exists_unverified");
    expect(t.emails.sent.length).toBe(sentBefore);

    const authorities = t.sqlite
      .prepare("SELECT provider FROM user_authorities WHERE user_id = ? ORDER BY provider")
      .all(userId) as { provider: string }[];
    expect(authorities).toEqual([{ provider: "password" }]);
    const login = await call(t, "POST", "/v1/auth/login", {
      body: { email: "victima@example.test", password: "contraseña-previa" },
    });
    expect(login.statusCode).toBe(200);
  });

  it("si el usuario ya tiene otra cuenta de Google vinculada → oauth_failed", async () => {
    t.oauth.willReturn("code-a", { subject: "sub-a", email: "dos.google@example.test", emailVerified: true });
    expect((await googleLogin("code-a")).statusCode).toBe(200);
    t.oauth.willReturn("code-b", { subject: "sub-b", email: "dos.google@example.test", emailVerified: true });
    expect(errorCode(await googleLogin("code-b"))).toBe("oauth_failed");
  });
});

describe("auth: sin credenciales de Google", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp({ overrides: { oauth: new DisabledOAuthProvider() } });
  });

  afterAll(async () => {
    await t.close();
  });

  it("providers dice google: false y start/callback responden 503 oauth_unavailable", async () => {
    expect((await call(t, "GET", "/v1/auth/providers")).json()).toEqual({ password: true, google: false });
    const start = await call(t, "POST", "/v1/auth/oauth/google/start", { body: {} });
    expect(start.statusCode).toBe(503);
    expect(errorCode(start)).toBe("oauth_unavailable");
    const callback = await call(t, "POST", "/v1/auth/oauth/google/callback", { body: { code: "x", state: "y" } });
    expect(errorCode(callback)).toBe("oauth_unavailable");
  });
});
