import { describe, expect, it } from "vitest";

import { MENU_TEMPLATE_IDS } from "@/lib/public-menu/template";

import { templateGallery, templateNameOf } from "./template-picker";
import type { TemplateOption } from "./validation";

/*
 * Galería de plantillas: catálogo de la API (BD) frente a plantillas implementadas (manifiestos).
 * Los ids sin diseño son ficticios: el test no depende de qué plantillas haya en cada momento.
 */

function option(id: string, is_premium: boolean, position: number): TemplateOption {
  return { id, name: `Nombre ${id}`, description: `Descripción ${id}`, is_premium, position };
}

const implemented = MENU_TEMPLATE_IDS.map((id, i) => option(id, false, i + 1));
const n = implemented.length;
const premiumWithoutDesign = option("premium-sin-diseno", true, n + 1);
const freeWithoutDesign = option("gratis-sin-diseno", false, n + 2);

describe("templateGallery", () => {
  it("gratuitas implementadas: disponibles y elegibles, en el orden del catálogo", () => {
    const reversed = [...implemented].reverse();
    expect(templateGallery(reversed)).toEqual({
      available: reversed.map((o) => ({ option: o, implemented: o.id })),
      comingSoon: [],
    });
  });

  it("premium: «Próximamente», implementada o no", () => {
    const premiumImplemented = { ...implemented[0]!, is_premium: true };
    expect(templateGallery([premiumWithoutDesign, premiumImplemented])).toEqual({
      available: [],
      comingSoon: [premiumWithoutDesign, premiumImplemented],
    });
  });

  it("gratuita sin diseño en la web: disponible pero sin implementación (no se puede elegir)", () => {
    expect(templateGallery([freeWithoutDesign])).toEqual({
      available: [{ option: freeWithoutDesign, implemented: null }],
      comingSoon: [],
    });
  });

  it("separa disponibles y próximas conservando el orden", () => {
    const gallery = templateGallery([premiumWithoutDesign, ...implemented, freeWithoutDesign]);
    expect(gallery.available.map((e) => e.option.id)).toEqual([...MENU_TEMPLATE_IDS, freeWithoutDesign.id]);
    expect(gallery.comingSoon.map((o) => o.id)).toEqual([premiumWithoutDesign.id]);
  });

  it("catálogo vacío", () => {
    expect(templateGallery([])).toEqual({ available: [], comingSoon: [] });
  });
});

describe("templateNameOf", () => {
  it("nombre del catálogo o, si no está, el id", () => {
    expect(templateNameOf([option("a", false, 1)], "a")).toBe("Nombre a");
    expect(templateNameOf([option("a", false, 1)], "b")).toBe("b");
    expect(templateNameOf(null, "b")).toBe("b");
  });
});
