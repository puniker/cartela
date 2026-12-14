import type { VisitStats } from "@cartela/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  call,
  createBusiness,
  createTestApp,
  DEFAULT_PASSWORD,
  registerUser,
  type TestApp,
} from "../helpers/test-app";

/**
 * Frontera de mes en Europe/Madrid (specs/visitas/spec.md §3 y §8.5): una visita a las 23:30Z del último
 * día del mes ya es del día 1 del mes siguiente en Madrid, y cada visita cae en su mes y día de Madrid.
 */
describe("visitas: frontera de mes en Europe/Madrid", () => {
  let t: TestApp;
  let owner: { token: string; userId: string };
  let businessId: string;

  const visitAt = async (iso: string) => {
    t.clock.set(iso);
    const response = await call(t, "POST", "/v1/public/menus/bar-frontera-mes/visits", { body: { source: "link" } });
    expect(response.statusCode).toBe(204);
  };
  const statsFor = async (month: string): Promise<VisitStats> => {
    const response = await call(t, "GET", `/v1/businesses/${businessId}/visits?month=${month}`, {
      token: owner.token,
    });
    expect(response.statusCode).toBe(200);
    return response.json() as VisitStats;
  };
  const dayVisits = (period: { daily: { date: string; visits: number }[] }, date: string) =>
    period.daily.find((day) => day.date === date)?.visits;

  beforeAll(async () => {
    t = await createTestApp();
    t.clock.set("2026-06-01T10:00:00.000Z");
    owner = await registerUser(t, "frontera-mes@example.test");
    businessId = (await createBusiness(t, owner.token, "bar-frontera-mes")).id;

    // Visitas en el borde de cada mes (la de 21:59:59.999Z de agosto es 23:59 de Madrid, CEST).
    await visitAt("2026-08-31T21:59:59.999Z"); // Madrid 31-ago 23:59 → agosto
    await visitAt("2026-08-31T22:30:00.000Z"); // Madrid 1-sep 00:30 → septiembre, hora 0
    await visitAt("2026-11-30T22:59:59.999Z"); // Madrid 30-nov 23:59 (CET) → noviembre
    await visitAt("2026-11-30T23:30:00.000Z"); // Madrid 1-dic 00:30 → diciembre, hora 0
    await visitAt("2026-12-31T23:30:00.000Z"); // Madrid 1-ene-2027 00:30 → enero 2027

    // Re-login: el reloj avanza más que la caducidad de la sesión.
    t.clock.set("2027-01-02T10:00:00.000Z");
    const login = await call(t, "POST", "/v1/auth/login", {
      body: { email: "frontera-mes@example.test", password: DEFAULT_PASSWORD },
    });
    expect(login.statusCode).toBe(200);
    owner.token = (login.json() as { session: { token: string } }).session.token;
  });

  afterAll(async () => {
    await t.close();
  });

  it("agosto: la visita de las 23:59 de Madrid del 31 cuenta en agosto y en ningún otro mes", async () => {
    const stats = await statsFor("2026-08");
    expect(stats.current.from).toBe("2026-08-01");
    expect(stats.current.to).toBe("2026-08-31");
    expect(stats.current.total).toBe(1);
    expect(dayVisits(stats.current, "2026-08-31")).toBe(1);
    expect(stats.current.by_weekday_hour).toEqual([{ weekday: 1, hour: 23, visits: 1 }]);
  });

  it("septiembre: la visita de las 00:30 de Madrid del 1 cuenta en septiembre, hora 0, día ISO correcto", async () => {
    const stats = await statsFor("2026-09");
    expect(stats.current.total).toBe(1);
    expect(stats.current.daily[0]).toEqual({ date: "2026-09-01", visits: 1 });
    // 1-sep-2026 es martes (ISO 2).
    expect(stats.current.by_weekday_hour).toEqual([{ weekday: 2, hour: 0, visits: 1 }]);
  });

  it("octubre: sin visitas (ninguna cae entre el 1 de septiembre y el 30 de noviembre)", async () => {
    const stats = await statsFor("2026-10");
    expect(stats.current.total).toBe(0);
    expect(stats.current.daily.every((day) => day.visits === 0)).toBe(true);
  });

  it("noviembre: la visita de las 23:59 de Madrid del 30 cuenta en noviembre (CET)", async () => {
    const stats = await statsFor("2026-11");
    expect(stats.current.total).toBe(1);
    expect(dayVisits(stats.current, "2026-11-30")).toBe(1);
    expect(stats.current.by_weekday_hour).toEqual([{ weekday: 1, hour: 23, visits: 1 }]);
  });

  it("diciembre: la visita de las 00:30 de Madrid del 1 cuenta en diciembre, y la del 30-nov aparece como mes anterior", async () => {
    const stats = await statsFor("2026-12");
    expect(stats.current.total).toBe(1);
    expect(stats.current.daily[0]).toEqual({ date: "2026-12-01", visits: 1 });
    // 1-dic-2026 es martes (ISO 2).
    expect(stats.current.by_weekday_hour).toEqual([{ weekday: 2, hour: 0, visits: 1 }]);
    expect(dayVisits({ daily: stats.previous_month_daily }, "2026-11-30")).toBe(1);
    expect(stats.previous_month_daily.reduce((sum, day) => sum + day.visits, 0)).toBe(1);
  });

  it("enero 2027 (mes en curso): la visita de las 00:30 de Madrid del 1 cuenta en enero, no en diciembre", async () => {
    const stats = await statsFor("2027-01");
    expect(stats.is_current_month).toBe(true);
    expect(stats.current.from).toBe("2027-01-01");
    expect(stats.current.to).toBe("2027-01-02");
    expect(stats.current.total).toBe(1);
    expect(stats.current.daily[0]).toEqual({ date: "2027-01-01", visits: 1 });
  });

  it("cada visita cae en su mes: los totales por mes suman 5 y la primera visita es la de agosto", async () => {
    const months = ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01"];
    const totals = [];
    for (const month of months) {
      totals.push((await statsFor(month)).current.total);
    }
    expect(totals).toEqual([1, 1, 0, 1, 1, 1]);
    expect(totals.reduce((sum, n) => sum + n, 0)).toBe(5);

    const latest = await statsFor("2027-01");
    expect(latest.first_visit_at).toBe("2026-08-31T21:59:59.999Z");
  });
});
