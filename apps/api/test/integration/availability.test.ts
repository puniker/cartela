import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createDailyResetJob } from "../../src/jobs/daily-reset-job";
import {
  call,
  createBusiness,
  createCategory,
  createDish,
  createTestApp,
  DEFAULT_PASSWORD,
  errorCode,
  insertStaffMember,
  registerUser,
  type TestApp,
} from "../helpers/test-app";

type Dish = { id: string; is_available: boolean; sold_out_at: string | null };
type Business = { id: string; daily_reset_enabled: boolean };

/** Agotados con hora (`sold_out_at`) y reinicio diario a las 06:00 de Madrid (spec rediseño v4, D4). */
describe("disponibilidad: agotados y reinicio diario", () => {
  let t: TestApp;
  let owner: { token: string; userId: string };
  let businessId: string;
  let base: string;
  let categoryId: string;

  const dish = async (id: string, business = base, token = owner.token) =>
    (await call(t, "GET", `${business}/dishes/${id}`, { token })).json() as Dish;
  const patchDish = (id: string, body: unknown) => call(t, "PATCH", `${base}/dishes/${id}`, { token: owner.token, body });
  const setDailyReset = (enabled: boolean, business = base, token = owner.token) =>
    call(t, "PUT", `${business}/daily-reset`, { token, body: { daily_reset_enabled: enabled } });
  const now = () => t.clock.now().toISOString();

  beforeAll(async () => {
    t = await createTestApp();
    owner = await registerUser(t, "agotados@example.test");
    businessId = (await createBusiness(t, owner.token, "bar-agotados")).id;
    base = `/v1/businesses/${businessId}`;
    categoryId = await createCategory(t, owner.token, businessId, "Raciones");
  });

  afterAll(async () => {
    await t.close();
  });

  describe("sold_out_at", () => {
    it("crear: disponible → null; agotado → la hora actual", async () => {
      const available = await createDish(t, owner.token, businessId, categoryId, "Bravas");
      const soldOut = await createDish(t, owner.token, businessId, categoryId, "Pulpo", { is_available: false });
      expect(await dish(available)).toMatchObject({ is_available: true, sold_out_at: null });
      expect(await dish(soldOut)).toMatchObject({ is_available: false, sold_out_at: now() });
    });

    it("PATCH: al agotarse se anota la hora, se conserva mientras siga agotado y se quita al volver", async () => {
      const id = await createDish(t, owner.token, businessId, categoryId, "Croquetas");
      const soldOutAt = now();
      const first = await patchDish(id, { is_available: false });
      expect(first.statusCode).toBe(200);
      expect(first.json()).toMatchObject({ is_available: false, sold_out_at: soldOutAt });

      t.clock.advance(30 * 60_000);
      expect((await patchDish(id, { is_available: false, price: 7 })).json()).toMatchObject({ sold_out_at: soldOutAt });
      expect((await patchDish(id, { translations: { es: { name: "Croquetas caseras" } } })).json()).toMatchObject({
        is_available: false,
        sold_out_at: soldOutAt,
      });

      expect((await patchDish(id, { is_available: true })).json()).toMatchObject({ is_available: true, sold_out_at: null });

      const menu = (await call(t, "GET", `${base}/menu`, { token: owner.token })).json() as { dishes: Dish[] };
      expect(menu.dishes.find((d) => d.id === id)).toMatchObject({ is_available: true, sold_out_at: null });
    });

    it("la BD no admite hora de agotado en un plato disponible", async () => {
      const id = await createDish(t, owner.token, businessId, categoryId, "Ensaladilla");
      expect(() => t.sqlite.prepare("UPDATE dishes SET sold_out_at = ? WHERE id = ?").run(now(), id)).toThrow(/CHECK/);
    });
  });

  describe("PUT …/daily-reset", () => {
    it("desactivado por defecto; se activa y se lee en /v1/me y en el negocio", async () => {
      const me = async () =>
        ((await call(t, "GET", "/v1/me", { token: owner.token })).json() as { memberships: { business: Business }[] })
          .memberships[0]?.business;
      expect((await me())?.daily_reset_enabled).toBe(false);

      const response = await setDailyReset(true);
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ id: businessId, daily_reset_enabled: true });
      expect((await me())?.daily_reset_enabled).toBe(true);
      expect((await call(t, "GET", base, { token: owner.token })).json()).toMatchObject({ daily_reset_enabled: true });

      // Idempotente.
      expect((await setDailyReset(true)).json()).toMatchObject({ daily_reset_enabled: true });
      expect((await setDailyReset(false)).json()).toMatchObject({ daily_reset_enabled: false });
    });

    it("el personal también puede (permiso menu:write)", async () => {
      const staff = await registerUser(t, "agotados-staff@example.test");
      insertStaffMember(t, businessId, staff.userId);
      const response = await setDailyReset(true, base, staff.token);
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ daily_reset_enabled: true });
      // PATCH del negocio sigue siendo solo del dueño y no toca el reinicio.
      expect(errorCode(await call(t, "PATCH", base, { token: staff.token, body: { daily_reset_enabled: false } }))).toBe(
        "not_owner",
      );
      await setDailyReset(false);
    });

    it("PATCH del negocio ignora daily_reset_enabled", async () => {
      const response = await call(t, "PATCH", base, { token: owner.token, body: { daily_reset_enabled: true } });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ business: { daily_reset_enabled: false } });
    });

    it("otro usuario → 404 not_member; body no válido → 400 validation_failed; sin sesión → 401", async () => {
      const other = await registerUser(t, "agotados-otro@example.test");
      const foreign = await setDailyReset(true, base, other.token);
      expect(foreign.statusCode).toBe(404);
      expect(errorCode(foreign)).toBe("not_member");

      for (const body of [{}, { daily_reset_enabled: "sí" }]) {
        const response = await call(t, "PUT", `${base}/daily-reset`, { token: owner.token, body });
        expect(response.statusCode).toBe(400);
        expect(errorCode(response)).toBe("validation_failed");
      }
      expect((await call(t, "PUT", `${base}/daily-reset`, { body: { daily_reset_enabled: true } })).statusCode).toBe(401);
      expect((await call(t, "GET", base, { token: owner.token })).json()).toMatchObject({ daily_reset_enabled: false });
    });
  });

  describe("reinicio diario (tarea programada)", () => {
    let user: { token: string; userId: string };
    let a: { id: string; base: string };
    let disabled: { id: string; base: string };
    let empty: { id: string; base: string };
    let categoryA: string;
    let early: string;
    let disabledSoldOut: string;

    const run = () => t.container.useCases.availability.runDailyReset();
    const soldOutDish = (name: string) => createDish(t, user.token, a.id, categoryA, name, { is_available: false });
    const lastResetOn = (id: string) =>
      (t.sqlite.prepare("SELECT last_daily_reset_on AS day FROM businesses WHERE id = ?").get(id) as { day: string | null })
        .day;

    beforeAll(async () => {
      // Jueves 10/12/2026 a las 18:00 en Madrid (invierno, UTC+1).
      t.clock.set("2026-12-10T17:00:00.000Z");
      user = await registerUser(t, "reinicio@example.test");
      const make = async (slug: string) => {
        const id = (await createBusiness(t, user.token, slug)).id;
        return { id, base: `/v1/businesses/${id}` };
      };
      a = await make("reinicio-a");
      disabled = await make("reinicio-sin");
      empty = await make("reinicio-vacio");

      categoryA = await createCategory(t, user.token, a.id, "Tapas");
      const categoryDisabled = await createCategory(t, user.token, disabled.id, "Tapas");
      early = await soldOutDish("Agotado por la tarde");
      disabledSoldOut = await createDish(t, user.token, disabled.id, categoryDisabled, "Agotado", { is_available: false });

      expect((await setDailyReset(true, a.base, user.token)).statusCode).toBe(200);
      expect((await setDailyReset(true, empty.base, user.token)).statusCode).toBe(200);
    });

    it("al activarlo no se reinicia el mismo día: el primero es la mañana siguiente", async () => {
      expect(lastResetOn(a.id)).toBe("2026-12-10");
      expect(await run()).toEqual({ day: "2026-12-10", resetBusinessIds: [], changedBusinessIds: [] });
      expect(await dish(early, a.base, user.token)).toMatchObject({ is_available: false });
    });

    it("antes de las 06:00 de Madrid no hace nada (05:59 = 04:59 UTC en invierno)", async () => {
      t.clock.set("2026-12-11T04:59:59.000Z");
      expect((await run()).resetBusinessIds).toEqual([]);
      expect(await dish(early, a.base, user.token)).toMatchObject({ is_available: false });
    });

    it("a las 06:00 de Madrid vuelve lo agotado antes del corte, solo en los negocios activados", async () => {
      t.clock.set("2026-12-11T04:59:30.000Z");
      const late = await soldOutDish("Agotado a las 05:59");
      // Agotado DESPUÉS del corte (06:00:10 en Madrid): se queda agotado hasta mañana.
      t.clock.set("2026-12-11T05:00:10.000Z");
      const afterCutoff = await soldOutDish("Agotado a las 06:00:10");
      t.clock.set("2026-12-11T05:00:30.000Z");

      const result = await run();
      expect(result.day).toBe("2026-12-11");
      expect([...result.resetBusinessIds].sort()).toEqual([a.id, empty.id].sort());
      expect(result.changedBusinessIds).toEqual([a.id]);

      for (const id of [early, late]) {
        expect(await dish(id, a.base, user.token)).toMatchObject({ is_available: true, sold_out_at: null });
      }
      expect(await dish(afterCutoff, a.base, user.token)).toMatchObject({
        is_available: false,
        sold_out_at: "2026-12-11T05:00:10.000Z",
      });
      expect(await dish(disabledSoldOut, disabled.base, user.token)).toMatchObject({ is_available: false });
      expect(lastResetOn(a.id)).toBe("2026-12-11");
      expect(lastResetOn(empty.id)).toBe("2026-12-11");
      expect(lastResetOn(disabled.id)).toBeNull();

      // La API no cachea: la carta pública ya sale bien (la web revalida su caché por el webhook).
      const publicMenu = (await call(t, "GET", "/v1/public/menus/reinicio-a")).json() as {
        categories: { dishes: { id: string; is_available: boolean }[] }[];
      };
      const publicDishes = publicMenu.categories.flatMap((category) => category.dishes);
      const availableIds = publicDishes.filter((d) => d.is_available).map((d) => d.id);
      expect(availableIds).toEqual(expect.arrayContaining([early, late]));
      expect(publicDishes).toContainEqual(expect.objectContaining({ id: afterCutoff, is_available: false }));
    });

    it("idempotente: el mismo día de reinicio no se vuelve a aplicar", async () => {
      t.clock.set("2026-12-11T05:01:00.000Z");
      const id = await soldOutDish("Agotado a las 06:01");
      expect((await run()).resetBusinessIds).toEqual([]);
      t.clock.set("2026-12-11T22:00:00.000Z");
      expect((await run()).resetBusinessIds).toEqual([]);
      // 00:30 en Madrid del día 12: sigue siendo el día de reinicio del 11.
      t.clock.set("2026-12-11T23:30:00.000Z");
      expect((await run()).resetBusinessIds).toEqual([]);
      expect(await dish(id, a.base, user.token)).toMatchObject({ is_available: false });
    });

    it("el estado está en la BD: otro proceso (otro contenedor) tampoco lo repite", async () => {
      const { createContainer } = await import("../../src/container");
      const { testConfig } = await import("../helpers/test-app");
      const other = createContainer(testConfig("/no-se-usa"), { info() {}, warn() {}, error() {} }, {
        connection: t.container.connection,
        clock: t.clock,
        publicMenuCache: t.publicMenuCache,
      });
      expect((await other.useCases.availability.runDailyReset()).resetBusinessIds).toEqual([]);
    });

    it("si la API estaba parada a las 06:00, se aplica al volver", async () => {
      // Sábado 12/12 a las 11:00 en Madrid.
      t.clock.set("2026-12-12T10:00:00.000Z");
      const result = await run();
      expect(result.day).toBe("2026-12-12");
      expect(result.changedBusinessIds).toEqual([a.id]);
    });

    it("desactivado → no se aplica", async () => {
      await setDailyReset(false, a.base, user.token);
      t.clock.set("2026-12-13T12:00:00.000Z");
      const id = await soldOutDish("Agotado");
      t.clock.set("2026-12-14T06:00:00.000Z");
      expect((await run()).resetBusinessIds).toEqual([empty.id]);
      expect(lastResetOn(a.id)).toBe("2026-12-12");
      expect(await dish(id, a.base, user.token)).toMatchObject({ is_available: false });
    });

    it("en verano (UTC+2) el corte es a las 04:00 UTC", async () => {
      t.clock.set("2027-07-01T12:00:00.000Z");
      // La sesión del invierno ha caducado (30 días).
      const login = await call(t, "POST", "/v1/auth/login", {
        body: { email: "reinicio@example.test", password: DEFAULT_PASSWORD },
      });
      user.token = (login.json() as { session: { token: string } }).session.token;
      await setDailyReset(true, a.base, user.token);
      const id = await soldOutDish("Agotado en verano");
      t.clock.set("2027-07-02T03:59:00.000Z");
      expect((await run()).changedBusinessIds).toEqual([]);
      t.clock.set("2027-07-02T04:00:00.000Z");
      expect((await run()).changedBusinessIds).toEqual([a.id]);
      expect(await dish(id, a.base, user.token)).toMatchObject({ is_available: true });
    });

    it("la tarea avisa a la web de los negocios con cambios y reintenta si el webhook falla", async () => {
      const job = createDailyResetJob({
        useCases: t.container.useCases,
        logger: { info() {}, warn() {}, error() {} },
        maxRevalidationAttempts: 3,
      });
      t.publicMenuCache.calls.length = 0;

      // Día 3: el webhook falla una vez y se reintenta en la siguiente ejecución.
      t.clock.set("2027-07-03T03:00:00.000Z");
      await soldOutDish("Agotado");
      t.clock.set("2027-07-03T04:00:00.000Z");
      t.publicMenuCache.failNext(1);
      await job.tick();
      await job.tick();
      expect(t.publicMenuCache.calls).toEqual([[a.id], [a.id]]);

      // Sin cambios no hay llamadas.
      await job.tick();
      expect(t.publicMenuCache.calls).toHaveLength(2);

      // Día 4: falla siempre → desiste tras 3 intentos.
      t.publicMenuCache.calls.length = 0;
      await soldOutDish("Agotado");
      t.clock.set("2027-07-04T04:00:00.000Z");
      t.publicMenuCache.failNext(10);
      for (let i = 0; i < 5; i++) await job.tick();
      expect(t.publicMenuCache.calls).toEqual([[a.id], [a.id], [a.id]]);
      t.publicMenuCache.failNext(0);

      // Las ejecuciones no se solapan.
      const [first, second] = [job.tick(), job.tick()];
      expect(first).toBe(second);
      await first;
      await job.stop();
    });
  });
});
