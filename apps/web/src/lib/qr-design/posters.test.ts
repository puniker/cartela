import { DEFAULT_QR_DESIGN, type QrDesign } from "@cartela/shared/qr";
import { describe, expect, it } from "vitest";

import { buildQrGeometry } from "./geometry";
import {
  isQrPosterId,
  layoutPoster,
  printableQrGeometry,
  QR_POSTER_IDS,
  QR_POSTER_TEMPLATES,
  renderPosterSvg,
  type PosterElement,
  type PosterLayout,
  type QrPosterId,
} from "./posters";
import { measureText, PT_TO_MM } from "./text";

const URL_CARTA = "https://carta.example.test/c/bar-pepe";
const EPS = 1e-6;
const SHORT_NAME = "Bar Pepe";
const LONG_NAME = "Asador de la Sierra Norte, cocina de mercado y vinos de la tierra";
const PNG_HREF = "data:image/png;base64,iVBORw0KGgo=";

type Box = { x0: number; x1: number; y0: number; y1: number };
type Flat = Box & { kind: PosterElement["kind"]; el: PosterElement; rotated: boolean };

function boundsOf(el: PosterElement): Box {
  switch (el.kind) {
    case "rect":
    case "logo":
    case "qr":
      return { x0: el.x, x1: el.x + el.width, y0: el.y, y1: el.y + el.height };
    case "line":
      return { x0: Math.min(el.x1, el.x2), x1: Math.max(el.x1, el.x2), y0: Math.min(el.y1, el.y2), y1: Math.max(el.y1, el.y2) };
    case "text": {
      const width = measureText(el.text, el.weight, el.letterSpacing) * el.sizePt * PT_TO_MM;
      const x0 = el.anchor === "middle" ? el.x - width / 2 : el.x;
      return { x0, x1: x0 + width, y0: el.baseline, y1: el.baseline };
    }
    case "group":
      throw new Error("un grupo no tiene caja propia");
  }
}

/** Aplana los elementos con sus cajas; los hijos de un grupo se giran 180° alrededor de su centro. */
function flatten(elements: PosterElement[], rot?: { cx: number; cy: number }): Flat[] {
  const out: Flat[] = [];
  for (const el of elements) {
    if (el.kind === "group") {
      out.push(...flatten(el.children, el.rotate180));
      continue;
    }
    const b = boundsOf(el);
    const box = rot
      ? { x0: 2 * rot.cx - b.x1, x1: 2 * rot.cx - b.x0, y0: 2 * rot.cy - b.y1, y1: 2 * rot.cy - b.y0 }
      : b;
    out.push({ ...box, kind: el.kind, el, rotated: rot !== undefined });
  }
  return out;
}

/** Todos los elementos (incluidos los de los grupos), sin transformar. */
function allElements(elements: PosterElement[]): PosterElement[] {
  return elements.flatMap((el) => (el.kind === "group" ? allElements(el.children) : [el]));
}

const LAYOUT_CASES: [QrPosterId, boolean, number, string][] = [];
for (const id of QR_POSTER_IDS) {
  for (const hasLogo of [false, true]) {
    for (const qrHeight of [100, 117]) {
      for (const name of [SHORT_NAME, LONG_NAME]) LAYOUT_CASES.push([id, hasLogo, qrHeight, name]);
    }
  }
}

function layout(id: QrPosterId, hasLogo: boolean, qrHeight: number, name: string): PosterLayout {
  return layoutPoster(id, {
    qr: { width: 100, height: qrHeight },
    qrHasTitle: qrHeight !== 100,
    hasLogo,
    businessName: name,
    shortUrl: "carta.example.test/c/bar-pepe",
  });
}

describe("catálogo de plantillas", () => {
  it("los ids son exactamente los cinco esperados", () => {
    expect(QR_POSTER_TEMPLATES.map((t) => t.id)).toEqual(["cartel-a4", "cartel-a5", "tarjeta-mesa", "tarjeta-plegable", "pegatinas"]);
  });

  it("las medidas en mm son las de cada formato", () => {
    const sizes = Object.fromEntries(QR_POSTER_TEMPLATES.map((t) => [t.id, [t.widthMm, t.heightMm]]));
    expect(sizes).toEqual({
      "cartel-a4": [210, 297],
      "cartel-a5": [148, 210],
      "tarjeta-mesa": [105, 148],
      "tarjeta-plegable": [297, 210],
      pegatinas: [210, 297],
    });
  });

  it("cada plantilla tiene nombre, descripción y consejo", () => {
    for (const t of QR_POSTER_TEMPLATES) {
      expect(t.name.trim(), t.id).not.toBe("");
      expect(t.description.trim(), t.id).not.toBe("");
      expect(t.tip.trim(), t.id).not.toBe("");
    }
  });

  it("isQrPosterId reconoce solo los ids del catálogo", () => {
    expect(isQrPosterId("solo-qr")).toBe(false);
    expect(isQrPosterId("cartel-a4")).toBe(true);
    expect(isQrPosterId(42)).toBe(false);
  });
});

describe("layoutPoster: todo dentro de la página", () => {
  it.each(LAYOUT_CASES)("%s (logo %s, QR de alto %i, nombre %j)", (id, hasLogo, qrHeight, name) => {
    const { widthMm, heightMm, elements } = layout(id, hasLogo, qrHeight, name);
    for (const flat of flatten(elements)) {
      if (flat.kind === "text") {
        expect(flat.y0).toBeGreaterThanOrEqual(-EPS);
        expect(flat.y0).toBeLessThanOrEqual(heightMm + EPS);
      } else {
        expect(flat.y0).toBeGreaterThanOrEqual(-EPS);
        expect(flat.y1).toBeLessThanOrEqual(heightMm + EPS);
      }
      expect(flat.x0).toBeGreaterThanOrEqual(-EPS);
      expect(flat.x1).toBeLessThanOrEqual(widthMm + EPS);
    }
  });

  it.each(LAYOUT_CASES)("el QR conserva su proporción (%s, logo %s, alto %i, nombre %j)", (id, hasLogo, qrHeight, name) => {
    const qrElements = allElements(layout(id, hasLogo, qrHeight, name).elements).filter(
      (el): el is Extract<PosterElement, { kind: "qr" }> => el.kind === "qr",
    );
    expect(qrElements.length).toBeGreaterThan(0);
    for (const el of qrElements) expect(el.width / el.height).toBeCloseTo(100 / qrHeight, 6);
  });
});

describe("tarjeta plegable", () => {
  const { elements } = layout("tarjeta-plegable", true, 100, SHORT_NAME);
  const groups = elements.filter((el): el is Extract<PosterElement, { kind: "group" }> => el.kind === "group");

  it("hay exactamente un grupo girado 180° alrededor de (148,5; 105)", () => {
    expect(groups).toHaveLength(1);
    expect(groups[0]!.rotate180).toEqual({ cx: 148.5, cy: 105 });
  });

  it("los hijos del grupo son la misma cara que los elementos sin girar", () => {
    const direct = elements.filter((el) => el.kind === "qr" || el.kind === "text" || el.kind === "logo");
    expect(direct.length).toBeGreaterThan(0);
    expect(groups[0]!.children).toEqual(direct);
  });

  it("la cara sin girar está en la mitad inferior (y ≥ 105) y la girada, tras el giro, en la superior (y ≤ 105)", () => {
    const direct = flatten(elements.filter((el) => el.kind !== "group"));
    const rotated = flatten(groups[0]!.children, groups[0]!.rotate180);
    for (const flat of direct.filter((f) => f.kind === "qr" || f.kind === "text" || f.kind === "logo")) {
      expect(flat.y0).toBeGreaterThanOrEqual(105 - EPS);
    }
    for (const flat of rotated) expect(flat.y1).toBeLessThanOrEqual(105 + EPS);
  });

  it("la línea de pliegue (previewOnly) está en y = 105", () => {
    const fold = elements.find((el) => el.kind === "line" && el.previewOnly);
    expect(fold).toMatchObject({ kind: "line", y1: 105, y2: 105 });
  });
});

describe("pegatinas", () => {
  const { elements } = layout("pegatinas", true, 100, SHORT_NAME);
  const stickers = elements.filter(
    (el): el is Extract<PosterElement, { kind: "rect" }> => el.kind === "rect" && el.stroke !== undefined && !el.previewOnly,
  );

  it("hay 6 rectángulos de 80×80 con trazo, sin solaparse y dentro de la hoja", () => {
    expect(stickers).toHaveLength(6);
    for (const s of stickers) {
      expect(s.width).toBe(80);
      expect(s.height).toBe(80);
    }
    for (let i = 0; i < stickers.length; i++) {
      for (let j = i + 1; j < stickers.length; j++) {
        const a = stickers[i]!;
        const b = stickers[j]!;
        const overlaps = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
        expect(overlaps).toBe(false);
      }
    }
    for (const s of stickers) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.x + s.width).toBeLessThanOrEqual(210);
      expect(s.y + s.height).toBeLessThanOrEqual(297);
    }
  });

  it("hay 6 QR, cada uno dentro de su pegatina, y ningún logo", () => {
    const qrs = elements.filter((el): el is Extract<PosterElement, { kind: "qr" }> => el.kind === "qr");
    expect(qrs).toHaveLength(6);
    for (const qr of qrs) {
      const sticker = stickers.find(
        (s) => qr.x >= s.x && qr.y >= s.y && qr.x + qr.width <= s.x + s.width + EPS && qr.y + qr.height <= s.y + s.height + EPS,
      );
      expect(sticker).toBeDefined();
    }
    expect(allElements(elements).some((el) => el.kind === "logo")).toBe(false);
  });
});

describe("logo según la plantilla", () => {
  it.each(["cartel-a4", "cartel-a5", "tarjeta-mesa"] as const)("%s sin logo no tiene elemento logo", (id) => {
    expect(allElements(layout(id, false, 100, SHORT_NAME).elements).filter((el) => el.kind === "logo")).toHaveLength(0);
  });

  it.each(["cartel-a4", "cartel-a5", "tarjeta-mesa"] as const)("%s con logo tiene exactamente uno", (id) => {
    expect(allElements(layout(id, true, 100, SHORT_NAME).elements).filter((el) => el.kind === "logo")).toHaveLength(1);
  });
});

describe("borde de hoja", () => {
  it.each(QR_POSTER_IDS)("%s añade el borde de la hoja como previewOnly", (id) => {
    const { widthMm, heightMm, elements } = layout(id, false, 100, SHORT_NAME);
    expect(elements).toContainEqual(
      expect.objectContaining({ kind: "rect", x: 0, y: 0, width: widthMm, height: heightMm, previewOnly: true }),
    );
  });
});

describe("renderPosterSvg", () => {
  const content = {
    url: URL_CARTA,
    design: DEFAULT_QR_DESIGN as QrDesign,
    logo: null,
    businessName: `Bar <b>"Pepe" & 'Cía'</b>`,
    shortUrl: "carta.example.test/c/bar-pepe",
  };

  it.each(QR_POSTER_IDS)("%s no tiene ids ni referencias url(#", (id) => {
    const { svg } = renderPosterSvg(id, content);
    expect(svg).not.toContain(" id=");
    expect(svg).not.toContain("url(#");
  });

  it.each(QR_POSTER_TEMPLATES)("$id tiene viewBox en mm de la página", ({ id, widthMm, heightMm }) => {
    const result = renderPosterSvg(id, content);
    expect(result.svg).toContain(`viewBox="0 0 ${widthMm} ${heightMm}"`);
    expect(result.widthMm).toBe(widthMm);
    expect(result.heightMm).toBe(heightMm);
  });

  it.each(QR_POSTER_IDS)("%s escapa el nombre del negocio", (id) => {
    const { svg } = renderPosterSvg(id, content);
    expect(svg).not.toContain("<b>");
    expect(svg).toContain("&lt;b&gt;");
    expect(svg).toContain("&quot;");
    expect(svg).toContain("&amp;");
  });

  it("la plegable gira la cara superior con rotate(180 148.5 105)", () => {
    expect(renderPosterSvg("tarjeta-plegable", content).svg).toContain('transform="rotate(180 148.5 105)"');
  });

  it("un logo inseguro no se dibuja", () => {
    const { svg } = renderPosterSvg("cartel-a4", {
      ...content,
      logo: { href: "javascript:alert(1)" },
    });
    expect(svg).not.toContain("<image");
    expect(svg).not.toContain("javascript:");
  });

  it("un logo seguro sí se dibuja", () => {
    const { svg } = renderPosterSvg("cartel-a4", { ...content, logo: { href: PNG_HREF } });
    expect(svg).toContain("<image");
  });

  it.each(QR_POSTER_IDS)("%s es determinista", (id) => {
    expect(renderPosterSvg(id, content)).toEqual(renderPosterSvg(id, content));
  });
});

describe("printableQrGeometry", () => {
  it("con título pasa el texto a WinAnsi (sin emoji)", () => {
    const geometry = buildQrGeometry(
      URL_CARTA,
      { ...DEFAULT_QR_DESIGN, title_text: "Coŀlegi 🍺", title_position: "top" },
      { hasLogo: false },
    );
    expect(geometry.title!.text).toBe("Coŀlegi 🍺");
    expect(printableQrGeometry(geometry).title!.text).toBe("Col·legi ");
  });

  it("sin título devuelve el mismo objeto", () => {
    const geometry = buildQrGeometry(URL_CARTA, DEFAULT_QR_DESIGN, { hasLogo: false });
    expect(printableQrGeometry(geometry)).toBe(geometry);
  });
});
