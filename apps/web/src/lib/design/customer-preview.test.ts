import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CUSTOMER_PREVIEW_FRAME_SRC, CUSTOMER_PREVIEW_PATH } from "./customer-preview";
import { savedDesignDraft } from "./draft";

const BUSINESS = {
  template_id: "noche",
  primary_color: "#c2410c",
  accent_color: "#e63946",
  background_color: null,
  font_family: "rounded",
  logo_path: "logos/b1/logo.webp",
} as const;

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_PUBLIC_URL", "https://api.test/");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("savedDesignDraft («Ver como cliente»)", () => {
  it("el diseño guardado del negocio, normalizado, con la URL pública del logo", () => {
    expect(savedDesignDraft(BUSINESS)).toEqual({
      template: "noche",
      primary: "#C2410C",
      accent: "#E63946",
      background: null,
      font: "rounded",
      logoUrl: "https://api.test/files/logos/b1/logo.webp",
    });
  });

  it("plantilla sin implementar → la de respaldo; valores no válidos → automático; sin logo → null", () => {
    const draft = savedDesignDraft({
      ...BUSINESS,
      template_id: "pizarra",
      primary_color: "rojo",
      accent_color: null,
      font_family: null,
      logo_path: null,
    });
    expect(draft.template).toBe("mantel");
    expect(draft.primary).toMatch(/^#[0-9A-F]{6}$/);
    expect(draft.accent).toBeNull();
    expect(draft.font).toBeNull();
    expect(draft.logoUrl).toBeNull();
  });

  it("rutas: la página bajo /vista-previa (protegida) y el iframe en modo cliente", () => {
    expect(CUSTOMER_PREVIEW_PATH.startsWith("/vista-previa/")).toBe(true);
    expect(CUSTOMER_PREVIEW_FRAME_SRC).toBe("/vista-previa?modo=cliente");
  });
});
