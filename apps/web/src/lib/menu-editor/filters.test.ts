import type { AppLanguage } from "@cartela/shared/languages";
import { describe, expect, it } from "vitest";

import { countByFilter, filterDishes, isDishFilter, isFiltering, matchesSearch, normalizeSearch } from "./filters";

const LANGS: AppLanguage[] = ["es", "en"];

const pulpo = {
  id: "pulpo",
  isAvailable: false,
  imagePath: "dish-images/b/pulpo/a.jpg",
  translations: { es: { name: "Pulpo a la gallega" }, en: { name: "Galician octopus" } },
};
const pintxo = {
  id: "pintxo",
  isAvailable: true,
  imagePath: null,
  translations: { es: { name: "Pintxo de pulpo y patata" } },
};
const creme = {
  id: "creme",
  isAvailable: true,
  imagePath: "dish-images/b/creme/a.jpg",
  translations: { es: { name: "Crème brûlée", description: "Con azúcar" }, en: { name: "Crème brûlée" } },
};
const DISHES = [pulpo, pintxo, creme];

describe("normalizeSearch y matchesSearch", () => {
  it("ignora mayúsculas, tildes y espacios de más", () => {
    expect(normalizeSearch("  Crème   BRÛLÉE ")).toBe("creme brulee");
    expect(matchesSearch(creme, "creme")).toBe(true);
    expect(matchesSearch(pulpo, "PUL")).toBe(true);
  });

  it("busca en el nombre de cualquier idioma, no en la descripción", () => {
    expect(matchesSearch(pulpo, "octopus")).toBe(true);
    expect(matchesSearch(creme, "azucar")).toBe(false);
  });

  it("búsqueda vacía: todos", () => {
    expect(matchesSearch(pintxo, "   ")).toBe(true);
  });
});

describe("filterDishes y countByFilter", () => {
  it("cuenta cada filtro sobre la carta completa", () => {
    // creme: falta la descripción en inglés; pintxo: falta el nombre en inglés.
    expect(countByFilter(DISHES, LANGS)).toEqual({ all: 3, "sold-out": 1, "no-photo": 1, untranslated: 2 });
  });

  it("aplica filtro y búsqueda a la vez, conservando el orden", () => {
    expect(filterDishes(DISHES, { query: "pul", filter: "all", languages: LANGS }).map((d) => d.id)).toEqual([
      "pulpo",
      "pintxo",
    ]);
    expect(filterDishes(DISHES, { query: "pul", filter: "sold-out", languages: LANGS }).map((d) => d.id)).toEqual([
      "pulpo",
    ]);
    expect(filterDishes(DISHES, { query: "", filter: "no-photo", languages: LANGS }).map((d) => d.id)).toEqual([
      "pintxo",
    ]);
    expect(filterDishes(DISHES, { query: "", filter: "untranslated", languages: LANGS }).map((d) => d.id)).toEqual([
      "pintxo",
      "creme",
    ]);
  });

  it("sin idiomas activos además del castellano no hay nada sin traducir", () => {
    expect(countByFilter(DISHES, ["es"]).untranslated).toBe(0);
  });

  it("isFiltering e isDishFilter", () => {
    expect(isFiltering("", "all")).toBe(false);
    expect(isFiltering("  ", "all")).toBe(false);
    expect(isFiltering("a", "all")).toBe(true);
    expect(isFiltering("", "sold-out")).toBe(true);
    expect(isDishFilter("no-photo")).toBe(true);
    expect(isDishFilter("otro")).toBe(false);
  });
});
