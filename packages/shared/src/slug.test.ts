import { describe, expect, it } from "vitest";

import { slugSchema } from "./schemas";
import { RESERVED_SLUGS, normalizeSlug, slugError } from "./slug";

describe("slugError", () => {
  it.each(["bar-pepe", "abc", "la-taberna-de-2", "a".repeat(60), "123"])("acepta %s", (slug) => {
    expect(slugError(slug)).toBeNull();
  });

  it.each([
    ["ab", "corto"],
    ["a".repeat(61), "largo"],
    ["Bar-Pepe", "mayúsculas"],
    ["-bar", "guion inicial"],
    ["bar-", "guion final"],
    ["bar--pepe", "guiones dobles"],
    ["bar pepe", "espacio"],
    ["cañas", "ñ"],
    ["", "vacío"],
  ])("rechaza %s (%s) con slug_invalid", (slug) => {
    expect(slugError(slug)).toBe("slug_invalid");
  });

  it("los reservados con formato válido son slug_reserved", () => {
    for (const slug of RESERVED_SLUGS.filter((s) => s.length >= 3)) {
      expect(slugError(slug)).toBe("slug_reserved");
    }
  });

  it("como en la BD, el formato se comprueba antes que los reservados ('c' es slug_invalid)", () => {
    expect(slugError("c")).toBe("slug_invalid");
  });
});

describe("slugSchema", () => {
  it("normaliza (recorta y pasa a minúsculas) antes de validar", () => {
    expect(slugSchema.parse("  Bar-Pepe ")).toBe("bar-pepe");
    expect(normalizeSlug(" ABC ")).toBe("abc");
  });

  it("el mensaje del issue es el código de error", () => {
    expect(slugSchema.safeParse("PANEL").error?.issues[0]?.message).toBe("slug_reserved");
    expect(slugSchema.safeParse("a b").error?.issues[0]?.message).toBe("slug_invalid");
    expect(slugSchema.safeParse(42).error?.issues[0]?.message).toBe("slug_invalid");
  });
});

describe("RESERVED_SLUGS", () => {
  it("es exactamente la lista de private.is_reserved_slug", () => {
    expect([...RESERVED_SLUGS]).toEqual([
      "admin", "api", "app", "auth", "c", "panel", "login", "registro", "onboarding",
      "invitacion", "ayuda", "soporte", "static", "assets", "www",
    ]);
  });
});
