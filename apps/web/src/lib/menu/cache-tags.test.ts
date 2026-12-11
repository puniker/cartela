import { describe, expect, it } from "vitest";

import { CATALOG_CACHE_LIFE, CATALOG_TAG, MENU_CACHE_LIFE, menuSlugTag, menuTag } from "./cache-tags";

describe("menuTag", () => {
  it("devuelve menu:<business_id>", () => {
    expect(menuTag("123e4567-e89b-12d3-a456-426614174000")).toBe("menu:123e4567-e89b-12d3-a456-426614174000");
  });

  it("etiquetas de negocios distintos no colisionan", () => {
    expect(menuTag("a")).not.toBe(menuTag("b"));
  });
});

describe("menuSlugTag", () => {
  it("normaliza el slug a minúsculas", () => {
    expect(menuSlugTag("Bar-Pepe")).toBe("menu-slug:bar-pepe");
    expect(menuSlugTag("bar-pepe")).toBe("menu-slug:bar-pepe");
  });
});

describe("catálogo", () => {
  it("la etiqueta de catálogos es 'catalog'", () => {
    expect(CATALOG_TAG).toBe("catalog");
  });
});

describe("perfiles de caché", () => {
  it("la carta tiene TTL de seguridad de 1 h y la invalidación es por etiqueta", () => {
    expect(MENU_CACHE_LIFE.revalidate).toBe(3600);
  });

  it("los catálogos duran más que la carta", () => {
    expect(CATALOG_CACHE_LIFE.revalidate).toBeGreaterThan(MENU_CACHE_LIFE.revalidate);
  });
});
