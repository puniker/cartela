import { DEFAULT_QR_DESIGN, type QrDesign } from "@cartela/shared/qr";
import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream, type PDFPage } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import { QR_PDF_WIDTH_MM } from "./download";
import { buildQrGeometry } from "./geometry";
import type { LogoImage } from "./logo";
import { QR_POSTER_IDS, QR_POSTER_TEMPLATES, type QrPosterId } from "./posters";
import { renderQrPdf, type QrPdfInput } from "./pdf";

vi.mock("server-only", () => ({}));

const MM_TO_PT = 72 / 25.4;
const URL_CARTA = "https://carta.example.test/c/bar-pepe";
const SHORT_URL = "carta.example.test/c/bar-pepe";
const COMPLEX: QrDesign = {
  ...DEFAULT_QR_DESIGN,
  foreground: "#1A2B3C",
  background: "#FBF7EE",
  module_style: "dots",
  eye_frame_style: "circle",
  eye_dot_style: "circle",
  title_text: "Coŀlegi 🍺 <&>",
  title_position: "top",
  icon: "preset",
  icon_preset: "copa",
  icon_size: 0.3,
};

type PdfArgs = QrPdfInput & { template: "solo-qr" | QrPosterId };

function input(overrides: Partial<PdfArgs> & Pick<PdfArgs, "template">): PdfArgs {
  return {
    url: URL_CARTA,
    design: DEFAULT_QR_DESIGN,
    logo: null,
    businessName: "Bar Pepe",
    shortUrl: SHORT_URL,
    ...overrides,
  };
}

async function load(bytes: Uint8Array) {
  return PDFDocument.load(bytes);
}

async function pngLogo(): Promise<LogoImage> {
  const { default: sharp } = await import("sharp");
  const bytes = new Uint8Array(await sharp({ create: { width: 4, height: 4, channels: 4, background: "#ff0000" } }).png().toBuffer());
  return { bytes, type: "image/png", dataUri: `data:image/png;base64,${Buffer.from(bytes).toString("base64")}` };
}

describe("renderQrPdf: solo-qr", () => {
  it("sin título la página es de 100 mm × 100 mm (cuadrada)", async () => {
    const doc = await load(await renderQrPdf(input({ template: "solo-qr" })));
    const [page] = doc.getPages();
    const { width, height } = page!.getMediaBox();
    expect(doc.getPageCount()).toBe(1);
    expect(width).toBeCloseTo(100 * MM_TO_PT, 2);
    expect(height).toBeCloseTo(width, 6);
  });

  it("con título arriba la página es de 100 mm de ancho y alto proporcional al símbolo (> 100 mm)", async () => {
    const design: QrDesign = { ...DEFAULT_QR_DESIGN, title_position: "top", title_text: "Escanea para ver la carta" };
    const geometry = buildQrGeometry(URL_CARTA, design, { hasLogo: false });
    const doc = await load(await renderQrPdf(input({ template: "solo-qr", design })));
    const { width, height } = doc.getPages()[0]!.getMediaBox();
    expect(width).toBeCloseTo(QR_PDF_WIDTH_MM * MM_TO_PT, 2);
    expect(height).toBeCloseTo(((QR_PDF_WIDTH_MM * geometry.height) / geometry.width) * MM_TO_PT, 2);
    expect(height).toBeGreaterThan(QR_PDF_WIDTH_MM * MM_TO_PT);
  });
});

/** Operadores del contenido de la página (texto plano, uno por línea). */
function pageOperators(page: PDFPage): string[] {
  const contents = page.node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((ref) => page.doc.context.lookup(ref)) : [contents];
  return streams
    .filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
    .flatMap((stream) => new TextDecoder("latin1").decode(decodePDFRawStream(stream).decode()).split("\n"));
}

describe("renderQrPdf: icono predefinido", () => {
  it("cartela (por defecto) va relleno, sin trazos; un icono de Lucide va con trazo", async () => {
    const cartela = (await load(await renderQrPdf(input({ template: "solo-qr" })))).getPages()[0]!;
    const copa = (await load(await renderQrPdf(input({ template: "solo-qr", design: { ...DEFAULT_QR_DESIGN, icon_preset: "copa" } })))).getPages()[0]!;
    expect(pageOperators(cartela)).not.toContain("S");
    expect(pageOperators(copa).filter((op) => op === "S")).toHaveLength(4);
  });
});

describe("renderQrPdf: plantillas", () => {
  it.each(QR_POSTER_TEMPLATES.map((t) => [t.id, t.widthMm, t.heightMm] as const))(
    "%s tiene la MediaBox exacta en mm del catálogo",
    async (id: QrPosterId, widthMm, heightMm) => {
      const doc = await load(await renderQrPdf(input({ template: id })));
      const { width, height } = doc.getPages()[0]!.getMediaBox();
      expect(doc.getPageCount()).toBe(1);
      expect(width).toBeCloseTo(widthMm * MM_TO_PT, 2);
      expect(height).toBeCloseTo(heightMm * MM_TO_PT, 2);
    },
  );

  it("un diseño complejo con nombre con tildes y emoji genera una página en todas las plantillas", async () => {
    for (const template of ["solo-qr", ...QR_POSTER_IDS] as const) {
      const bytes = await renderQrPdf(
        input({ template, design: COMPLEX, businessName: "Bodegón Ñandú 🍷" }),
      );
      const doc = await load(bytes);
      expect(doc.getPageCount(), template).toBe(1);
      expect(doc.getTitle() ?? "", template).toContain("Bodegón Ñandú");
    }
  });

  it("el título del documento lleva el nombre del local", async () => {
    const doc = await load(await renderQrPdf(input({ template: "cartel-a4", businessName: "Bar Pepe" })));
    expect(doc.getTitle()).toBe("Cartel A4: Bar Pepe");
  });
});

describe("renderQrPdf: logo", () => {
  it("con logo null genera el PDF sin lanzar", async () => {
    const doc = await load(await renderQrPdf(input({ template: "cartel-a4", logo: null, design: { ...DEFAULT_QR_DESIGN, icon: "logo" } })));
    expect(doc.getPageCount()).toBe(1);
  });

  it("con un PNG válido y icono logo genera el PDF con el logo", async () => {
    const logo = await pngLogo();
    const doc = await load(
      await renderQrPdf(input({ template: "cartel-a5", logo, design: { ...DEFAULT_QR_DESIGN, icon: "logo", icon_size: 0.25 } })),
    );
    expect(doc.getPageCount()).toBe(1);
  });

  it("con bytes basura declarados como PNG no lanza y sale sin logo", async () => {
    const garbage: LogoImage = {
      bytes: new Uint8Array([1, 2, 3, 4, 5]),
      type: "image/png",
      dataUri: "data:image/png;base64,AQIDBAU=",
    };
    await expect(renderQrPdf(input({ template: "cartel-a4", logo: garbage, design: { ...DEFAULT_QR_DESIGN, icon: "logo" } }))).resolves.toBeInstanceOf(
      Uint8Array,
    );
    const doc = await load(await renderQrPdf(input({ template: "cartel-a4", logo: garbage })));
    expect(doc.getPageCount()).toBe(1);
  });
});
