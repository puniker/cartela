import { describe, expect, it } from "vitest";

import {
  MINUS,
  NBSP,
  daysBetween,
  formatAtTime,
  formatAverage,
  formatCount,
  formatDayRange,
  formatMonthLabel,
  formatPercent,
  formatPoints,
  formatSignedPercent,
  isoWeekday,
  madridDateKey,
  madridMonthKey,
  monthsBetween,
  parseMonthParam,
  shiftMonth,
} from "./format";

describe("números", () => {
  it("agrupa los miles también con 4 cifras (1.356)", () => {
    expect(formatCount(1356)).toBe("1.356");
    expect(formatCount(999)).toBe("999");
    expect(formatCount(12345)).toBe("12.345");
  });

  it("media con un decimal por debajo de 10 y entera a partir de ahí", () => {
    expect(formatAverage(0.45)).toBe("0,5");
    expect(formatAverage(7)).toBe("7");
    expect(formatAverage(123.27)).toBe("123");
    expect(formatAverage(1104.6)).toBe("1.105");
  });

  it("porcentajes enteros con espacio no separable", () => {
    expect(formatPercent(82.4)).toBe(`82${NBSP}%`);
    expect(formatPercent(0.3)).toBe(`<1${NBSP}%`);
    expect(formatPercent(0)).toBe(`0${NBSP}%`);
    expect(formatPercent(0.3, false)).toBe(`0${NBSP}%`);
  });

  it("variaciones con signo y signo menos tipográfico", () => {
    expect(formatSignedPercent(18)).toBe(`+18${NBSP}%`);
    expect(formatSignedPercent(-14)).toBe(`${MINUS}14${NBSP}%`);
    expect(formatSignedPercent(0)).toBe(`0${NBSP}%`);
    expect(formatPoints(6)).toBe(`+6${NBSP}pts`);
    expect(formatPoints(-3)).toBe(`${MINUS}3${NBSP}pts`);
  });
});

describe("fechas", () => {
  it("día de la semana ISO", () => {
    expect(isoWeekday("2026-12-06")).toBe(7); // domingo
    expect(isoWeekday("2026-12-07")).toBe(1); // lunes
    expect(isoWeekday("2026-11-28")).toBe(6); // sábado
  });

  it("meses y rangos en castellano", () => {
    expect(formatMonthLabel("2026-12")).toBe("Diciembre 2026");
    expect(formatDayRange("2026-11-01", "2026-11-11")).toBe("1–11 de noviembre");
    expect(formatDayRange("2026-11-01", "2026-11-11", true)).toBe("1–11 nov");
    expect(formatDayRange("2026-11-01", "2026-11-01")).toBe("1 de noviembre");
  });

  it("días entre fechas sin horas (inmune al cambio de hora)", () => {
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
  });

  it("fecha, mes y hora de Madrid", () => {
    // 23:30 UTC del 31 de diciembre = 00:30 del 1 de enero en Madrid.
    expect(madridDateKey("2026-12-31T23:30:00.000Z")).toBe("2027-01-01");
    expect(madridMonthKey("2026-12-31T23:30:00.000Z")).toBe("2027-01");
    expect(formatAtTime("2026-12-11T16:40:00.000Z")).toBe("a las 17:40");
    expect(formatAtTime("2026-12-11T00:05:00.000Z")).toBe("a la 1:05");
    // Verano (UTC+2).
    expect(formatAtTime("2026-07-01T10:00:00.000Z")).toBe("a las 12:00");
  });

  it("parámetro ?mes=", () => {
    expect(parseMonthParam("2026-08")).toBe("2026-08");
    expect(parseMonthParam("2026-13")).toBeNull();
    expect(parseMonthParam("agosto")).toBeNull();
    expect(parseMonthParam(undefined)).toBeNull();
  });

  it("meses: desplazar y listar del más reciente al más antiguo", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(monthsBetween("2026-10", "2027-01")).toEqual(["2027-01", "2026-12", "2026-11", "2026-10"]);
    expect(monthsBetween("2026-12", "2026-12")).toEqual(["2026-12"]);
  });
});

describe("visitsMonthHref", () => {
  it("el mes en curso sin parámetro; el resto con ?mes=", async () => {
    const { visitsMonthHref } = await import("./routes");
    expect(visitsMonthHref("2026-12", "2026-12")).toBe("/panel/visitas");
    expect(visitsMonthHref("2026-08", "2026-12")).toBe("/panel/visitas?mes=2026-08");
  });
});
