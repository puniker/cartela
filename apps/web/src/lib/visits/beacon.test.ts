import { describe, expect, it } from "vitest";

import { buildVisitPayload, shouldCountVisit, visitSourceFromHash, type VisitContext } from "./beacon";

const BASE: VisitContext = {
  slug: "bar-pepe",
  origin: "https://cartela.es",
  referrer: "",
  navigationType: "navigate",
  isTopWindow: true,
};

describe("shouldCountVisit", () => {
  it("cuenta una apertura normal (QR o enlace sin referrer)", () => {
    expect(shouldCountVisit(BASE)).toBe(true);
  });

  it("cuenta si llega desde otra web o desde la carta de otro local", () => {
    expect(shouldCountVisit({ ...BASE, referrer: "https://www.google.com/" })).toBe(true);
    expect(shouldCountVisit({ ...BASE, referrer: "https://cartela.es/c/bar-pepe-2/es" })).toBe(true);
    expect(shouldCountVisit({ ...BASE, referrer: "https://cartela.es/" })).toBe(true);
  });

  it("no cuenta el cambio de idioma ni la navegación dentro de la misma carta", () => {
    expect(shouldCountVisit({ ...BASE, referrer: "https://cartela.es/c/bar-pepe" })).toBe(false);
    expect(shouldCountVisit({ ...BASE, referrer: "https://cartela.es/c/bar-pepe/en" })).toBe(false);
    expect(shouldCountVisit({ ...BASE, referrer: "https://cartela.es/c/bar-pepe/en?x=1#p-1" })).toBe(false);
  });

  it("la misma ruta en otro origen sí cuenta", () => {
    expect(shouldCountVisit({ ...BASE, referrer: "https://otra.example/c/bar-pepe/es" })).toBe(true);
  });

  it("no cuenta recargas ni atrás/adelante", () => {
    expect(shouldCountVisit({ ...BASE, navigationType: "reload" })).toBe(false);
    expect(shouldCountVisit({ ...BASE, navigationType: "back_forward" })).toBe(false);
    expect(shouldCountVisit({ ...BASE, navigationType: undefined })).toBe(true);
  });

  it("no cuenta dentro de un iframe (vista previa del panel)", () => {
    expect(shouldCountVisit({ ...BASE, isTopWindow: false })).toBe(false);
  });

  it("un referrer mal formado no rompe", () => {
    expect(shouldCountVisit({ ...BASE, referrer: "no es una url" })).toBe(true);
  });
});

describe("visitSourceFromHash", () => {
  it("solo #qr es QR", () => {
    expect(visitSourceFromHash("#qr")).toBe("qr");
    expect(visitSourceFromHash("")).toBe("link");
    expect(visitSourceFromHash("#qrx")).toBe("link");
    expect(visitSourceFromHash("#idiomas")).toBe("link");
  });
});

describe("buildVisitPayload", () => {
  it("usa la subetiqueta primaria del idioma del móvil", () => {
    expect(buildVisitPayload("bar-pepe", "#qr", "en-GB")).toEqual({ slug: "bar-pepe", source: "qr", device_language: "en" });
    expect(buildVisitPayload("bar-pepe", "", "ES")).toEqual({ slug: "bar-pepe", source: "link", device_language: "es" });
  });

  it("sin idioma o con uno raro manda null", () => {
    expect(buildVisitPayload("bar-pepe", "", undefined).device_language).toBeNull();
    expect(buildVisitPayload("bar-pepe", "", "x-private").device_language).toBeNull();
  });
});
