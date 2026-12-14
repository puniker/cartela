import { describe, expect, it } from "vitest";

import {
  compareMonths,
  daysInMonth,
  denseDaily,
  parseMonth,
  previousMonth,
  visitLocalTime,
  visitStatsPeriods,
} from "../../src/domain/visits";

const at = (iso: string) => visitLocalTime(new Date(iso));
const today = (date: string) => {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return { month: { year, month }, day };
};

describe("visitas: fecha, hora y día de la semana en Europe/Madrid", () => {
  it("invierno (UTC+1) y verano (UTC+2)", () => {
    expect(at("2026-12-11T10:00:00.000Z")).toMatchObject({ date: "2026-12-11", hour: 11, weekday: 5 });
    expect(at("2026-07-15T22:30:00.000Z")).toMatchObject({ date: "2026-07-16", hour: 0, weekday: 4 });
  });

  it("cambia de día, mes y año con la hora local, no con la UTC", () => {
    expect(at("2026-12-31T23:30:00.000Z")).toMatchObject({
      date: "2027-01-01",
      hour: 0,
      weekday: 5,
      month: { year: 2027, month: 1 },
      day: 1,
    });
    expect(at("2026-12-06T22:59:59.999Z")).toMatchObject({ date: "2026-12-06", hour: 23, weekday: 7 });
    expect(at("2026-12-06T23:00:00.000Z")).toMatchObject({ date: "2026-12-07", hour: 0, weekday: 1 });
  });

  it("día del cambio de hora de marzo: de las 01:59 se pasa a las 03:00", () => {
    expect(at("2026-03-29T00:59:59.000Z")).toMatchObject({ date: "2026-03-29", hour: 1, weekday: 7 });
    expect(at("2026-03-29T01:00:00.000Z")).toMatchObject({ date: "2026-03-29", hour: 3, weekday: 7 });
  });

  it("día del cambio de hora de octubre: las 02:xx se repiten (CEST y luego CET)", () => {
    expect(at("2026-10-24T22:30:00.000Z")).toMatchObject({ date: "2026-10-25", hour: 0, weekday: 7 });
    expect(at("2026-10-25T00:30:00.000Z")).toMatchObject({ date: "2026-10-25", hour: 2, weekday: 7 });
    expect(at("2026-10-25T01:30:00.000Z")).toMatchObject({ date: "2026-10-25", hour: 2, weekday: 7 });
    expect(at("2026-10-25T02:30:00.000Z")).toMatchObject({ date: "2026-10-25", hour: 3, weekday: 7 });
  });
});

describe("visitas: meses", () => {
  it("días del mes con años bisiestos", () => {
    expect(daysInMonth({ year: 2026, month: 2 })).toBe(28);
    expect(daysInMonth({ year: 2028, month: 2 })).toBe(29);
    expect(daysInMonth({ year: 2100, month: 2 })).toBe(28);
    expect(daysInMonth({ year: 2000, month: 2 })).toBe(29);
    expect(daysInMonth({ year: 2026, month: 11 })).toBe(30);
    expect(daysInMonth({ year: 2026, month: 12 })).toBe(31);
  });

  it("mes anterior y comparación", () => {
    expect(previousMonth({ year: 2027, month: 1 })).toEqual({ year: 2026, month: 12 });
    expect(previousMonth(parseMonth("2026-12"))).toEqual({ year: 2026, month: 11 });
    expect(compareMonths(parseMonth("2026-12"), parseMonth("2027-01"))).toBeLessThan(0);
    expect(compareMonths(parseMonth("2026-12"), parseMonth("2026-12"))).toBe(0);
  });
});

describe("visitas: periodos de las estadísticas (spec §6.3)", () => {
  it("mes en curso: del 1 a hoy y los mismos días del mes anterior", () => {
    expect(visitStatsPeriods(parseMonth("2026-12"), today("2026-12-11"))).toEqual({
      isCurrentMonth: true,
      daysInMonth: 31,
      current: { from: "2026-12-01", to: "2026-12-11" },
      comparison: { from: "2026-11-01", to: "2026-11-11" },
      previousMonth: { from: "2026-11-01", to: "2026-11-30" },
    });
  });

  it("mes en curso el día 31 frente a un mes anterior de 30 días: la comparación acaba el 30", () => {
    const periods = visitStatsPeriods(parseMonth("2026-12"), today("2026-12-31"));
    expect(periods?.current).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(periods?.comparison).toEqual({ from: "2026-11-01", to: "2026-11-30" });
  });

  it("31 de marzo frente a febrero (28 o 29 días)", () => {
    expect(visitStatsPeriods(parseMonth("2026-03"), today("2026-03-31"))?.comparison).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
    expect(visitStatsPeriods(parseMonth("2028-03"), today("2028-03-30"))?.comparison).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
  });

  it("enero se compara con diciembre del año anterior", () => {
    expect(visitStatsPeriods(parseMonth("2027-01"), today("2027-01-05"))).toMatchObject({
      comparison: { from: "2026-12-01", to: "2026-12-05" },
      previousMonth: { from: "2026-12-01", to: "2026-12-31" },
    });
  });

  it("mes pasado: el mes entero contra el mes anterior entero", () => {
    expect(visitStatsPeriods(parseMonth("2026-11"), today("2026-12-11"))).toEqual({
      isCurrentMonth: false,
      daysInMonth: 30,
      current: { from: "2026-11-01", to: "2026-11-30" },
      comparison: { from: "2026-10-01", to: "2026-10-31" },
      previousMonth: { from: "2026-10-01", to: "2026-10-31" },
    });
  });

  it("mes anterior al alta del local: periodos normales (las cifras salen a cero)", () => {
    expect(visitStatsPeriods(parseMonth("2025-02"), today("2026-12-11"))).toMatchObject({
      isCurrentMonth: false,
      daysInMonth: 28,
      current: { from: "2025-02-01", to: "2025-02-28" },
      comparison: { from: "2025-01-01", to: "2025-01-31" },
    });
  });

  it("mes futuro → null", () => {
    expect(visitStatsPeriods(parseMonth("2027-01"), today("2026-12-31"))).toBeNull();
    expect(visitStatsPeriods(parseMonth("2026-12"), today("2026-11-30"))).toBeNull();
  });

  it("serie diaria densa con ceros", () => {
    expect(
      denseDaily({ from: "2026-11-01", to: "2026-11-04" }, [
        { date: "2026-11-02", visits: 3 },
        { date: "2026-11-04", visits: 1 },
      ]),
    ).toEqual([
      { date: "2026-11-01", visits: 0 },
      { date: "2026-11-02", visits: 3 },
      { date: "2026-11-03", visits: 0 },
      { date: "2026-11-04", visits: 1 },
    ]);
  });
});
