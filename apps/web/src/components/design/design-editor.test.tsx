import type { BusinessSummary } from "@cartela/shared/schemas";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/settings/actions", () => ({ updateBusinessSettingsAction: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/panel/diseno",
  useSearchParams: () => new URLSearchParams(),
}));

import { MENU_TEMPLATE_MANIFESTS } from "@/lib/public-menu/template";

import { DesignEditor } from "./design-editor";

/*
 * Diseño solo muestra los controles que declara el manifiesto de la plantilla del borrador. Se
 * recorren los manifiestos: el editor no conoce ids y el test tampoco los necesita.
 */

function business(template: string): BusinessSummary {
  return {
    id: "b1",
    slug: "bar-pepe",
    name: "Bar Pepe",
    template_id: template,
    primary_color: "#C2410C",
    accent_color: "#E63946",
    background_color: "#FFF1E6",
    font_family: "serif",
    logo_path: null,
    enabled_languages: ["es", "en"],
    default_language: "es",
  } as unknown as BusinessSummary;
}

function html(template: string): string {
  return renderToStaticMarkup(createElement(DesignEditor, { business: business(template), templates: null }));
}

describe.each(MENU_TEMPLATE_MANIFESTS.map((m) => [m.id, m] as const))("Diseño con %s", (id, manifest) => {
  const editable = manifest.editable;
  const markup = html(id);

  it("muestra solo los controles que declara el manifiesto", () => {
    expect(markup.includes("Color del local")).toBe(editable.primary);
    expect(markup.includes("Color de acento")).toBe(editable.accent);
    expect(markup.includes("Color de fondo")).toBe(editable.background);
    expect(markup.includes("Letra de los títulos")).toBe(editable.fonts.length > 0);
    expect(markup.includes("Esta plantilla no se personaliza.")).toBe(false);
  });

  it("la letra ofrece solo los valores permitidos", () => {
    const radios = markup.match(/name="diseno-letra"/g) ?? [];
    expect(radios).toHaveLength(editable.fonts.length);
  });
});

describe("Diseño: cambio de plantilla", () => {
  const withBackground = MENU_TEMPLATE_MANIFESTS.find((m) => m.editable.background);
  const withoutBackground = MENU_TEMPLATE_MANIFESTS.find((m) => !m.editable.background);

  it("los controles cambian con la plantilla del borrador", () => {
    expect(withBackground).toBeDefined();
    expect(withoutBackground).toBeDefined();
    expect(html(withBackground!.id)).toContain("Color de fondo");
    expect(html(withoutBackground!.id)).not.toContain("Color de fondo");
  });
});
