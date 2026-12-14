import { describe, expect, it } from "vitest";

import { DEFAULT_PRIMARY } from "@/lib/menu-colors";

import { ERROR_MESSAGES } from "@/lib/errors";
import { DEFAULT_MENU_TEMPLATE, MENU_TEMPLATE_IDS } from "@/lib/public-menu/template";

import {
  BACKGROUND_SWATCHES,
  normalizeLanguages,
  SETTINGS_MESSAGES,
  settingsFieldErrors,
  validateSettingsPatch,
  type SettingsContext,
} from "./validation";

const context: SettingsContext = {
  current: { enabled_languages: ["es", "en", "fr"], default_language: "es" },
  templates: [
    { id: "mantel", is_premium: false },
    { id: "noche", is_premium: false },
    { id: "manana", is_premium: false },
    { id: "pizarra", is_premium: true },
    { id: "terraza", is_premium: true },
  ],
};

function errorsOf(patch: unknown, ctx = context) {
  const result = validateSettingsPatch(patch, ctx);
  if (result.ok) throw new Error("se esperaba error");
  return result.fieldErrors;
}

function updateOf(patch: unknown, ctx = context) {
  const result = validateSettingsPatch(patch, ctx);
  if (!result.ok) throw new Error(`se esperaba ok: ${JSON.stringify(result.fieldErrors)}`);
  return result.update;
}

describe("validateSettingsPatch: columnas permitidas", () => {
  it("ignora claves que no son columnas editables (plan, id, logo_path, created_by...)", () => {
    expect(
      updateOf({ name: "Bar Pepe", plan: "pro", id: "x", logo_path: "otro/negocio.png", created_by: "y" }),
    ).toEqual({ name: "Bar Pepe" });
  });

  it("parche vacío o no objeto → actualización vacía", () => {
    expect(updateOf({})).toEqual({});
    expect(updateOf(null)).toEqual({});
    expect(updateOf("hola")).toEqual({});
  });
});

describe("nombre y ubicación", () => {
  it("recorta espacios", () => {
    expect(updateOf({ name: "  Bar Pepe  " })).toEqual({ name: "Bar Pepe" });
  });

  it("nombre vacío o demasiado largo", () => {
    expect(errorsOf({ name: "   " }).name).toBe(SETTINGS_MESSAGES.nameRequired);
    expect(errorsOf({ name: "a".repeat(81) }).name).toBe(SETTINGS_MESSAGES.nameTooLong);
    expect(errorsOf({ name: 42 }).name).toBe(SETTINGS_MESSAGES.nameRequired);
    expect(updateOf({ name: "a".repeat(80) }).name).toHaveLength(80);
  });

  it("ubicación vacía se guarda como null", () => {
    expect(updateOf({ location: "   " })).toEqual({ location: null });
    expect(updateOf({ location: null })).toEqual({ location: null });
    expect(updateOf({ location: " Calle Mayor 3 " })).toEqual({ location: "Calle Mayor 3" });
  });

  it("ubicación de más de 200 caracteres", () => {
    expect(errorsOf({ location: "x".repeat(201) }).location).toBe(SETTINGS_MESSAGES.locationTooLong);
  });
});

describe("slug", () => {
  it("normaliza a minúsculas", () => {
    expect(updateOf({ slug: " Bar-Pepe " })).toEqual({ slug: "bar-pepe" });
  });

  it.each([["ab"], ["panel"], ["-bar"], ["bar--pepe"], ["bar_pepe"], ["a".repeat(61)], [""]])("rechaza %s", (slug) => {
    expect(errorsOf({ slug }).slug).toBeTruthy();
  });
});

describe("plantilla", () => {
  it("acepta las gratuitas", () => {
    expect(updateOf({ template_id: "noche" })).toEqual({ template_id: "noche" });
  });

  it("rechaza las premium", () => {
    expect(errorsOf({ template_id: "pizarra" }).template_id).toBe(SETTINGS_MESSAGES.templatePremium);
  });

  it("rechaza las desconocidas", () => {
    expect(errorsOf({ template_id: "inventada" }).template_id).toBe(SETTINGS_MESSAGES.templateUnknown);
  });

  it("implementada pero sin fila en el catálogo de la API → desconocida", () => {
    const ctx = { ...context, templates: [{ id: "otra", is_premium: false }] };
    expect(errorsOf({ template_id: MENU_TEMPLATE_IDS[0]! }, ctx).template_id).toBe(SETTINGS_MESSAGES.templateUnknown);
  });

  it("gratuita en el catálogo de la API pero sin diseño en la web → desconocida (no se guarda)", () => {
    const ctx = { ...context, templates: [...context.templates!, { id: "fila-sin-diseno", is_premium: false }] };
    expect(errorsOf({ template_id: "fila-sin-diseno" }, ctx).template_id).toBe(SETTINGS_MESSAGES.templateUnknown);
  });

  it("implementada pero premium en el catálogo → premium (manda la BD)", () => {
    const ctx = { ...context, templates: [{ id: DEFAULT_MENU_TEMPLATE, is_premium: true }] };
    expect(errorsOf({ template_id: DEFAULT_MENU_TEMPLATE }, ctx).template_id).toBe(SETTINGS_MESSAGES.templatePremium);
  });

  it.each(MENU_TEMPLATE_IDS.map((id) => [id]))("sin catálogo admite la implementada %s", (id) => {
    expect(updateOf({ template_id: id }, { current: context.current })).toEqual({ template_id: id });
  });

  it("sin catálogo solo admite las gratuitas conocidas", () => {
    const ctx = { current: context.current };
    expect(updateOf({ template_id: "manana" }, ctx)).toEqual({ template_id: "manana" });
    expect(errorsOf({ template_id: "terraza" }, ctx).template_id).toBe(SETTINGS_MESSAGES.templateUnknown);
  });
});

describe("color principal", () => {
  it("acepta #RRGGBB y lo pasa a mayúsculas", () => {
    expect(updateOf({ primary_color: " #ab12cd " })).toEqual({ primary_color: "#AB12CD" });
    expect(updateOf({ primary_color: DEFAULT_PRIMARY })).toEqual({ primary_color: DEFAULT_PRIMARY });
  });

  it.each([["#abc"], ["ab12cd"], ["#GG0000"], ["red"], [""], ["#1234567"]])("rechaza %s", (color) => {
    expect(errorsOf({ primary_color: color }).primary_color).toBe(SETTINGS_MESSAGES.colorInvalid);
  });
});

describe("idiomas", () => {
  it("ordena según el enum y quita duplicados", () => {
    expect(updateOf({ enabled_languages: ["en", "es", "eu", "en"], default_language: "es" })).toEqual({
      enabled_languages: ["es", "eu", "en"],
      default_language: "es",
    });
  });

  it("el castellano es obligatorio", () => {
    expect(errorsOf({ enabled_languages: ["en", "fr"], default_language: "en" }).enabled_languages).toBe(
      SETTINGS_MESSAGES.spanishRequired,
    );
  });

  it("rechaza códigos que no existen", () => {
    expect(errorsOf({ enabled_languages: ["es", "pt"] }).enabled_languages).toBe(SETTINGS_MESSAGES.languagesInvalid);
    expect(errorsOf({ enabled_languages: "es" }).enabled_languages).toBe(SETTINGS_MESSAGES.languagesInvalid);
  });

  it("el idioma por defecto debe estar entre los activos", () => {
    expect(errorsOf({ enabled_languages: ["es", "en"], default_language: "fr" }).default_language).toBe(
      SETTINGS_MESSAGES.defaultNotEnabled,
    );
    expect(errorsOf({ default_language: "de" }).default_language).toBe(SETTINGS_MESSAGES.defaultNotEnabled);
    expect(errorsOf({ default_language: "xx" }).default_language).toBe(SETTINGS_MESSAGES.defaultNotEnabled);
  });

  it("valida contra el estado actual si solo llega una de las dos claves", () => {
    // Quitar el francés cuando el idioma por defecto actual es francés debe fallar.
    const ctx: SettingsContext = { ...context, current: { enabled_languages: ["es", "fr"], default_language: "fr" } };
    expect(errorsOf({ enabled_languages: ["es"] }, ctx).default_language).toBe(SETTINGS_MESSAGES.defaultNotEnabled);
    expect(updateOf({ default_language: "en" })).toEqual({ default_language: "en" });
  });

  it("normalizeLanguages", () => {
    expect(normalizeLanguages(["it", "es"])).toEqual(["es", "it"]);
    expect(normalizeLanguages(["es", 1])).toBeNull();
    expect(normalizeLanguages(undefined)).toBeNull();
  });
});

describe("publicación", () => {
  it("solo booleanos", () => {
    expect(updateOf({ is_published: false })).toEqual({ is_published: false });
    expect(errorsOf({ is_published: "false" }).is_published).toBe(SETTINGS_MESSAGES.publishedInvalid);
  });
});

it("acumula varios errores a la vez", () => {
  const errors = errorsOf({ name: "", primary_color: "x", template_id: "pizarra" });
  expect(Object.keys(errors).sort()).toEqual(["name", "primary_color", "template_id"]);
});

describe("diseño: acento, fondo y tipografía", () => {
  it("colores válidos se normalizan a mayúsculas; null = automático", () => {
    expect(updateOf({ accent_color: " #c2410c ", background_color: "#fbf7ef" })).toEqual({
      accent_color: "#C2410C",
      background_color: "#FBF7EF",
    });
    expect(updateOf({ accent_color: null, background_color: null })).toEqual({
      accent_color: null,
      background_color: null,
    });
  });

  it("colores no válidos (incluida la cadena vacía) → error en su campo", () => {
    expect(errorsOf({ accent_color: "rojo" })).toEqual({ accent_color: SETTINGS_MESSAGES.colorInvalid });
    expect(errorsOf({ background_color: "" })).toEqual({ background_color: SETTINGS_MESSAGES.colorInvalid });
    expect(errorsOf({ background_color: "#FFF" }).background_color).toBe(SETTINGS_MESSAGES.colorInvalid);
    expect(errorsOf({ accent_color: 123 }).accent_color).toBe(SETTINGS_MESSAGES.colorInvalid);
  });

  it("tipografía: las de la lista o null", () => {
    for (const font of ["serif", "sans", "rounded"] as const) {
      expect(updateOf({ font_family: font })).toEqual({ font_family: font });
    }
    expect(updateOf({ font_family: null })).toEqual({ font_family: null });
  });

  it("tipografía fuera de la lista → error", () => {
    for (const font of ["comic", "", "SERIF", 1, "auto"]) {
      expect(errorsOf({ font_family: font })).toEqual({ font_family: SETTINGS_MESSAGES.fontInvalid });
    }
  });

  it("el guardado de Diseño completo pasa junto con plantilla y color principal", () => {
    expect(
      updateOf({
        template_id: "manana",
        primary_color: "#1f4e79",
        accent_color: null,
        background_color: "#2b2f36",
        font_family: "rounded",
      }),
    ).toEqual({
      template_id: "manana",
      primary_color: "#1F4E79",
      accent_color: null,
      background_color: "#2B2F36",
      font_family: "rounded",
    });
  });

  it("muestras de fondo: hex válidos y nombres únicos", () => {
    expect(BACKGROUND_SWATCHES).toHaveLength(8);
    for (const swatch of BACKGROUND_SWATCHES) expect(swatch.hex).toMatch(/^#[0-9A-F]{6}$/);
    expect(new Set(BACKGROUND_SWATCHES.map((s) => s.name)).size).toBe(8);
  });
});

describe("settingsFieldErrors (errores de la API → campos)", () => {
  it("invalid_color con field_errors va al campo que dice la API", () => {
    const message = ERROR_MESSAGES.invalid_color;
    expect(settingsFieldErrors("invalid_color", { accent_color: "invalid_color" }, message)).toEqual({
      accent_color: message,
    });
    expect(settingsFieldErrors("invalid_color", { background_color: "invalid_color" }, message)).toEqual({
      background_color: message,
    });
  });

  it("invalid_color sin field_errors → color principal", () => {
    expect(settingsFieldErrors("invalid_color", {}, "x")).toEqual({ primary_color: "x" });
  });

  it("invalid_font → tipografía", () => {
    expect(settingsFieldErrors("invalid_font", undefined, ERROR_MESSAGES.invalid_font)).toEqual({
      font_family: ERROR_MESSAGES.invalid_font,
    });
  });

  it("premium_template → plantilla; código sin campo → undefined", () => {
    expect(settingsFieldErrors("premium_template", null, "p")).toEqual({ template_id: "p" });
    expect(settingsFieldErrors("internal", {}, "x")).toBeUndefined();
  });
});
