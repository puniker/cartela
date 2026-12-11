import { describe, expect, it } from "vitest";

import { formatMenuPrice } from "./price";

const nbsp = " ";

describe("formatMenuPrice", () => {
  it("enteros sin decimales y el resto con dos, formato es-ES", () => {
    expect(formatMenuPrice(3, "Según mercado")).toBe(`3${nbsp}€`);
    expect(formatMenuPrice(3.5, "x")).toBe(`3,50${nbsp}€`);
    expect(formatMenuPrice(12.9, "x")).toBe(`12,90${nbsp}€`);
    expect(formatMenuPrice(1250, "x")).toBe(`1250${nbsp}€`);
    expect(formatMenuPrice(0, "x")).toBe(`0${nbsp}€`);
  });

  it("null → texto 'según mercado' del idioma", () => {
    expect(formatMenuPrice(null, "Market price")).toBe("Market price");
  });
});
