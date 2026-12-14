import { MIN_PASSWORD_LENGTH } from "@cartela/shared/auth";
import { describe, expect, it } from "vitest";

import { passwordStrength } from "./password-strength";

describe("passwordStrength", () => {
  it("vacía: sin tramos y con el mínimo como ayuda", () => {
    expect(passwordStrength("")).toEqual({ level: 0, ok: false, label: `Mínimo ${MIN_PASSWORD_LENGTH} caracteres.` });
  });

  it("por debajo del mínimo: un tramo y cuántos caracteres lleva", () => {
    expect(passwordStrength("1234")).toEqual({
      level: 1,
      ok: false,
      label: `Necesita al menos ${MIN_PASSWORD_LENGTH} caracteres. Llevas 4.`,
    });
  });

  it.each([
    ["a".repeat(MIN_PASSWORD_LENGTH), 2, `Aceptable: ${MIN_PASSWORD_LENGTH} caracteres.`],
    ["a".repeat(12), 3, "Bien: 12 caracteres."],
    ["a".repeat(16), 4, "Muy bien: 16 caracteres."],
  ] as const)("%s → %i tramos", (password, level, label) => {
    expect(passwordStrength(password)).toEqual({ level, ok: true, label });
  });

  it("cuenta caracteres, no unidades UTF-16 (emojis y eñes)", () => {
    expect(passwordStrength("ñ😀ñ😀ñ😀ñ").label).toBe(`Necesita al menos ${MIN_PASSWORD_LENGTH} caracteres. Llevas 7.`);
  });
});
