import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import {
  call,
  createTestApp,
  errorCode,
  registerUser,
  WEB_BASE_URL,
  type TestApp,
} from "../helpers/test-app";

describe("seguridad transversal", () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  describe("internal key", () => {
    const protectedRoutes: [string, string][] = [
      ["GET", "/v1/auth/providers"],
      ["POST", "/v1/auth/login"],
      ["GET", "/v1/me"],
      ["GET", "/v1/catalog/templates"],
      ["GET", "/v1/public/menus/bar-pepe"],
      ["POST", "/v1/businesses"],
      ["GET", "/v1/no-existe"],
    ];

    it.each(protectedRoutes)("%s %s sin internal key → 403 forbidden_client", async (method, url) => {
      const response = await call(t, method as "GET", url, { internalKey: null });
      expect(response.statusCode).toBe(403);
      expect(errorCode(response)).toBe("forbidden_client");
    });

    it.each(protectedRoutes)("%s %s con internal key incorrecta → 403", async (method, url) => {
      const response = await call(t, method as "GET", url, { internalKey: "otra-clave-que-no-es-la-buena-0000000" });
      expect(response.statusCode).toBe(403);
      expect(errorCode(response)).toBe("forbidden_client");
    });

    it("una clave que es prefijo de la buena tampoco vale", async () => {
      const response = await call(t, "GET", "/v1/auth/providers", { internalKey: "test-internal" });
      expect(errorCode(response)).toBe("forbidden_client");
    });

    it("con la internal key, las rutas responden", async () => {
      const response = await call(t, "GET", "/v1/auth/providers");
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ password: true, google: true });
    });

    it("/health y /files no exigen internal key", async () => {
      const health = await call(t, "GET", "/health", { internalKey: null });
      expect(health.statusCode).toBe(200);
      expect(health.json()).toEqual({ status: "ok" });

      const file = await call(t, "GET", "/files/logos/00000000-0000-4000-8000-000000000001/logo.png", {
        internalKey: null,
      });
      expect(file.statusCode).toBe(404);
      expect(errorCode(file)).toBe("not_found");
    });

    it("PUT /v1/uploads/:ticket no exige internal key (responde por el ticket)", async () => {
      const response = await t.app.inject({
        method: "PUT",
        url: "/v1/uploads/ticket-inexistente-1234567890",
        headers: { "content-type": "image/png" },
        payload: Buffer.from("x"),
      });
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("upload_invalid");
    });
  });

  describe("errores y cabeceras", () => {
    it("ruta inexistente con internal key → 404 not_found", async () => {
      const response = await call(t, "GET", "/v1/no-existe");
      expect(response.statusCode).toBe(404);
      expect(errorCode(response)).toBe("not_found");
    });

    it("JSON roto → 400 validation_failed", async () => {
      const response = await call(t, "POST", "/v1/auth/login", {
        body: "{roto",
        headers: { "content-type": "application/json" },
      });
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("validation_failed");
    });

    it("cuerpo JSON de más de 1 MB → 400 validation_failed", async () => {
      const response = await call(t, "POST", "/v1/auth/login", {
        body: { email: "a@b.es", password: "x".repeat(1024 * 1024) },
      });
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("validation_failed");
    });

    it("errores de validación con field_errors por ruta del campo", async () => {
      const response = await call(t, "POST", "/v1/auth/signup", {
        body: { email: "no-es-un-email", password: "corta", accepted_privacy: true },
      });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        error: { code: "invalid_email", field_errors: { email: "invalid_email", password: "weak_password" } },
      });
    });

    it("cabeceras de helmet y CORP cross-origin", async () => {
      const response = await call(t, "GET", "/health");
      expect(response.headers["x-content-type-options"]).toBe("nosniff");
      expect(response.headers["cross-origin-resource-policy"]).toBe("cross-origin");
      expect(response.headers["content-security-policy"]).toContain("default-src 'none'");
    });

    it("sin CORS fuera de la subida", async () => {
      const response = await call(t, "GET", "/v1/auth/providers", { headers: { origin: WEB_BASE_URL } });
      expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("preflight CORS de la subida solo para los orígenes permitidos", async () => {
      const allowed = await t.app.inject({
        method: "OPTIONS",
        url: "/v1/uploads/abcdefghijklmnopqrstuvwxyz",
        headers: { origin: WEB_BASE_URL, "access-control-request-method": "PUT" },
      });
      expect(allowed.statusCode).toBe(204);
      expect(allowed.headers["access-control-allow-origin"]).toBe(WEB_BASE_URL);
      expect(allowed.headers["access-control-allow-methods"]).toBe("PUT");

      const other = await t.app.inject({
        method: "OPTIONS",
        url: "/v1/uploads/abcdefghijklmnopqrstuvwxyz",
        headers: { origin: "https://malo.example.test", "access-control-request-method": "PUT" },
      });
      expect(other.headers["access-control-allow-origin"]).toBeUndefined();
    });
  });

  describe("autenticación", () => {
    it("rutas con sesión sin Bearer → 401 not_authenticated", async () => {
      const me = await call(t, "GET", "/v1/me");
      expect(me.statusCode).toBe(401);
      expect(errorCode(me)).toBe("not_authenticated");
    });

    it("Bearer inventado o mal formado → 401", async () => {
      for (const token of ["inventado-0123456789abcdef", "con espacios", "x"]) {
        const response = await call(t, "GET", "/v1/me", { headers: { authorization: `Bearer ${token}` } });
        expect(response.statusCode).toBe(401);
      }
    });

    it("la sesión caduca a los 30 días", async () => {
      const { token } = await registerUser(t, "caduca@example.test");
      expect((await call(t, "GET", "/v1/me", { token })).statusCode).toBe(200);
      t.clock.advance(30 * 24 * 60 * 60 * 1000 + 1);
      const expired = await call(t, "GET", "/v1/me", { token });
      expect(expired.statusCode).toBe(401);
    });
  });
});

describe("rate limit", () => {
  let t: TestApp;

  afterEach(async () => {
    await t.close();
  });

  it("login: a partir del límite → 429 rate_limited, por IP del visitante (X-Client-IP)", async () => {
    t = await createTestApp({ rateLimits: { auth: { max: 2, timeWindow: 60_000 } } });
    const body = { email: "nadie@example.test", password: "loquesea" };
    const visitor = { "x-client-ip": "203.0.113.7" };

    expect((await call(t, "POST", "/v1/auth/login", { body, headers: visitor })).statusCode).toBe(401);
    expect((await call(t, "POST", "/v1/auth/login", { body, headers: visitor })).statusCode).toBe(401);
    const limited = await call(t, "POST", "/v1/auth/login", { body, headers: visitor });
    expect(limited.statusCode).toBe(429);
    expect(errorCode(limited)).toBe("rate_limited");

    // Otro visitante detrás del mismo Next no está limitado.
    const other = await call(t, "POST", "/v1/auth/login", { body, headers: { "x-client-ip": "203.0.113.8" } });
    expect(other.statusCode).toBe(401);
  });

  it("X-Client-IP no cuenta sin internal key válida (subidas)", async () => {
    t = await createTestApp({ rateLimits: { upload: { max: 1, timeWindow: 60_000 } } });
    const put = (ip: string) =>
      t.app.inject({
        method: "PUT",
        url: "/v1/uploads/ticket-inexistente-1234567890",
        headers: { "content-type": "image/png", "x-client-ip": ip },
        payload: Buffer.from("x"),
      });
    expect((await put("198.51.100.1")).statusCode).toBe(400);
    // Cambiar la cabecera no esquiva el límite: la clave es la IP real.
    const limited = await put("198.51.100.2");
    expect(limited.statusCode).toBe(429);
    expect(errorCode(limited)).toBe("rate_limited");
  });
});
