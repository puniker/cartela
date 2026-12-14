import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { issuesToApiError } from "../errors";
import { DEFAULT_QR_DESIGN } from "../qr";
import {
  businessIdParamsSchema,
  createBusinessRequestSchema,
  createCategoryRequestSchema,
  createDishRequestSchema,
  dishParamsSchema,
  menuRevalidationRequestSchema,
  priceSchema,
  qrDesignSchema,
  reorderRequestSchema,
  setDailyResetRequestSchema,
  setImagePathRequestSchema,
  slugAvailabilityQuerySchema,
  updateBusinessRequestSchema,
  updateDishRequestSchema,
  uploadTicketRequestSchema,
} from "./index";

const ID = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
const ID2 = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

/** Código y errores por campo que respondería la API para un input no válido. */
function apiError(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) throw new Error(`Se esperaba un error y ha validado: ${JSON.stringify(input)}`);
  return issuesToApiError(result.error.issues);
}

describe("createBusinessRequestSchema", () => {
  it("normaliza nombre, slug y ubicación", () => {
    expect(createBusinessRequestSchema.parse({ name: "  Bar Pepe ", slug: " Bar-Pepe", location: "  " })).toEqual({
      name: "Bar Pepe",
      slug: "bar-pepe",
      location: null,
    });
    expect(createBusinessRequestSchema.parse({ name: "Bar", slug: "bar-pepe" })).toEqual({
      name: "Bar",
      slug: "bar-pepe",
    });
  });

  it("errores con su código", () => {
    expect(apiError(createBusinessRequestSchema, { name: "   ", slug: "bar-pepe" }).code).toBe("invalid_name");
    expect(apiError(createBusinessRequestSchema, { name: "x".repeat(81), slug: "bar-pepe" }).code).toBe(
      "invalid_name",
    );
    expect(apiError(createBusinessRequestSchema, { slug: "bar-pepe" }).code).toBe("invalid_name");
    expect(apiError(createBusinessRequestSchema, { name: "Bar", slug: "panel" }).code).toBe("slug_reserved");
    expect(apiError(createBusinessRequestSchema, { name: "Bar", slug: "a" }).code).toBe("slug_invalid");
    expect(
      apiError(createBusinessRequestSchema, { name: "Bar", slug: "bar-pepe", location: "x".repeat(201) }).code,
    ).toBe("invalid_location");
  });

  it("varios errores: código del primero y todos en field_errors", () => {
    expect(apiError(createBusinessRequestSchema, { name: "", slug: "c" })).toEqual({
      code: "invalid_name",
      field_errors: { name: "invalid_name", slug: "slug_invalid" },
    });
  });

  it("un body que no es objeto es validation_failed", () => {
    expect(apiError(createBusinessRequestSchema, "hola").code).toBe("validation_failed");
  });
});

describe("updateBusinessRequestSchema", () => {
  it("parche parcial; ignora claves desconocidas y normaliza color e idiomas", () => {
    expect(
      updateBusinessRequestSchema.parse({
        primary_color: "#1f4e79",
        enabled_languages: ["en", "es", "en"],
        plan: "pro",
        logo_path: "logos/x/y.png",
      }),
    ).toEqual({ primary_color: "#1F4E79", enabled_languages: ["es", "en"] });
    expect(updateBusinessRequestSchema.parse({})).toEqual({});
  });

  it("errores con su código", () => {
    expect(apiError(updateBusinessRequestSchema, { primary_color: "rojo" }).code).toBe("invalid_color");
    expect(apiError(updateBusinessRequestSchema, { primary_color: "#12345" }).code).toBe("invalid_color");
    expect(apiError(updateBusinessRequestSchema, { enabled_languages: ["en"] }).code).toBe("invalid_languages");
    expect(apiError(updateBusinessRequestSchema, { default_language: "pt" }).code).toBe("invalid_languages");
    expect(apiError(updateBusinessRequestSchema, { template_id: "" }).code).toBe("template_not_found");
    expect(apiError(updateBusinessRequestSchema, { is_published: "sí" }).code).toBe("validation_failed");
    expect(apiError(updateBusinessRequestSchema, { name: null }).code).toBe("invalid_name");
  });

  it("location null o vacía quita la ubicación", () => {
    expect(updateBusinessRequestSchema.parse({ location: null })).toEqual({ location: null });
    expect(updateBusinessRequestSchema.parse({ location: " " })).toEqual({ location: null });
  });

  it("diseño de la carta: acento, fondo y tipografía; null = automático", () => {
    expect(
      updateBusinessRequestSchema.parse({ accent_color: "#a1b2c3", background_color: " #fafafa ", font_family: "rounded" }),
    ).toEqual({ accent_color: "#A1B2C3", background_color: "#FAFAFA", font_family: "rounded" });
    expect(
      updateBusinessRequestSchema.parse({ accent_color: null, background_color: null, font_family: null }),
    ).toEqual({ accent_color: null, background_color: null, font_family: null });
  });

  it("diseño de la carta: errores por campo", () => {
    expect(apiError(updateBusinessRequestSchema, { accent_color: "rojo" })).toEqual({
      code: "invalid_color",
      field_errors: { accent_color: "invalid_color" },
    });
    expect(apiError(updateBusinessRequestSchema, { background_color: 123 })).toEqual({
      code: "invalid_color",
      field_errors: { background_color: "invalid_color" },
    });
    expect(apiError(updateBusinessRequestSchema, { font_family: "comic" })).toEqual({
      code: "invalid_font",
      field_errors: { font_family: "invalid_font" },
    });
    expect(apiError(updateBusinessRequestSchema, { font_family: 1 }).code).toBe("invalid_font");
    expect(apiError(updateBusinessRequestSchema, { font_family: "" }).code).toBe("invalid_font");
  });
});

describe("params e ids", () => {
  it("UUID en minúsculas", () => {
    expect(businessIdParamsSchema.parse({ businessId: ID.toUpperCase() })).toEqual({ businessId: ID });
  });

  it("un id mal formado no revela nada: not_member / dish_not_found", () => {
    expect(apiError(businessIdParamsSchema, { businessId: "1" }).code).toBe("not_member");
    expect(apiError(dishParamsSchema, { businessId: ID, dishId: "x" }).code).toBe("dish_not_found");
  });
});

describe("priceSchema", () => {
  it.each([0, 12, 12.5, 12.55, 99_999_999.99, null])("acepta %s", (price) => {
    expect(priceSchema.parse(price)).toBe(price);
  });

  it("redondea el ruido de coma flotante", () => {
    expect(priceSchema.parse(0.1 + 0.2)).toBe(0.3);
    expect(priceSchema.parse(1.15)).toBe(1.15);
  });

  it.each([-0.01, 12.555, 100_000_000, Number.NaN, Number.POSITIVE_INFINITY, "12", undefined])(
    "rechaza %s con invalid_price",
    (price) => {
      expect(apiError(priceSchema, price).code).toBe("invalid_price");
    },
  );
});

describe("categorías y platos", () => {
  it("crear categoría", () => {
    expect(createCategoryRequestSchema.parse({ translations: { es: { name: "Entrantes" } } })).toEqual({
      translations: { es: { name: "Entrantes" } },
    });
    expect(apiError(createCategoryRequestSchema, { translations: { en: { name: "Starters" } } })).toEqual({
      code: "translations_invalid",
      field_errors: { translations: "translations_invalid" },
    });
  });

  it("crear plato: alérgenos sin duplicados y en orden oficial", () => {
    const parsed = createDishRequestSchema.parse({
      category_id: ID,
      translations: { es: { name: "Croquetas", description: null } },
      price: 8.5,
      allergen_codes: ["milk", "gluten", "milk"],
    });
    expect(parsed.allergen_codes).toEqual(["gluten", "milk"]);
    expect(parsed.price).toBe(8.5);
  });

  it("crear plato: errores con su código", () => {
    const base = { category_id: ID, translations: { es: { name: "Croquetas" } }, price: null, allergen_codes: [] };
    expect(createDishRequestSchema.safeParse(base).success).toBe(true);
    expect(apiError(createDishRequestSchema, { ...base, category_id: "x" }).code).toBe("category_not_found");
    expect(apiError(createDishRequestSchema, { ...base, price: -1 }).code).toBe("invalid_price");
    expect(apiError(createDishRequestSchema, { ...base, allergen_codes: ["nuts"] })).toEqual({
      code: "invalid_allergen",
      field_errors: { "allergen_codes.0": "invalid_allergen" },
    });
    expect(apiError(createDishRequestSchema, { ...base, translations: { es: { name: "x", foo: "y" } } }).code).toBe(
      "translations_invalid",
    );
    expect(apiError(createDishRequestSchema, { ...base, price: undefined }).code).toBe("invalid_price");
  });

  it("editar plato: parcial", () => {
    expect(updateDishRequestSchema.parse({ is_available: false })).toEqual({ is_available: false });
    expect(updateDishRequestSchema.parse({ price: null })).toEqual({ price: null });
  });

  it("reordenar: UUID sin repetidos", () => {
    expect(reorderRequestSchema.parse({ ids: [ID, ID2] })).toEqual({ ids: [ID, ID2] });
    expect(reorderRequestSchema.parse({ ids: [] })).toEqual({ ids: [] });
    expect(apiError(reorderRequestSchema, { ids: [ID, ID] }).code).toBe("invalid_ids");
    expect(apiError(reorderRequestSchema, { ids: [ID, ID.toUpperCase()] }).code).toBe("invalid_ids");
    expect(apiError(reorderRequestSchema, { ids: ["x"] }).code).toBe("invalid_ids");
    expect(apiError(reorderRequestSchema, { ids: ID }).code).toBe("invalid_ids");
  });

  it("ruta de imagen", () => {
    expect(setImagePathRequestSchema.parse({ path: null })).toEqual({ path: null });
    expect(apiError(setImagePathRequestSchema, { path: "" }).code).toBe("invalid_path");
    expect(apiError(setImagePathRequestSchema, {}).code).toBe("invalid_path");
  });
});

describe("uploadTicketRequestSchema", () => {
  it("logo y foto de plato", () => {
    expect(uploadTicketRequestSchema.parse({ kind: "logo", content_type: "image/png", size: 1000 })).toEqual({
      kind: "logo",
      content_type: "image/png",
      size: 1000,
    });
    expect(
      uploadTicketRequestSchema.parse({ kind: "dish_image", dish_id: ID, content_type: "image/webp", size: 5_242_880 }),
    ).toEqual({ kind: "dish_image", dish_id: ID, content_type: "image/webp", size: 5_242_880 });
  });

  it("errores con su código", () => {
    expect(apiError(uploadTicketRequestSchema, { kind: "logo", content_type: "image/svg+xml", size: 10 }).code).toBe(
      "invalid_image_type",
    );
    expect(apiError(uploadTicketRequestSchema, { kind: "logo", content_type: "image/png", size: 2_097_153 }).code).toBe(
      "image_too_large",
    );
    expect(
      apiError(uploadTicketRequestSchema, { kind: "dish_image", content_type: "image/png", size: 10 }).code,
    ).toBe("dish_not_found");
    expect(apiError(uploadTicketRequestSchema, { kind: "logo", content_type: "image/png", size: 0 }).code).toBe(
      "validation_failed",
    );
    expect(apiError(uploadTicketRequestSchema, { kind: "pdf", content_type: "image/png", size: 10 }).code).toBe(
      "validation_failed",
    );
  });
});

describe("setDailyResetRequestSchema", () => {
  it("booleano obligatorio", () => {
    expect(setDailyResetRequestSchema.parse({ daily_reset_enabled: true })).toEqual({ daily_reset_enabled: true });
    for (const input of [{}, { daily_reset_enabled: "true" }, { daily_reset_enabled: 1 }]) {
      expect(apiError(setDailyResetRequestSchema, input).code).toBe("validation_failed");
    }
  });
});

describe("menuRevalidationRequestSchema (webhook de la web)", () => {
  it("de 1 a 100 UUID en minúsculas", () => {
    expect(menuRevalidationRequestSchema.parse({ business_ids: [ID.toUpperCase(), ID2] })).toEqual({
      business_ids: [ID, ID2],
    });
    for (const business_ids of [[], ["no-uuid"], Array.from({ length: 101 }, () => ID)]) {
      expect(apiError(menuRevalidationRequestSchema, { business_ids }).code).toBe("validation_failed");
    }
  });
});

describe("slugAvailabilityQuerySchema", () => {
  it("el slug no se valida aquí (va en reason); business_id opcional", () => {
    expect(slugAvailabilityQuerySchema.parse({ slug: "PANEL" })).toEqual({ slug: "PANEL" });
    expect(slugAvailabilityQuerySchema.parse({ slug: "x", business_id: ID })).toEqual({ slug: "x", business_id: ID });
    expect(apiError(slugAvailabilityQuerySchema, { slug: "x", business_id: "1" }).code).toBe("validation_failed");
  });
});

describe("qrDesignSchema", () => {
  const design = { ...DEFAULT_QR_DESIGN, foreground: "#1f4e79", title_text: "  Escanea  ", title_position: "top" };

  it("normaliza colores y título", () => {
    expect(qrDesignSchema.parse(design)).toEqual({ ...design, foreground: "#1F4E79", title_text: "Escanea" });
    expect(qrDesignSchema.parse(DEFAULT_QR_DESIGN)).toEqual(DEFAULT_QR_DESIGN);
  });

  it("errores con su código y campo", () => {
    expect(apiError(qrDesignSchema, { ...design, background: "blanco" }).field_errors).toEqual({
      background: "invalid_color",
    });
    expect(apiError(qrDesignSchema, { ...design, title_text: "x".repeat(41) }).code).toBe("invalid_qr_title");
    expect(apiError(qrDesignSchema, { ...design, title_text: "   " }).field_errors).toEqual({
      title_text: "invalid_qr_title",
    });
    expect(apiError(qrDesignSchema, { ...design, icon_size: 0.31 }).code).toBe("invalid_qr_design");
    expect(apiError(qrDesignSchema, { ...design, version: 2 }).code).toBe("invalid_qr_design");
    expect(apiError(qrDesignSchema, { ...design, extra: true }).code).toBe("invalid_qr_design");
    expect(apiError(qrDesignSchema, { ...design, foreground: "#EEEEEE" }).field_errors).toEqual({
      foreground: "qr_low_contrast",
    });
    expect(apiError(qrDesignSchema, "hola").code).toBe("validation_failed");
  });
});
