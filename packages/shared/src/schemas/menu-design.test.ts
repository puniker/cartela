import { describe, expect, it } from "vitest";
import { z } from "zod";

import { MENU_FONTS } from "../business";
import { ERROR_CODES, ERROR_HTTP_STATUS, issuesToApiError } from "../errors";
import { menuFontSchema, optionalColorSchema, updateBusinessRequestSchema } from "./index";

/** Código y errores por campo que respondería la API para un input no válido. */
function apiError(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) throw new Error(`Se esperaba un error y ha validado: ${JSON.stringify(input)}`);
  return issuesToApiError(result.error.issues);
}

describe("optionalColorSchema (diseño de la carta)", () => {
  it("acepta #RRGGBB, recorta espacios y sale en mayúsculas", () => {
    expect(optionalColorSchema.parse("#a1b2c3")).toBe("#A1B2C3");
    expect(optionalColorSchema.parse("  #a1b2c3 ")).toBe("#A1B2C3");
    expect(optionalColorSchema.parse("#ABCDEF")).toBe("#ABCDEF");
    expect(optionalColorSchema.parse(null)).toBeNull();
  });

  it.each([
    ["cadena vacía", ""],
    ["forma corta #RGB", "#FFF"],
    ["dígitos hexadecimales no válidos", "#GGGGGG"],
    ["nombre CSS", "red"],
    ["siete dígitos", "#1234567"],
    ["sin almohadilla", "A1B2C3"],
    ["número", 123],
    ["undefined", undefined],
    ["booleano", true],
  ])("rechaza %s con invalid_color", (_, input) => {
    const result = optionalColorSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.message).toBe("invalid_color");
    expect(apiError(z.object({ c: optionalColorSchema }), { c: input })).toEqual({
      code: "invalid_color",
      field_errors: { c: "invalid_color" },
    });
  });
});

describe("menuFontSchema (tipografía de la carta)", () => {
  it.each(["serif", "sans", "rounded"])("acepta %s tal cual", (font) => {
    expect(menuFontSchema.parse(font)).toBe(font);
  });

  it("acepta null (= la de la plantilla)", () => {
    expect(menuFontSchema.parse(null)).toBeNull();
  });

  it.each([
    ["mayúscula inicial", "Serif"],
    ["mayúsculas", "SERIF"],
    ["cadena vacía", ""],
    ["fuente no permitida", "comic"],
    ["fuente no permitida con mayúscula", "Comic"],
    ["número", 1],
    ["undefined", undefined],
  ])("rechaza %s con invalid_font", (_, input) => {
    expect(apiError(z.object({ f: menuFontSchema }), { f: input })).toEqual({
      code: "invalid_font",
      field_errors: { f: "invalid_font" },
    });
  });

  it("no recorta espacios: \" serif\" es inválido", () => {
    // Comportamiento actual: el enum no hace trim. Si se acepta en el futuro, revisar el contrato.
    expect(menuFontSchema.safeParse(" serif").success).toBe(false);
  });

  it("las opciones del enum coinciden con MENU_FONTS", () => {
    const inner = menuFontSchema.unwrap();
    expect([...inner.options]).toEqual([...MENU_FONTS]);
  });
});

describe("MENU_FONTS y códigos de error de diseño", () => {
  it("MENU_FONTS es serif, sans y rounded", () => {
    expect(MENU_FONTS).toEqual(["serif", "sans", "rounded"]);
  });

  it("ERROR_CODES incluye invalid_font e invalid_color", () => {
    expect(ERROR_CODES).toContain("invalid_font");
    expect(ERROR_CODES).toContain("invalid_color");
  });

  it("ambos códigos son HTTP 400", () => {
    expect(ERROR_HTTP_STATUS.invalid_font).toBe(400);
    expect(ERROR_HTTP_STATUS.invalid_color).toBe(400);
  });
});

describe("updateBusinessRequestSchema (diseño de la carta)", () => {
  it("los tres campos de diseño son opcionales: {} no añade claves", () => {
    const parsed = updateBusinessRequestSchema.parse({});
    expect(parsed).toEqual({});
    expect(Object.keys(parsed)).toEqual([]);
  });

  it("convive con los campos existentes", () => {
    expect(
      updateBusinessRequestSchema.parse({
        name: " Bar ",
        primary_color: "#112233",
        template_id: "moderna",
        accent_color: "#aabbcc",
        background_color: null,
        font_family: "sans",
        is_published: true,
      }),
    ).toEqual({
      name: "Bar",
      primary_color: "#112233",
      template_id: "moderna",
      accent_color: "#AABBCC",
      background_color: null,
      font_family: "sans",
      is_published: true,
    });
  });

  it("ignora claves desconocidas (font_size, accent)", () => {
    expect(updateBusinessRequestSchema.parse({ font_family: "serif", font_size: 12, accent: "#000000" })).toEqual({
      font_family: "serif",
    });
  });

  it("varios errores de diseño: código del primero y todos en field_errors", () => {
    expect(apiError(updateBusinessRequestSchema, { accent_color: "#FFF", font_family: "Comic" })).toEqual({
      code: "invalid_color",
      field_errors: { accent_color: "invalid_color", font_family: "invalid_font" },
    });
  });

  it("un campo válido no salva al resto: error por background_color", () => {
    expect(apiError(updateBusinessRequestSchema, { name: "Bar", background_color: "" })).toEqual({
      code: "invalid_color",
      field_errors: { background_color: "invalid_color" },
    });
  });
});
