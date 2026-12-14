import { describe, expect, it } from "vitest";

import { AuthorizationPolicy } from "../../src/domain/authorization";
import { assertLanguageSettings, assertTemplateAllowed } from "../../src/domain/business";
import { DomainError } from "../../src/domain/errors";
import { detectImageType } from "../../src/domain/image-signature";
import { dailyResetWindow } from "../../src/domain/daily-reset";
import { availabilityChange, copyDishTranslations, copyName, isSameIdSet, nextPosition } from "../../src/domain/menu";
import { centsToEuros, eurosToCents } from "../../src/domain/price";
import { SlugPolicy, type SlugLookup } from "../../src/domain/slug-policy";
import { buildStorageKey, isDishImageKeyOf, isLogoKeyOf, isPublicFileKey } from "../../src/domain/storage-keys";
import { assertCategoryTranslations, assertDishTranslations } from "../../src/domain/translations";

const BUSINESS = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const DISH = "00000000-0000-4000-8000-000000000003";

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof DomainError ? error.code : "otro";
  }
  return undefined;
}

describe("DomainError", () => {
  it("lleva el estado HTTP del contrato", () => {
    expect(new DomainError("not_member").status).toBe(404);
    expect(new DomainError("slug_taken").status).toBe(409);
    expect(new DomainError("internal").status).toBe(500);
  });
});

describe("AuthorizationPolicy", () => {
  it("admin puede todo; staff no business:update ni team:manage", () => {
    expect(() => AuthorizationPolicy.assert("admin", "business:update")).not.toThrow();
    expect(() => AuthorizationPolicy.assert("staff", "menu:write")).not.toThrow();
    expect(codeOf(() => AuthorizationPolicy.assert("staff", "business:update"))).toBe("not_owner");
    expect(codeOf(() => AuthorizationPolicy.assert("staff", "team:manage"))).toBe("not_owner");
  });

  it("deniega por defecto un rol desconocido", () => {
    expect(codeOf(() => AuthorizationPolicy.assert("owner" as "admin", "menu:read"))).toBe("not_owner");
  });
});

describe("precio", () => {
  it("euros ↔ céntimos sin ruido de coma flotante", () => {
    expect(eurosToCents(0.3)).toBe(30);
    expect(eurosToCents(19.99)).toBe(1999);
    expect(eurosToCents(null)).toBeNull();
    expect(centsToEuros(1999)).toBe(19.99);
    expect(centsToEuros(null)).toBeNull();
  });
});

describe("SlugPolicy", () => {
  const taken = new Set(["ocupado"]);
  const lookup: SlugLookup = {
    isSlugTaken: async (slug, except) => taken.has(slug) && except !== BUSINESS,
  };

  it("formato → reservado → ocupado, en ese orden", async () => {
    expect(await SlugPolicy.evaluate("c", null, lookup)).toBe("slug_invalid");
    expect(await SlugPolicy.evaluate("Bar", null, lookup)).toBe("slug_invalid");
    expect(await SlugPolicy.evaluate("panel", null, lookup)).toBe("slug_reserved");
    expect(await SlugPolicy.evaluate("ocupado", null, lookup)).toBe("slug_taken");
    expect(await SlugPolicy.evaluate("ocupado", BUSINESS, lookup)).toBeNull();
    expect(await SlugPolicy.evaluate("libre", null, lookup)).toBeNull();
  });

  it("assertAvailable lanza el código correspondiente", async () => {
    await expect(SlugPolicy.assertAvailable("ocupado", null, lookup)).rejects.toMatchObject({ code: "slug_taken" });
  });
});

describe("reglas del negocio", () => {
  const free = { id: "mantel", name: "Mantel", description: "Restaurante", is_premium: false, position: 1 };
  const premium = { ...free, id: "pizarra", is_premium: true };

  it("plantilla premium solo con plan pro", () => {
    expect(assertTemplateAllowed("free", free)).toBe(free);
    expect(codeOf(() => assertTemplateAllowed("free", premium))).toBe("premium_template");
    expect(assertTemplateAllowed("pro", premium)).toBe(premium);
    expect(codeOf(() => assertTemplateAllowed("pro", null))).toBe("template_not_found");
  });

  it("idiomas: es obligatorio y el predeterminado debe estar activo", () => {
    expect(() => assertLanguageSettings(["es", "en"], "en")).not.toThrow();
    expect(codeOf(() => assertLanguageSettings(["en"], "en"))).toBe("invalid_languages");
    expect(codeOf(() => assertLanguageSettings(["es", "en"], "fr"))).toBe("invalid_languages");
  });
});

describe("carta", () => {
  it("nextPosition: al final", () => {
    expect(nextPosition(null)).toBe(0);
    expect(nextPosition(4)).toBe(5);
  });

  it("isSameIdSet: exactamente el mismo conjunto", () => {
    expect(isSameIdSet(["b", "a"], ["a", "b"])).toBe(true);
    expect(isSameIdSet(["a"], ["a", "b"])).toBe(false);
    expect(isSameIdSet(["a", "a"], ["a", "b"])).toBe(false);
    expect(isSameIdSet(["a", "c"], ["a", "b"])).toBe(false);
    expect(isSameIdSet([], [])).toBe(true);
  });

  it("traducciones: defensa en profundidad", () => {
    expect(assertCategoryTranslations({ es: { name: "Entrantes" } })).toEqual({ es: { name: "Entrantes" } });
    expect(codeOf(() => assertCategoryTranslations({ es: { name: "x", description: "y" } }))).toBe("translations_invalid");
    expect(assertDishTranslations({ es: { name: "x", description: null } })).toEqual({ es: { name: "x", description: null } });
    expect(codeOf(() => assertDishTranslations({ en: { name: "x" } }))).toBe("translations_invalid");
  });
});

describe("agotados y copias de platos", () => {
  const NOW = "2026-12-11T13:10:00.000Z";
  const EARLIER = "2026-12-11T09:00:00.000Z";

  it("availabilityChange: hora al agotarse, se conserva si ya lo estaba, null al volver", () => {
    expect(availabilityChange(null, true, NOW)).toEqual({ isAvailable: true, soldOutAt: null });
    expect(availabilityChange(null, false, NOW)).toEqual({ isAvailable: false, soldOutAt: NOW });
    expect(availabilityChange({ isAvailable: true, soldOutAt: null }, false, NOW)).toEqual({
      isAvailable: false,
      soldOutAt: NOW,
    });
    expect(availabilityChange({ isAvailable: false, soldOutAt: EARLIER }, false, NOW)).toEqual({
      isAvailable: false,
      soldOutAt: EARLIER,
    });
    expect(availabilityChange({ isAvailable: false, soldOutAt: null }, false, NOW).soldOutAt).toBe(NOW);
    expect(availabilityChange({ isAvailable: false, soldOutAt: EARLIER }, true, NOW)).toEqual({
      isAvailable: true,
      soldOutAt: null,
    });
  });

  it("copyName: sufijo « (copia)» sin pasar de 150 caracteres (code points)", () => {
    expect(copyName("Croquetas")).toBe("Croquetas (copia)");
    const long = "ñ".repeat(150);
    const copied = copyName(long);
    expect([...copied]).toHaveLength(150);
    expect(copied.endsWith(" (copia)")).toBe(true);
    // Sin espacios colgando antes del sufijo.
    expect(copyName(`${"a".repeat(141)} b`)).toBe(`${"a".repeat(141)} (copia)`);
    expect(copyName("🍤".repeat(150))).toBe(`${"🍤".repeat(142)} (copia)`);
  });

  it("copyDishTranslations: solo cambia el nombre en castellano", () => {
    const translations = { es: { name: "Pulpo", description: "A feira" }, en: { name: "Octopus", description: null } };
    expect(copyDishTranslations(translations)).toEqual({
      es: { name: "Pulpo (copia)", description: "A feira" },
      en: { name: "Octopus", description: null },
    });
    expect(translations.es.name).toBe("Pulpo");
  });
});

describe("reinicio diario (06:00 Europe/Madrid)", () => {
  const at = (iso: string) => dailyResetWindow(new Date(iso));

  it("invierno (UTC+1): el corte es a las 05:00 UTC", () => {
    expect(at("2026-12-11T04:59:59.999Z")).toEqual({ day: "2026-12-10", boundary: new Date("2026-12-10T05:00:00.000Z") });
    expect(at("2026-12-11T05:00:00.000Z")).toEqual({ day: "2026-12-11", boundary: new Date("2026-12-11T05:00:00.000Z") });
    expect(at("2026-12-11T22:59:00.000Z").day).toBe("2026-12-11");
    // 00:30 en Madrid del día 12: todavía cuenta el corte del 11.
    expect(at("2026-12-11T23:30:00.000Z").day).toBe("2026-12-11");
  });

  it("verano (UTC+2): el corte es a las 04:00 UTC", () => {
    expect(at("2026-07-15T03:59:00.000Z").day).toBe("2026-07-14");
    expect(at("2026-07-15T04:00:00.000Z")).toEqual({ day: "2026-07-15", boundary: new Date("2026-07-15T04:00:00.000Z") });
  });

  it("días de cambio de hora y cambios de mes y año", () => {
    // 29/03/2026: a las 02:00 (01:00 UTC) se pasa a las 03:00; las 06:00 son las 04:00 UTC.
    expect(at("2026-03-29T04:00:00.000Z")).toEqual({ day: "2026-03-29", boundary: new Date("2026-03-29T04:00:00.000Z") });
    expect(at("2026-03-29T03:59:00.000Z").day).toBe("2026-03-28");
    // 25/10/2026: a las 03:00 (01:00 UTC) se vuelve a las 02:00; las 06:00 son las 05:00 UTC.
    expect(at("2026-10-25T05:00:00.000Z")).toEqual({ day: "2026-10-25", boundary: new Date("2026-10-25T05:00:00.000Z") });
    expect(at("2026-10-25T04:59:00.000Z").day).toBe("2026-10-24");
    expect(at("2027-01-01T04:00:00.000Z")).toEqual({ day: "2026-12-31", boundary: new Date("2026-12-31T05:00:00.000Z") });
    expect(at("2026-03-01T04:00:00.000Z").day).toBe("2026-02-28");
  });
});

describe("claves de almacenamiento", () => {
  const now = new Date("2026-12-11T10:00:00.000Z");

  it("genera claves en la carpeta del negocio o del plato con la extensión del tipo", () => {
    expect(buildStorageKey({ kind: "logo", businessId: BUSINESS }, "image/webp", now, "abc123")).toBe(
      `logos/${BUSINESS}/logo-${now.getTime()}-abc123.webp`,
    );
    expect(buildStorageKey({ kind: "dish_image", businessId: BUSINESS, dishId: DISH }, "image/jpeg", now, "x_y-z1")).toBe(
      `dish-images/${BUSINESS}/${DISH}/foto-${now.getTime()}-x_y-z1.jpg`,
    );
    expect(() => buildStorageKey({ kind: "logo", businessId: BUSINESS }, "image/png", now, "../x")).toThrow();
  });

  it("isPublicFileKey: solo carpetas públicas, UUID en minúsculas, imagen y sin traversal", () => {
    expect(isPublicFileKey(`logos/${BUSINESS}/logo.png`)).toBe(true);
    expect(isPublicFileKey("logos/abcdef00-0000-4000-8000-000000000001/logo.png")).toBe(true);
    expect(isPublicFileKey(`dish-images/${BUSINESS}/${DISH}/foto.jpeg`)).toBe(true);
    for (const key of [
      `logos/${BUSINESS}/../x.png`,
      `logos/${BUSINESS}/.hidden.png`,
      "logos/ABCDEF00-0000-4000-8000-000000000001/logo.png",
      `logos/${BUSINESS}/sub/logo.png`,
      `logos/${BUSINESS}/logo.svg`,
      `logos/${BUSINESS}/logo.png.tmp`,
      `logos/${BUSINESS}/logo\\x.png`,
      `logos/${BUSINESS}/lo go.png`,
      `logos//${BUSINESS}/logo.png`,
      `dish-images/${BUSINESS}/logo.png`,
      `otra/${BUSINESS}/logo.png`,
      "logos/no-uuid/logo.png",
      "",
    ]) {
      expect(isPublicFileKey(key), key).toBe(false);
    }
  });

  it("isLogoKeyOf / isDishImageKeyOf exigen el negocio (y el plato) exactos", () => {
    expect(isLogoKeyOf(`logos/${BUSINESS}/logo.png`, BUSINESS)).toBe(true);
    expect(isLogoKeyOf(`logos/${OTHER}/logo.png`, BUSINESS)).toBe(false);
    expect(isDishImageKeyOf(`dish-images/${BUSINESS}/${DISH}/f.png`, BUSINESS, DISH)).toBe(true);
    expect(isDishImageKeyOf(`dish-images/${OTHER}/${DISH}/f.png`, BUSINESS, DISH)).toBe(false);
    expect(isDishImageKeyOf(`dish-images/${BUSINESS}/${OTHER}/f.png`, BUSINESS, DISH)).toBe(false);
  });
});

describe("firma de imágenes", () => {
  it("reconoce PNG, JPEG y WebP por sus magic bytes", () => {
    expect(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xdb]))).toBe("image/jpeg");
    expect(detectImageType(Buffer.from("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ", "latin1"))).toBe("image/webp");
  });

  it("rechaza SVG, HTML, GIF, RIFF que no es WebP y ficheros truncados", () => {
    for (const content of [
      Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"),
      Buffer.from("<!doctype html>"),
      Buffer.from("GIF89a"),
      Buffer.from("RIFF\u0000\u0000\u0000\u0000WAVEfmt ", "latin1"),
      Buffer.from([0x89, 0x50, 0x4e]),
      Buffer.alloc(0),
    ]) {
      expect(detectImageType(content)).toBeNull();
    }
  });
});
