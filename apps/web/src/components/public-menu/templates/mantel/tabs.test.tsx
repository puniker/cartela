import { ALLERGEN_CODES } from "@cartela/shared/allergens";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { describe, expect, it } from "vitest";

import { buildSampleMenu } from "@/lib/design/sample-menu";
import { deriveMenuColors } from "@/lib/menu-colors";
import { getMenuTexts } from "@/lib/public-menu/menu-i18n";
import { buildMenuView } from "@/lib/public-menu/view-model";

import { MantelMenu } from "./index";
import manifest from "./manifest";

/* Las pestañas de Mantel sustituyen el contenido: solo la primera categoría sale visible. */
describe("Mantel: pestañas que sustituyen el contenido", () => {
  it("marca las pestañas y oculta todas las secciones menos la primera (sin JS, un <noscript> las muestra)", async () => {
    const menu = buildSampleMenu({
      id: "b1",
      name: "Bar",
      slug: "bar",
      logoPath: null,
      location: null,
      templateId: manifest.id,
      primaryColor: "#1F4E79",
      accentColor: null,
      backgroundColor: null,
      fontFamily: null,
      defaultLanguage: "es",
      enabledLanguages: ["es"],
    });
    const catalog = ALLERGEN_CODES.map((code, i) => ({ code, position: i + 1, texts: { es: code } }));
    const view = buildMenuView(menu, "es", catalog);
    expect(view.categories.length).toBeGreaterThan(1);
    const { prelude } = await prerender(
      createElement(MantelMenu, {
        business: menu.business,
        lang: "es",
        view,
        texts: getMenuTexts("es"),
        colors: deriveMenuColors("#1F4E79", { ground: manifest.ground }),
        font: manifest.headingFont,
        logoUrl: null,
      }),
    );
    const html = await new Response(prelude).text();
    expect(html).toContain("data-menu-tabs");
    const sections = [...html.matchAll(/<section\b[^>]*data-tab-section[^>]*>/g)].map((m) => m[0]);
    expect(sections).toHaveLength(view.categories.length);
    expect(sections[0]).not.toContain("hidden");
    for (const section of sections.slice(1)) expect(section).toContain("hidden");
    expect(html).toContain("<noscript>");
  });
});
