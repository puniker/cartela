import { describe, expect, it } from "vitest";

import { DEFAULT_MENU_TEMPLATE, FREE_MENU_TEMPLATES, resolveMenuFont, resolveMenuTemplate, toMenuFont } from "./template";

describe("resolveMenuTemplate", () => {
  it.each(FREE_MENU_TEMPLATES)("la gratuita %s se respeta", (id) => {
    expect(resolveMenuTemplate(id)).toBe(id);
  });

  it.each(["pizarra", "terraza", "desconocida", "", "CLASICA", null, undefined])("%j → clasica", (id) => {
    expect(resolveMenuTemplate(id)).toBe("clasica");
  });

  it("la plantilla por defecto es clasica", () => {
    expect(DEFAULT_MENU_TEMPLATE).toBe("clasica");
  });
});

describe("resolveMenuFont", () => {
  it("sin tipografía elegida usa la de la plantilla (Clásica: serif; Moderna y Minimal: sans)", () => {
    expect(resolveMenuFont("clasica", null)).toBe("serif");
    expect(resolveMenuFont("moderna", null)).toBe("sans");
    expect(resolveMenuFont("minimal", undefined)).toBe("sans");
  });

  it("la elegida gana a la de la plantilla", () => {
    expect(resolveMenuFont("clasica", "rounded")).toBe("rounded");
    expect(resolveMenuFont("clasica", "sans")).toBe("sans");
    expect(resolveMenuFont("moderna", "serif")).toBe("serif");
  });

  it("valor no válido → la de la plantilla", () => {
    expect(resolveMenuFont("minimal", "comic")).toBe("sans");
    expect(toMenuFont("SERIF")).toBeNull();
    expect(toMenuFont(1)).toBeNull();
    expect(toMenuFont("rounded")).toBe("rounded");
  });
});
