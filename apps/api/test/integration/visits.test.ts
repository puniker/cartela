import type { VisitStats } from "@cartela/shared";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import {
  call,
  createBusiness,
  createTestApp,
  DEFAULT_PASSWORD,
  errorCode,
  insertStaffMember,
  registerUser,
  type TestApp,
} from "../helpers/test-app";

/** Visitas de la carta (specs/visitas/spec.md §3, §5, §6). */
describe("visitas de la carta", () => {
  let t: TestApp;
  let owner: { token: string; userId: string };
  let staff: { token: string; userId: string };
  let stranger: { token: string; userId: string };
  let businessId: string;
  let otherBusinessId: string;

  const visit = (slug: string, body: unknown = { source: "link" }, headers: Record<string, string> = {}) =>
    call(t, "POST", `/v1/public/menus/${slug}/visits`, { body, headers });
  /** Visita en un instante concreto (reloj de la API). */
  const visitAt = async (iso: string, body: unknown, slug = "bar-visitas") => {
    t.clock.set(iso);
    const response = await visit(slug, body);
    expect(response.statusCode).toBe(204);
  };
  const stats = (query = "", token = owner.token, business = businessId) =>
    call(t, "GET", `/v1/businesses/${business}/visits${query}`, { token });
  const statsOk = async (query = "") => {
    const response = await stats(query);
    expect(response.statusCode).toBe(200);
    return response.json() as VisitStats;
  };
  const visitCount = (business = businessId) =>
    (t.sqlite.prepare("SELECT COUNT(*) AS n FROM menu_visits WHERE business_id = ?").get(business) as { n: number }).n;
  /** Sesión nueva (el reloj avanza más que la caducidad de las sesiones). */
  const login = async (user: { token: string; userId: string }, email: string) => {
    const response = await call(t, "POST", "/v1/auth/login", { body: { email, password: DEFAULT_PASSWORD } });
    expect(response.statusCode).toBe(200);
    user.token = (response.json() as { session: { token: string } }).session.token;
  };
  const patchBusiness = (body: unknown) =>
    call(t, "PATCH", `/v1/businesses/${businessId}`, { token: owner.token, body });

  beforeAll(async () => {
    t = await createTestApp();
    t.clock.set("2026-10-20T10:00:00.000Z");
    owner = await registerUser(t, "visitas@example.test");
    staff = await registerUser(t, "personal-visitas@example.test");
    stranger = await registerUser(t, "ajeno-visitas@example.test");
    businessId = (await createBusiness(t, owner.token, "bar-visitas")).id;
    insertStaffMember(t, businessId, staff.userId);
    otherBusinessId = (await createBusiness(t, stranger.token, "otro-bar-visitas")).id;
    t.clock.set("2026-12-06T12:00:00.000Z");
    await login(owner, "visitas@example.test");
  });

  afterAll(async () => {
    await t.close();
  });

  describe("POST /v1/public/menus/:slug/visits", () => {
    afterEach(() => {
      t.sqlite.prepare("DELETE FROM menu_visits").run();
    });

    it("204 y guarda solo fecha, hora y día de Madrid, idioma normalizado y origen (sin IP ni user agent)", async () => {
      t.clock.set("2026-12-06T12:00:00.000Z");
      const response = await visit(
        "bar-visitas",
        { source: "qr", device_language: "en-GB" },
        { "x-client-ip": "203.0.113.9", "user-agent": "Mozilla/5.0" },
      );
      expect(response.statusCode).toBe(204);
      expect(response.body).toBe("");

      const rows = t.sqlite.prepare("SELECT * FROM menu_visits").all();
      expect(rows).toEqual([
        {
          id: expect.any(Number),
          business_id: businessId,
          visited_at: "2026-12-06T12:00:00.000Z",
          local_date: "2026-12-06",
          local_hour: 13,
          local_weekday: 7,
          device_language: "en",
          source: "qr",
        },
      ]);
    });

    it("idioma ausente, nulo o que no es un idioma → desconocido (null), sin error", async () => {
      for (const body of [
        { source: "link" },
        { source: "link", device_language: null },
        { source: "link", device_language: "¿?" },
      ]) {
        expect((await visit("bar-visitas", body)).statusCode).toBe(204);
      }
      const languages = t.sqlite.prepare("SELECT device_language FROM menu_visits").all();
      expect(languages).toEqual([{ device_language: null }, { device_language: null }, { device_language: null }]);
    });

    it("cuerpo no válido → 400 validation_failed y no cuenta", async () => {
      for (const body of [{}, { source: "email" }, { source: "qr", device_language: 7 }]) {
        const response = await visit("bar-visitas", body);
        expect(response.statusCode).toBe(400);
        expect(errorCode(response)).toBe("validation_failed");
      }
      expect(visitCount()).toBe(0);
    });

    it("slug inexistente o no válido → 404 not_found", async () => {
      for (const slug of ["no-existe-visitas", "ab", "bar--x"]) {
        const response = await visit(slug);
        expect(response.statusCode).toBe(404);
        expect(errorCode(response)).toBe("not_found");
      }
    });

    it("carta oculta → 404 not_found y no cuenta; al volver a publicarla, cuenta", async () => {
      await patchBusiness({ is_published: false });
      const hidden = await visit("bar-visitas");
      expect(hidden.statusCode).toBe(404);
      expect(errorCode(hidden)).toBe("not_found");
      expect(visitCount()).toBe(0);

      await patchBusiness({ is_published: true });
      expect((await visit("bar-visitas")).statusCode).toBe(204);
      expect(visitCount()).toBe(1);
    });

    it("slug antiguo: cuenta para el local actual (y no si la carta está oculta)", async () => {
      expect((await patchBusiness({ slug: "bar-visitas-nuevo" })).statusCode).toBe(200);
      expect((await visit("bar-visitas")).statusCode).toBe(204);
      expect((await visit("Bar-Visitas-Nuevo")).statusCode).toBe(204);
      expect(visitCount()).toBe(2);

      await patchBusiness({ is_published: false });
      expect((await visit("bar-visitas")).statusCode).toBe(404);
      await patchBusiness({ is_published: true, slug: "bar-visitas" });
      expect(visitCount()).toBe(2);
    });

    it("sin internal key → 403 forbidden_client", async () => {
      const response = await call(t, "POST", "/v1/public/menus/bar-visitas/visits", {
        body: { source: "qr" },
        internalKey: null,
      });
      expect(response.statusCode).toBe(403);
      expect(errorCode(response)).toBe("forbidden_client");
    });
  });

  describe("GET /v1/businesses/:businessId/visits", () => {
    beforeAll(async () => {
      t.sqlite.prepare("DELETE FROM menu_visits").run();
      // Octubre: el día del cambio de hora (00:30 CEST y las dos 02:30, CEST y CET).
      await visitAt("2026-10-24T22:30:00.000Z", { source: "qr", device_language: "de" });
      await visitAt("2026-10-25T00:30:00.000Z", { source: "qr", device_language: "de-AT" });
      await visitAt("2026-10-25T01:30:00.000Z", { source: "link", device_language: "de" });
      // Noviembre: dos dentro de la comparación (1–11) y uno fuera.
      await visitAt("2026-11-03T12:30:00.000Z", { source: "qr", device_language: "es-ES" });
      await visitAt("2026-11-11T20:00:00.000Z", { source: "link", device_language: "en" });
      await visitAt("2026-11-12T09:00:00.000Z", { source: "qr", device_language: "it" });
      // Diciembre (mes en curso hasta el 11).
      await visitAt("2026-12-01T08:00:00.000Z", { source: "qr", device_language: "fr-FR" });
      await visitAt("2026-12-06T12:00:00.000Z", { source: "qr", device_language: "es" });
      await visitAt("2026-12-06T12:10:00.000Z", { source: "qr", device_language: "es" });
      await visitAt("2026-12-11T16:00:00.000Z", { source: "link" });
      // Otro local: no cuenta.
      await visitAt("2026-12-05T12:00:00.000Z", { source: "qr", device_language: "es" }, "otro-bar-visitas");

      t.clock.set("2026-12-11T16:40:00.000Z");
      await login(owner, "visitas@example.test");
      await login(staff, "personal-visitas@example.test");
      await login(stranger, "ajeno-visitas@example.test");
    });

    it("mes en curso (por defecto): del 1 a hoy frente a los mismos días del mes anterior", async () => {
      const body = await statsOk();
      expect(body).toMatchObject({
        month: "2026-12",
        timezone: "Europe/Madrid",
        is_current_month: true,
        days_in_month: 31,
        generated_at: "2026-12-11T16:40:00.000Z",
        business_created_at: "2026-10-20T10:00:00.000Z",
        first_visit_at: "2026-10-24T22:30:00.000Z",
      });

      expect(body.current).toMatchObject({
        from: "2026-12-01",
        to: "2026-12-11",
        total: 4,
        languages: [
          { code: "es", visits: 2 },
          { code: "fr", visits: 1 },
        ],
        unknown_language_visits: 1,
        sources: { qr: 3, link: 1 },
        by_weekday_hour: [
          { weekday: 2, hour: 9, visits: 1 },
          { weekday: 5, hour: 17, visits: 1 },
          { weekday: 7, hour: 13, visits: 2 },
        ],
      });
      expect(body.current.daily).toHaveLength(11);
      expect(body.current.daily[0]).toEqual({ date: "2026-12-01", visits: 1 });
      expect(body.current.daily[4]).toEqual({ date: "2026-12-05", visits: 0 });
      expect(body.current.daily[5]).toEqual({ date: "2026-12-06", visits: 2 });
      expect(body.current.daily[10]).toEqual({ date: "2026-12-11", visits: 1 });

      expect(body.comparison).toMatchObject({
        from: "2026-11-01",
        to: "2026-11-11",
        total: 2,
        languages: [
          { code: "en", visits: 1 },
          { code: "es", visits: 1 },
        ],
        unknown_language_visits: 0,
        sources: { qr: 1, link: 1 },
        by_weekday_hour: [
          { weekday: 2, hour: 13, visits: 1 },
          { weekday: 3, hour: 21, visits: 1 },
        ],
      });
      expect(body.comparison.daily).toHaveLength(11);

      expect(body.previous_month_daily).toHaveLength(30);
      expect(body.previous_month_daily.reduce((sum, day) => sum + day.visits, 0)).toBe(3);
      expect(body.previous_month_daily[11]).toEqual({ date: "2026-11-12", visits: 1 });
    });

    it("el día 31 la comparación acaba el 30 del mes anterior", async () => {
      t.clock.set("2026-12-31T12:00:00.000Z");
      const body = await statsOk();
      t.clock.set("2026-12-11T16:40:00.000Z");
      expect(body.current).toMatchObject({ from: "2026-12-01", to: "2026-12-31", total: 4 });
      expect(body.current.daily).toHaveLength(31);
      expect(body.comparison).toMatchObject({ from: "2026-11-01", to: "2026-11-30", total: 3 });
    });

    it("mes pasado: el mes entero frente al mes anterior entero (con el cambio de hora en Madrid)", async () => {
      const body = await statsOk("?month=2026-11");
      expect(body).toMatchObject({ month: "2026-11", is_current_month: false, days_in_month: 30 });
      expect(body.current).toMatchObject({ from: "2026-11-01", to: "2026-11-30", total: 3 });
      expect(body.current.daily).toHaveLength(30);
      expect(body.comparison).toMatchObject({
        from: "2026-10-01",
        to: "2026-10-31",
        total: 3,
        languages: [{ code: "de", visits: 3 }],
        sources: { qr: 2, link: 1 },
        by_weekday_hour: [
          { weekday: 7, hour: 0, visits: 1 },
          { weekday: 7, hour: 2, visits: 2 },
        ],
      });
      expect(body.comparison.daily.find((day) => day.date === "2026-10-25")).toEqual({ date: "2026-10-25", visits: 3 });
      expect(body.previous_month_daily).toEqual(body.comparison.daily);
    });

    it("mes anterior al alta del local: todo a cero, pero con la primera visita de la historia", async () => {
      const body = await statsOk("?month=2026-01");
      expect(body).toMatchObject({ month: "2026-01", is_current_month: false, days_in_month: 31 });
      expect(body.first_visit_at).toBe("2026-10-24T22:30:00.000Z");
      for (const period of [body.current, body.comparison]) {
        expect(period).toMatchObject({
          total: 0,
          languages: [],
          unknown_language_visits: 0,
          sources: { qr: 0, link: 0 },
          by_weekday_hour: [],
        });
        expect(period.daily.every((day) => day.visits === 0)).toBe(true);
      }
      expect(body.comparison).toMatchObject({ from: "2025-12-01", to: "2025-12-31" });
      expect(body.previous_month_daily).toHaveLength(31);
    });

    it("local sin visitas: first_visit_at null", async () => {
      const response = await stats("", stranger.token, otherBusinessId);
      expect(response.statusCode).toBe(200);
      const body = response.json() as VisitStats;
      expect(body.first_visit_at).toBe("2026-12-05T12:00:00.000Z");

      const empty = await createBusiness(t, stranger.token, "bar-sin-visitas");
      const emptyStats = (await stats("", stranger.token, empty.id)).json() as VisitStats;
      expect(emptyStats.first_visit_at).toBeNull();
      expect(emptyStats.current.total).toBe(0);
    });

    it("mes futuro → 400 validation_failed en field_errors.month", async () => {
      for (const month of ["2027-01", "2026-13", "diciembre", "1999-12"]) {
        const response = await stats(`?month=${month}`);
        expect(response.statusCode).toBe(400);
        expect(response.json()).toMatchObject({
          error: { code: "validation_failed", field_errors: { month: "validation_failed" } },
        });
      }
    });

    it("el personal también las ve (visits:read)", async () => {
      const response = await stats("", staff.token);
      expect(response.statusCode).toBe(200);
      expect((response.json() as VisitStats).current.total).toBe(4);
    });

    it("quien no es miembro → 404 not_member; sin sesión → 401", async () => {
      const foreign = await stats("", stranger.token);
      expect(foreign.statusCode).toBe(404);
      expect(errorCode(foreign)).toBe("not_member");

      const anonymous = await call(t, "GET", `/v1/businesses/${businessId}/visits`);
      expect(anonymous.statusCode).toBe(401);
      expect(errorCode(anonymous)).toBe("not_authenticated");
    });
  });
});

describe("visitas: rate limit propio por IP del visitante", () => {
  let t: TestApp;

  afterAll(async () => {
    await t.close();
  });

  it("a partir del límite → 429 rate_limited; otro visitante no está limitado", async () => {
    t = await createTestApp({ rateLimits: { visit: { max: 2, timeWindow: 60_000 } } });
    const { token } = await registerUser(t, "limite-visitas@example.test");
    await createBusiness(t, token, "bar-limite");
    const visit = (ip: string) =>
      call(t, "POST", "/v1/public/menus/bar-limite/visits", { body: { source: "qr" }, headers: { "x-client-ip": ip } });

    expect((await visit("203.0.113.20")).statusCode).toBe(204);
    expect((await visit("203.0.113.20")).statusCode).toBe(204);
    const limited = await visit("203.0.113.20");
    expect(limited.statusCode).toBe(429);
    expect(errorCode(limited)).toBe("rate_limited");

    expect((await visit("203.0.113.21")).statusCode).toBe(204);
    // La carta pública (GET) no comparte el límite de las visitas.
    const menu = await call(t, "GET", "/v1/public/menus/bar-limite", { headers: { "x-client-ip": "203.0.113.20" } });
    expect(menu.statusCode).toBe(200);
  });
});
