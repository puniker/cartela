import { SLUG_MAX_LENGTH } from "@cartela/shared/slug";
import { describe, expect, it } from "vitest";

import { getSlugProblem, slugify } from "./slug";

describe("slugify", () => {
  it.each([
    ["Bar Pepe", "bar-pepe"],
    ["Café Ñandú", "cafe-nandu"],
    ["  La Taberna   del Puerto  ", "la-taberna-del-puerto"],
    ["Sidrería Txoko-Zaharra", "sidreria-txoko-zaharra"],
    ["Cal Pere · Cel·la", "cal-pere-cella"],
    ["Àvia & Néts", "avia-y-nets"],
    ["L'Estació", "lestacio"],
    ["Pulpería O Galego", "pulperia-o-galego"],
    ["Größe Straße", "grosse-strasse"],
    ["Bar #1!!", "bar-1"],
    ["---", ""],
  ])("%s → %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("recorta a 60 caracteres sin guion final", () => {
    const slug = slugify(`${"a".repeat(59)} bcd`);
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith("-")).toBe(false);
  });

  it("el resultado siempre cumple el patrón del contrato (si tiene longitud suficiente)", () => {
    for (const name of ["Mesón Ñ", "Çà va?", "Restaurante «El Último»", "Ostra ⭐ Bar"]) {
      const slug = slugify(name);
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });
});

describe("getSlugProblem", () => {
  it("detecta formato, longitud y reservados", () => {
    expect(getSlugProblem("ab")).toBe("too_short");
    expect(getSlugProblem("a".repeat(61))).toBe("too_long");
    expect(getSlugProblem("bar--pepe")).toBe("invalid");
    expect(getSlugProblem("-bar")).toBe("invalid");
    expect(getSlugProblem("Bar")).toBe("invalid");
    expect(getSlugProblem("panel")).toBe("reserved");
    expect(getSlugProblem("invitacion")).toBe("reserved");
    expect(getSlugProblem("bar-pepe-2")).toBeNull();
  });
});

describe("slugify: casos adicionales del contrato", () => {
  it.each([
    ["Mesón Peñíscola", "meson-peniscola"],
    ["Caçador", "cacador"],
    ["Col·legi", "collegi"],
    ["Bar & Grill", "bar-y-grill"],
    ["Bar D'Ana", "bar-dana"],
    ["L’Estació", "lestacio"],
    ["  --Hola!!  Mundo-- ", "hola-mundo"],
    ["🍕🍔", ""],
    ["!!!", ""],
    ["", ""],
  ])("%j → %j", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("recorta a 60 y no deja guion final cuando el corte cae justo en un guion", () => {
    // La posición 60 (índice 59) es el guion: el corte deja 59 letras sin guion sobrante.
    const input = `${"a".repeat(59)} bcd`;
    expect(slugify(input)).toBe("a".repeat(59));
  });

  it("un slug de exactamente 60 caracteres se conserva entero", () => {
    expect(slugify("a".repeat(60))).toBe("a".repeat(60));
    expect(slugify("a".repeat(60))).toHaveLength(SLUG_MAX_LENGTH);
  });
});

describe("getSlugProblem: casos del contrato", () => {
  it("too_short con 2 caracteres", () => {
    expect(getSlugProblem("ab")).toBe("too_short");
  });

  it("too_long con 61 caracteres", () => {
    expect(getSlugProblem("a".repeat(61))).toBe("too_long");
  });

  it.each(["Hola", "a--b", "-abc", "abc-", "a_b"])("invalid: %j", (slug) => {
    expect(getSlugProblem(slug)).toBe("invalid");
  });

  it.each([
    "admin", "api", "app", "auth", "c", "panel", "login", "registro", "onboarding",
    "invitacion", "ayuda", "soporte", "static", "assets", "www",
  ])("reserved: %s", (slug) => {
    expect(getSlugProblem(slug)).toBe("reserved");
  });

  it.each(["bar-pepe", "abc", "a".repeat(60)])("válido: %s", (slug) => {
    expect(getSlugProblem(slug)).toBeNull();
  });

  it("válido: exactamente 3 caracteres", () => {
    expect(getSlugProblem("abc")).toBeNull();
  });
});
