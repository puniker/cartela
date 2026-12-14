import { describe, expect, it } from "vitest";

import { issuesToApiError } from "./errors";
import { recordMenuVisitSchema, visitStatsQuerySchema } from "./schemas";
import { VISIT_MONTH_PATTERN, normalizeDeviceLanguage } from "./visits";

describe("normalizeDeviceLanguage", () => {
  it("se queda con la subetiqueta primaria en minúsculas", () => {
    expect(normalizeDeviceLanguage("en-GB")).toBe("en");
    expect(normalizeDeviceLanguage("ES")).toBe("es");
    expect(normalizeDeviceLanguage(" pt-BR ")).toBe("pt");
    expect(normalizeDeviceLanguage("zh_Hant_TW")).toBe("zh");
    expect(normalizeDeviceLanguage("ast-ES")).toBe("ast");
    expect(normalizeDeviceLanguage("ja")).toBe("ja");
  });

  it("lo que no es un idioma de 2–3 letras → null", () => {
    for (const value of ["", "  ", "x", "i-klingon", "abcd", "e1", "-en", "es!", "x".repeat(200), null, undefined]) {
      expect(normalizeDeviceLanguage(value)).toBeNull();
    }
  });
});

describe("recordMenuVisitSchema", () => {
  it("normaliza device_language sin fallar la validación", () => {
    expect(recordMenuVisitSchema.parse({ source: "qr", device_language: "en-US" })).toEqual({
      source: "qr",
      device_language: "en",
    });
    expect(recordMenuVisitSchema.parse({ source: "link", device_language: "¿idioma?" })).toEqual({
      source: "link",
      device_language: null,
    });
    expect(recordMenuVisitSchema.parse({ source: "link", device_language: null })).toEqual({
      source: "link",
      device_language: null,
    });
    expect(recordMenuVisitSchema.parse({ source: "link" })).toEqual({ source: "link", device_language: null });
  });

  it("source obligatorio y qr | link; device_language de otro tipo → validation_failed", () => {
    for (const input of [{}, { source: "email" }, { source: "qr", device_language: 3 }]) {
      const result = recordMenuVisitSchema.safeParse(input);
      expect(result.success).toBe(false);
      if (!result.success) expect(issuesToApiError(result.error.issues).code).toBe("validation_failed");
    }
  });
});

describe("visitStatsQuerySchema", () => {
  it("month opcional con formato YYYY-MM, desde 2000-01", () => {
    expect(visitStatsQuerySchema.parse({})).toEqual({});
    expect(visitStatsQuerySchema.parse({ month: "2026-12" })).toEqual({ month: "2026-12" });
    expect(visitStatsQuerySchema.parse({ month: "2000-01" })).toEqual({ month: "2000-01" });
    expect(VISIT_MONTH_PATTERN.test("2026-13")).toBe(false);
  });

  it("formato no válido → validation_failed en field_errors.month", () => {
    for (const month of ["2026-13", "2026-00", "2026-1", "26-12", "2026-12-01", "", "0000-01", "1999-12"]) {
      const result = visitStatsQuerySchema.safeParse({ month });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(issuesToApiError(result.error.issues)).toEqual({
          code: "validation_failed",
          field_errors: { month: "validation_failed" },
        });
      }
    }
  });
});
