import { afterEach, describe, expect, it, vi } from "vitest";

import { formatDate, formatPrice, parsePriceInput, priceToInput } from "./format";

const nbsp = " ";

describe("formatPrice", () => {
  it("formatea en euros con convención es-ES", () => {
    expect(formatPrice(12.5)).toBe(`12,50${nbsp}€`);
    expect(formatPrice("3")).toBe(`3,00${nbsp}€`);
    expect(formatPrice(1234.5)).toBe(`1234,50${nbsp}€`);
    expect(formatPrice(12345.5)).toBe(`12.345,50${nbsp}€`);
  });

  it("null o valores no numéricos → null (según mercado)", () => {
    expect(formatPrice(null)).toBeNull();
    expect(formatPrice(undefined)).toBeNull();
    expect(formatPrice("abc")).toBeNull();
  });
});

describe("parsePriceInput", () => {
  it.each([
    ["12,50", 12.5],
    ["12.50", 12.5],
    ["12", 12],
    ["1.234,5", 1234.5],
    ["12 €", 12],
    ["0", 0],
  ])("%s → %s", (input, expected) => {
    expect(parsePriceInput(input)).toEqual({ ok: true, value: expected });
  });

  it("vacío → null", () => {
    expect(parsePriceInput("  ")).toEqual({ ok: true, value: null });
  });

  it("rechaza negativos, texto y más de 2 decimales", () => {
    expect(parsePriceInput("-3").ok).toBe(false);
    expect(parsePriceInput("doce").ok).toBe(false);
    expect(parsePriceInput("1,234").ok).toBe(false);
    expect(parsePriceInput("100000000").ok).toBe(false);
  });

  it("priceToInput es el inverso para el formulario", () => {
    expect(priceToInput(12.5)).toBe("12,50");
    expect(priceToInput(null)).toBe("");
  });
});

describe("formatPrice: casos adicionales", () => {
  it("cero se formatea (no es 'según mercado')", () => {
    expect(formatPrice(0)).toBe(`0,00${nbsp}€`);
  });

  it("NaN e Infinity → null", () => {
    expect(formatPrice(Number.NaN)).toBeNull();
    expect(formatPrice(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("cadena numérica con punto decimal (formato de la BD) se formatea", () => {
    expect(formatPrice("12.5")).toBe(`12,50${nbsp}€`);
  });
});

describe("parsePriceInput: casos adicionales", () => {
  it.each([
    ["9,50", 9.5],
    ["9.50", 9.5],
    ["9,5", 9.5],
    ["12,50 €", 12.5],
    ["€ 12,50", 12.5],
    ["0,01", 0.01],
    ["1.234.567", 1234567],
    ["99999999,99", 99999999.99],
  ])("%j → %j", (input, expected) => {
    expect(parsePriceInput(input)).toEqual({ ok: true, value: expected });
  });

  it("null y undefined → null (según mercado)", () => {
    expect(parsePriceInput(null)).toEqual({ ok: true, value: null });
    expect(parsePriceInput(undefined)).toEqual({ ok: true, value: null });
  });

  it("texto → error", () => {
    expect(parsePriceInput("abc").ok).toBe(false);
  });

  it("más de 2 decimales → error (con coma y con punto)", () => {
    expect(parsePriceInput("9,123").ok).toBe(false);
    expect(parsePriceInput("9.123").ok).toBe(false);
    expect(parsePriceInput("0,001").ok).toBe(false);
  });

  it("negativos y signos → error", () => {
    expect(parsePriceInput("-0").ok).toBe(false);
    expect(parsePriceInput("+5").ok).toBe(false);
  });

  it("límite numeric(10,2): 100 000 000 (con coma o punto) → 'demasiado alto'", () => {
    expect(parsePriceInput("100000000,00")).toEqual({ ok: false, error: "El precio es demasiado alto." });
    expect(parsePriceInput("100000000")).toEqual({ ok: false, error: "El precio es demasiado alto." });
  });

  it("el error de formato es el mismo mensaje para cualquier entrada inválida", () => {
    const result = parsePriceInput("doce");
    expect(result).toEqual({
      ok: false,
      error: "Escribe un precio válido, por ejemplo 12,50 (máximo 2 decimales).",
    });
  });
});

describe("priceToInput: casos adicionales", () => {
  it("entero y cero se muestran con dos decimales", () => {
    expect(priceToInput(3)).toBe("3,00");
    expect(priceToInput(0)).toBe("0,00");
  });

  it("cadena de la BD con punto → coma con dos decimales", () => {
    expect(priceToInput("1234.5")).toBe("1234,50");
  });

  it("valor no numérico → cadena vacía", () => {
    expect(priceToInput("abc")).toBe("");
    expect(priceToInput(undefined)).toBe("");
  });
});

describe("formatDate (zona horaria fijada)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fecha corta en castellano con TZ=UTC", () => {
    vi.stubEnv("TZ", "UTC");
    expect(formatDate("2026-11-12T12:00:00Z")).toBe("12 nov 2026");
    expect(formatDate(new Date("2026-01-05T12:00:00Z"))).toBe("5 ene 2026");
  });
});
