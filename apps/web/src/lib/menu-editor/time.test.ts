import { describe, expect, it } from "vitest";

import { capitalize, formatLongDate, formatSoldOutSince, greetingFor, madridDayKey } from "./time";

// Viernes 11 de diciembre de 2026, 16:30 en Madrid (UTC+1 en invierno).
const NOW = new Date("2026-12-11T15:30:00.000Z");

describe("formatSoldOutSince", () => {
  it("hoy: la hora de Madrid, no la UTC", () => {
    expect(formatSoldOutSince("2026-12-11T13:10:00.000Z", NOW)).toBe("desde las 14:10");
    expect(formatSoldOutSince("2026-12-11T08:05:00.000Z", NOW)).toBe("desde las 9:05");
  });

  it("a la una: «desde la 1:05»", () => {
    expect(formatSoldOutSince("2026-12-11T00:05:00.000Z", NOW)).toBe("desde la 1:05");
  });

  it("usa el día de Madrid para decidir si es hoy (23:30 UTC ya es mañana en Madrid)", () => {
    const now = new Date("2026-12-12T08:00:00.000Z");
    expect(formatSoldOutSince("2026-12-11T23:30:00.000Z", now)).toBe("desde las 0:30");
    expect(formatSoldOutSince("2026-12-11T22:30:00.000Z", now)).toBe("desde ayer");
  });

  it("ayer y antes", () => {
    expect(formatSoldOutSince("2026-12-10T20:00:00.000Z", NOW)).toBe("desde ayer");
    expect(formatSoldOutSince("2026-12-09T12:00:00.000Z", NOW)).toBe("desde el 9 dic");
  });

  it("en verano (UTC+2) y al cruzar el cambio de hora", () => {
    const summer = new Date("2026-07-15T10:00:00.000Z");
    expect(formatSoldOutSince("2026-07-15T12:10:00.000Z", summer)).toBe("desde las 14:10");
    // 29 de marzo de 2026: cambio a horario de verano. Ayer = 28 de marzo.
    const afterDst = new Date("2026-03-29T09:00:00.000Z");
    expect(formatSoldOutSince("2026-03-28T21:00:00.000Z", afterDst)).toBe("desde ayer");
  });

  it("sin fecha o con una fecha no válida", () => {
    expect(formatSoldOutSince(null, NOW)).toBeNull();
    expect(formatSoldOutSince(undefined, NOW)).toBeNull();
    expect(formatSoldOutSince("no es una fecha", NOW)).toBeNull();
  });

  it("una fecha algo posterior a `now` (relojes desfasados) cuenta como hoy", () => {
    expect(formatSoldOutSince("2026-12-11T15:31:00.000Z", NOW)).toBe("desde las 16:31");
  });
});

describe("madridDayKey", () => {
  it("devuelve el día natural en Madrid", () => {
    expect(madridDayKey(new Date("2026-12-31T23:30:00.000Z"))).toBe("2027-01-01");
  });
});

describe("greetingFor y formatLongDate", () => {
  it("saluda según la hora de Madrid", () => {
    expect(greetingFor(new Date("2026-12-11T07:00:00.000Z"))).toBe("Buenos días"); // 8:00
    expect(greetingFor(NOW)).toBe("Buenas tardes"); // 16:30
    expect(greetingFor(new Date("2026-12-11T21:00:00.000Z"))).toBe("Buenas noches"); // 22:00
    expect(greetingFor(new Date("2026-12-11T03:00:00.000Z"))).toBe("Buenas noches"); // 4:00
  });

  it("fecha larga con el día de la semana en mayúscula", () => {
    expect(formatLongDate(NOW)).toBe("Viernes 11 de diciembre");
  });

  it("capitalize", () => {
    expect(capitalize("desde las 14:10")).toBe("Desde las 14:10");
    expect(capitalize("")).toBe("");
  });
});
