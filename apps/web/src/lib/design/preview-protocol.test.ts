import { describe, expect, it } from "vitest";

import { MENU_TEMPLATE_IDS } from "@/lib/public-menu/template";

import type { PublicMenuBusiness } from "@/lib/public-menu/types";

import {
  acceptPreviewEvent,
  applyPreviewDraft,
  parsePreviewMessage,
  previewAnchorId,
  previewDraftMessage,
  previewEscapeMessage,
  previewLinkAction,
  previewReadyMessage,
  type DesignPreviewDraft,
  type PreviewMessageContext,
} from "./preview-protocol";

const CONTEXT: PreviewMessageContext = { origin: "https://cartela.example", apiPublicUrl: "https://api.cartela.example" };

const DRAFT: DesignPreviewDraft = {
  template: "noche",
  primary: "#1F4E79",
  accent: null,
  background: null,
  font: null,
  logoUrl: null,
};

function draftMessage(draft: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return { type: "cartela:preview:draft", version: 1, draft: { ...DRAFT, ...draft }, ...extra };
}

describe("parsePreviewMessage: ready", () => {
  it("acepta ready y devuelve un objeto limpio", () => {
    expect(parsePreviewMessage({ type: "cartela:preview:ready", version: 1, extra: "x" }, CONTEXT)).toEqual({
      type: "cartela:preview:ready",
      version: 1,
      sample: false,
    });
  });

  it("sample solo con true literal", () => {
    const sampleOf = (sample: unknown) => {
      const message = parsePreviewMessage({ type: "cartela:preview:ready", version: 1, sample }, CONTEXT);
      return message?.type === "cartela:preview:ready" ? message.sample : "rechazado";
    };
    expect(sampleOf(true)).toBe(true);
    expect(sampleOf("true")).toBe(false);
    expect(sampleOf(1)).toBe(false);
    expect(sampleOf(undefined)).toBe(false);
  });

  it("previewReadyMessage pasa la validación", () => {
    expect(parsePreviewMessage(previewReadyMessage(true), CONTEXT)).toEqual(previewReadyMessage(true));
  });

  it.each([
    null,
    undefined,
    "cartela:preview:ready",
    [],
    { type: "cartela:preview:ready" },
    { type: "cartela:preview:ready", version: 2 },
    { type: "cartela:preview:otro", version: 1 },
    { type: "webpackHotUpdate", version: 1 },
  ])("rechaza %j", (data) => {
    expect(parsePreviewMessage(data, CONTEXT)).toBeNull();
  });
});

describe("parsePreviewMessage: escape", () => {
  it("acepta escape y devuelve un objeto limpio", () => {
    expect(parsePreviewMessage({ type: "cartela:preview:escape", version: 1, key: "x" }, CONTEXT)).toEqual({
      type: "cartela:preview:escape",
      version: 1,
    });
  });

  it("previewEscapeMessage pasa la validación", () => {
    expect(parsePreviewMessage(previewEscapeMessage(), CONTEXT)).toEqual(previewEscapeMessage());
  });

  it.each([{ type: "cartela:preview:escape" }, { type: "cartela:preview:escape", version: 2 }, "cartela:preview:escape"])(
    "rechaza %j",
    (data) => {
      expect(parsePreviewMessage(data, CONTEXT)).toBeNull();
    },
  );

  it("solo del mismo origen y de la fuente esperada", () => {
    const source = {};
    const data = previewEscapeMessage();
    expect(acceptPreviewEvent({ origin: CONTEXT.origin, source, data }, source, CONTEXT)).toEqual(data);
    expect(acceptPreviewEvent({ origin: "https://evil.example", source, data }, source, CONTEXT)).toBeNull();
    expect(acceptPreviewEvent({ origin: CONTEXT.origin, source: {}, data }, source, CONTEXT)).toBeNull();
    expect(acceptPreviewEvent({ origin: CONTEXT.origin, source, data }, null, CONTEXT)).toBeNull();
  });
});

describe("parsePreviewMessage: draft", () => {
  it("acepta un borrador válido y lo normaliza", () => {
    const message = parsePreviewMessage(
      draftMessage(
        { primary: "#c2410c", accent: " #e63946 ", background: "#fbf8f2", font: "serif", extra: 1 },
        { lang: "en", otro: true },
      ),
      CONTEXT,
    );
    expect(message).toEqual({
      type: "cartela:preview:draft",
      version: 1,
      lang: "en",
      draft: {
        template: "noche",
        primary: "#C2410C",
        accent: "#E63946",
        background: "#FBF8F2",
        font: "serif",
        logoUrl: null,
      },
    });
  });

  it("sin lang no añade la clave", () => {
    const message = parsePreviewMessage(draftMessage({}), CONTEXT);
    expect(message).toEqual({ type: "cartela:preview:draft", version: 1, draft: DRAFT });
    expect(message).not.toHaveProperty("lang");
  });

  it.each(MENU_TEMPLATE_IDS)("acepta la plantilla implementada %s", (template) => {
    expect(parsePreviewMessage(draftMessage({ template }), CONTEXT)).not.toBeNull();
  });

  it.each(["pizarra", "terraza", "", "CLASICA", null, 1])("rechaza la plantilla %j", (template) => {
    expect(parsePreviewMessage(draftMessage({ template }), CONTEXT)).toBeNull();
  });

  it.each([null, "", "red", "#FFF", "#12345G", 0x1f4e79])("rechaza el principal %j", (primary) => {
    expect(parsePreviewMessage(draftMessage({ primary }), CONTEXT)).toBeNull();
  });

  it("acento y fondo ausentes = automático; no válidos = rechazo", () => {
    const { accent: _a, background: _b, ...rest } = DRAFT;
    void _a;
    void _b;
    const parsed = parsePreviewMessage({ type: "cartela:preview:draft", version: 1, draft: rest }, CONTEXT);
    expect(parsed?.type === "cartela:preview:draft" && parsed.draft).toMatchObject({ accent: null, background: null });
    expect(parsePreviewMessage(draftMessage({ accent: "rojo" }), CONTEXT)).toBeNull();
    expect(parsePreviewMessage(draftMessage({ background: "#FFF" }), CONTEXT)).toBeNull();
    expect(parsePreviewMessage(draftMessage({ background: 123 }), CONTEXT)).toBeNull();
  });

  it("tipografía: null o de MENU_FONTS", () => {
    for (const font of ["serif", "sans", "rounded", null]) {
      expect(parsePreviewMessage(draftMessage({ font }), CONTEXT)).not.toBeNull();
    }
    for (const font of ["comic", "SERIF", 1]) {
      expect(parsePreviewMessage(draftMessage({ font }), CONTEXT)).toBeNull();
    }
  });

  it("idioma no válido → rechazo", () => {
    expect(parsePreviewMessage(draftMessage({}, { lang: "pt" }), CONTEXT)).toBeNull();
  });

  it("draft ausente o no objeto → rechazo", () => {
    expect(parsePreviewMessage({ type: "cartela:preview:draft", version: 1 }, CONTEXT)).toBeNull();
    expect(parsePreviewMessage({ type: "cartela:preview:draft", version: 1, draft: "x" }, CONTEXT)).toBeNull();
  });
});

describe("parsePreviewMessage: logoUrl", () => {
  const logoOf = (logoUrl: unknown, context = CONTEXT) => {
    const message = parsePreviewMessage(draftMessage({ logoUrl }), context);
    return message?.type === "cartela:preview:draft" ? message.draft.logoUrl : "rechazado";
  };

  it("acepta null, blob: del mismo origen y logos de la API", () => {
    expect(logoOf(null)).toBeNull();
    expect(logoOf(undefined)).toBeNull();
    const blob = "blob:https://cartela.example/550e8400-e29b-41d4-a716-446655440000";
    expect(logoOf(blob)).toBe(blob);
    const file = "https://api.cartela.example/files/logos/b1/logo-123.webp";
    expect(logoOf(file)).toBe(file);
  });

  it("acepta la URL de la API con barra final configurada", () => {
    const file = "https://api.cartela.example/files/logos/b1/a.png";
    expect(logoOf(file, { ...CONTEXT, apiPublicUrl: "https://api.cartela.example/" })).toBe(file);
  });

  it.each([
    "blob:https://otro.example/550e8400-e29b-41d4-a716-446655440000",
    "blob:https://cartela.example/../x",
    "blob:https://cartela.example/",
    "https://api.cartela.example/files/dish-images/b1/d1/a.webp",
    "https://api.cartela.example/files/logos/",
    "https://api.cartela.example/files/logos/../../secret",
    "https://api.cartela.example.evil.test/files/logos/a.png",
    "https://evil.test/files/logos/a.png",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "https://api.cartela.example/files/logos/a.png\" onerror=\"x",
    "/files/logos/a.png",
    42,
  ])("rechaza %j", (logoUrl) => {
    expect(logoOf(logoUrl)).toBe("rechazado");
  });

  it("sin URL pública de la API solo acepta blob: y null", () => {
    const context = { ...CONTEXT, apiPublicUrl: null };
    expect(logoOf("https://api.cartela.example/files/logos/a.png", context)).toBe("rechazado");
    expect(logoOf("blob:https://cartela.example/abc-123", context)).toBe("blob:https://cartela.example/abc-123");
  });

  it("rechaza URLs larguísimas", () => {
    expect(logoOf(`https://api.cartela.example/files/logos/${"a".repeat(3000)}.png`)).toBe("rechazado");
  });
});

describe("acceptPreviewEvent", () => {
  const parentWindow = { name: "panel" };
  const draft = draftMessage({});

  it("acepta un mensaje válido del mismo origen y de la fuente esperada", () => {
    expect(acceptPreviewEvent({ origin: CONTEXT.origin, source: parentWindow, data: draft }, parentWindow, CONTEXT)).toEqual({
      type: "cartela:preview:draft",
      version: 1,
      draft: DRAFT,
    });
  });

  it.each([
    "https://evil.test",
    "https://cartela.example.evil.test",
    "http://cartela.example",
    "https://cartela.example:8443",
    "null",
    "",
  ])("ignora otro origen: %j", (origin) => {
    expect(acceptPreviewEvent({ origin, source: parentWindow, data: draft }, parentWindow, CONTEXT)).toBeNull();
  });

  it("ignora otra fuente (otro iframe, otra ventana) o sin fuente", () => {
    expect(acceptPreviewEvent({ origin: CONTEXT.origin, source: { name: "otra" }, data: draft }, parentWindow, CONTEXT)).toBeNull();
    expect(acceptPreviewEvent({ origin: CONTEXT.origin, source: null, data: draft }, parentWindow, CONTEXT)).toBeNull();
    // El iframe aún no existe (`iframe.contentWindow` es null): nada puede coincidir.
    expect(acceptPreviewEvent({ origin: CONTEXT.origin, source: null, data: draft }, null, CONTEXT)).toBeNull();
    expect(acceptPreviewEvent({ origin: CONTEXT.origin, source: undefined, data: draft }, undefined, CONTEXT)).toBeNull();
  });

  it("ignora datos no válidos aunque el origen y la fuente sean buenos", () => {
    const event = (data: unknown) => ({ origin: CONTEXT.origin, source: parentWindow, data });
    expect(acceptPreviewEvent(event(draftMessage({ primary: "red" })), parentWindow, CONTEXT)).toBeNull();
    expect(acceptPreviewEvent(event(draftMessage({ logoUrl: "https://evil.test/x.png" })), parentWindow, CONTEXT)).toBeNull();
    expect(acceptPreviewEvent(event({ type: "webpackHotUpdate" }), parentWindow, CONTEXT)).toBeNull();
    expect(acceptPreviewEvent(event("cartela:preview:ready"), parentWindow, CONTEXT)).toBeNull();
  });
});

describe("previewDraftMessage", () => {
  it("solo lleva el borrador (sin propiedades de más) y pasa la validación", () => {
    const message = previewDraftMessage({ ...DRAFT, secreto: "x" } as DesignPreviewDraft);
    expect(message).toEqual({ type: "cartela:preview:draft", version: 1, draft: DRAFT });
    expect(parsePreviewMessage(message, CONTEXT)).toEqual(message);
  });

  it("con idioma: lo incluye y pasa la validación; sin idioma, no lleva la clave", () => {
    const message = previewDraftMessage(DRAFT, "en");
    expect(message).toEqual({ type: "cartela:preview:draft", version: 1, draft: DRAFT, lang: "en" });
    expect(parsePreviewMessage(message, CONTEXT)).toEqual(message);
    expect("lang" in previewDraftMessage(DRAFT)).toBe(false);
  });
});

describe("applyPreviewDraft", () => {
  const business: PublicMenuBusiness = {
    id: "b1",
    name: "Bar Pepe",
    slug: "bar-pepe",
    logoPath: "logos/b1/logo.png",
    location: null,
    templateId: "mantel",
    primaryColor: "#1F4E79",
    accentColor: "#E63946",
    backgroundColor: "#FBF7EF",
    fontFamily: "serif",
    defaultLanguage: "es",
    enabledLanguages: ["es", "en"],
  };

  it("sin borrador, el negocio tal cual", () => {
    expect(applyPreviewDraft(business, null)).toBe(business);
  });

  it("con borrador, su plantilla, colores y tipografía (el logo no se toca: va aparte)", () => {
    expect(
      applyPreviewDraft(business, {
        template: "manana",
        primary: "#C2410C",
        accent: null,
        background: null,
        font: null,
        logoUrl: null,
      }),
    ).toEqual({
      ...business,
      templateId: "manana",
      primaryColor: "#C2410C",
      accentColor: null,
      backgroundColor: null,
      fontFamily: null,
    });
  });
});

describe("previewLinkAction", () => {
  const enabled = ["es", "en"] as const;

  it("anclas de la página: las gestiona la plantilla", () => {
    expect(previewLinkAction({ href: "#cat-1", lang: undefined }, enabled)).toEqual({ kind: "allow" });
    expect(previewLinkAction({ href: "#p-2", lang: undefined }, enabled)).toEqual({ kind: "allow" });
  });

  it("idioma activo: cambia el idioma de la vista previa", () => {
    expect(previewLinkAction({ href: "/c/bar-pepe/en", lang: "en" }, enabled)).toEqual({ kind: "language", lang: "en" });
  });

  it("idioma inactivo o desconocido: se bloquea", () => {
    expect(previewLinkAction({ href: "/c/bar-pepe/fr", lang: "fr" }, enabled)).toEqual({ kind: "block" });
    expect(previewLinkAction({ href: "/c/bar-pepe/xx", lang: "xx" }, enabled)).toEqual({ kind: "block" });
  });

  it.each(["/c/bar-pepe", "https://cartela.example/", "https://maps.example/x", "", "javascript:void(0)", "?a=1"])(
    "el resto se bloquea: %j",
    (href) => {
      expect(previewLinkAction({ href, lang: undefined }, enabled)).toEqual({ kind: "block" });
    },
  );
});

describe("previewAnchorId", () => {
  it("anclas de la página: el id, decodificado", () => {
    expect(previewAnchorId("#cat-1")).toBe("cat-1");
    expect(previewAnchorId("#caf%C3%A9")).toBe("café");
  });

  it.each([null, "", "#", "/c/bar-pepe#cat-1", "?a=1", "https://cartela.example/#x", "#%E0%A4%A"])(
    "no es un ancla utilizable: %j",
    (href) => {
      expect(previewAnchorId(href)).toBeNull();
    },
  );
});
