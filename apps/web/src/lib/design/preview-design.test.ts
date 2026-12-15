import { describe, expect, it } from "vitest";

import { DEFAULT_PRIMARY } from "@/lib/menu-colors";
import { MENU_TEMPLATE_MANIFESTS } from "@/lib/public-menu/template";

import { isFontIgnored, previewDesignFor, savedDesignDraft } from "./draft";

const DRAFT = { primary: "#C2410C", accent: "#E63946", background: "#FFF1E6", font: "serif" } as const;

describe.each(MENU_TEMPLATE_MANIFESTS.map((m) => [m.id, m] as const))("previewDesignFor %s", (id, m) => {
  const out = previewDesignFor(id, DRAFT);

  it("la vista previa solo aplica lo que declara el manifiesto", () => {
    expect(out.primary).toBe(m.editable.primary ? DRAFT.primary : DEFAULT_PRIMARY);
    expect(out.accent).toBe(m.editable.accent ? DRAFT.accent : null);
    expect(out.background).toBe(m.editable.background ? DRAFT.background : null);
    expect(out.font).toBe(m.editable.fonts.includes("serif") ? "serif" : null);
  });

  it("el borrador no se modifica", () => {
    expect(DRAFT).toEqual({ primary: "#C2410C", accent: "#E63946", background: "#FFF1E6", font: "serif" });
  });

  it("«Ver como cliente» aplica lo mismo", () => {
    const saved = savedDesignDraft({
      template_id: id,
      primary_color: DRAFT.primary,
      accent_color: DRAFT.accent,
      background_color: DRAFT.background,
      font_family: DRAFT.font,
      logo_path: null,
    });
    expect({ primary: saved.primary, accent: saved.accent, background: saved.background, font: saved.font }).toEqual(out);
  });

  it("isFontIgnored coincide con las letras permitidas", () => {
    expect(isFontIgnored("serif", id)).toBe(!m.editable.fonts.includes("serif"));
    expect(isFontIgnored(null, id)).toBe(false);
  });
});
