import { describe, expect, it } from "vitest";

import { formatMenuPrice } from "./price";

const nbsp = "\u00a0";

describe("formatMenuPrice", () => {
  it("siempre con dos decimales, formato es-ES (también los enteros)", () => {
    expect(formatMenuPrice(3, "Según mercado")).toBe(`3,00${nbsp}€`);
    expect(formatMenuPrice(9, "x")).toBe(`9,00${nbsp}€`);
    expect(formatMenuPrice(3.5, "x")).toBe(`3,50${nbsp}€`);
    expect(formatMenuPrice(12.9, "x")).toBe(`12,90${nbsp}€`);
    expect(formatMenuPrice(1250, "x")).toBe(`1250,00${nbsp}€`);
    expect(formatMenuPrice(0, "x")).toBe(`0,00${nbsp}€`);
  });

  it("null o no finito → texto 'según mercado' del idioma", () => {
    expect(formatMenuPrice(null, "Market price")).toBe("Market price");
    expect(formatMenuPrice(Number.NaN, "Tagespreis")).toBe("Tagespreis");
  });
});
