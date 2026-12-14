import { describe, expect, it } from "vitest";

import {
  parseQrDownloadParams,
  QR_DOWNLOAD_PATH,
  QR_PDF_WIDTH_MM,
  QR_PNG_SIZE,
  qrDownloadFilename,
  qrDownloadHref,
  type QrDownloadFormat,
  type QrDownloadTemplate,
} from "./download";
import { QR_POSTER_IDS } from "./posters";

const parse = (query: string) => parseQrDownloadParams(new URLSearchParams(query));

describe("parseQrDownloadParams: válidos", () => {
  it.each(["png", "svg", "pdf"])("formato=%s sin plantilla es solo-qr", (format) => {
    expect(parse(`formato=${format}`)).toEqual({ ok: true, format, template: "solo-qr" });
  });

  it.each(QR_POSTER_IDS)("formato=pdf&plantilla=%s es válido", (id) => {
    expect(parse(`formato=pdf&plantilla=${id}`)).toEqual({ ok: true, format: "pdf", template: id });
  });

  it("formato=png&plantilla=solo-qr es válido", () => {
    expect(parse("formato=png&plantilla=solo-qr")).toEqual({ ok: true, format: "png", template: "solo-qr" });
  });
});

describe("parseQrDownloadParams: inválidos", () => {
  it.each([
    ["sin formato", ""],
    ["formato desconocido", "formato=jpg"],
    ["formato en mayúsculas", "formato=PDF"],
    ["plantilla que no existe", "formato=pdf&plantilla=cartel-a3"],
    ["PNG con plantilla", "formato=png&plantilla=cartel-a4"],
    ["SVG con plantilla", "formato=svg&plantilla=pegatinas"],
    ["plantilla vacía", "formato=pdf&plantilla="],
  ])("%s → ok: false con mensaje en castellano", (_label, query) => {
    const result = parse(query);
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("debería ser inválido");
    expect(result.error.trim().length).toBeGreaterThan(0);
    expect(result.error).toMatch(/[a-záéíóúñ]/i);
  });
});

describe("qrDownloadHref", () => {
  it("png sin plantilla → ?formato=png", () => {
    expect(qrDownloadHref("png")).toBe("/panel/qr/descargar?formato=png");
    expect(qrDownloadHref("png")).toBe(`${QR_DOWNLOAD_PATH}?formato=png`);
  });

  it("pdf con solo-qr no lleva plantilla", () => {
    expect(qrDownloadHref("pdf", "solo-qr")).toBe("/panel/qr/descargar?formato=pdf");
  });

  it("pdf con cartel-a4 → ?formato=pdf&plantilla=cartel-a4", () => {
    expect(qrDownloadHref("pdf", "cartel-a4")).toBe("/panel/qr/descargar?formato=pdf&plantilla=cartel-a4");
  });

  it("ida y vuelta: el enlace se parsea de vuelta al mismo formato y plantilla", () => {
    const formats: QrDownloadFormat[] = ["png", "svg", "pdf"];
    const combos: [QrDownloadFormat, QrDownloadTemplate][] = [];
    for (const format of formats) combos.push([format, "solo-qr"]);
    for (const id of QR_POSTER_IDS) combos.push(["pdf", id]);
    for (const [format, template] of combos) {
      const href = qrDownloadHref(format, template);
      const parsed = parseQrDownloadParams(new URL(href, "http://x").searchParams);
      expect(parsed, href).toEqual({ ok: true, format, template });
    }
  });
});

describe("qrDownloadFilename", () => {
  it("png del solo QR → qr-carta-bar-pepe.png", () => {
    expect(qrDownloadFilename("bar-pepe", "png", "solo-qr")).toBe("qr-carta-bar-pepe.png");
  });

  it("pdf de plantilla → qr-carta-bar-pepe-cartel-a4.pdf", () => {
    expect(qrDownloadFilename("bar-pepe", "pdf", "cartel-a4")).toBe("qr-carta-bar-pepe-cartel-a4.pdf");
  });

  it("un slug con caracteres raros solo conserva [a-z0-9-]", () => {
    const name = qrDownloadFilename('bar"pepe/../x', "svg", "solo-qr");
    expect(name).toBe("qr-carta-barpepex.svg");
    expect(name).not.toContain('"');
    expect(name).not.toContain("/");
    expect(name).not.toContain("..");
  });

  it("un slug vacío usa «local»", () => {
    expect(qrDownloadFilename("", "svg", "solo-qr")).toBe("qr-carta-local.svg");
  });

  it("nunca produce un nombre con caracteres fuera de [a-z0-9-.]", () => {
    for (const slug of ["bar-pepe", 'a"b', "a/b\\c", "x y z", "ñandú", "../../etc"]) {
      expect(qrDownloadFilename(slug, "pdf", "pegatinas")).toMatch(/^qr-carta-[a-z0-9-]*-pegatinas\.pdf$|^qr-carta-local-pegatinas\.pdf$/);
    }
  });
});

describe("constantes de descarga", () => {
  it("el PNG mide al menos 2048 px de ancho", () => {
    expect(QR_PNG_SIZE).toBeGreaterThanOrEqual(2048);
  });

  it("el PDF de solo-qr mide 100 mm de ancho", () => {
    expect(QR_PDF_WIDTH_MM).toBe(100);
  });
});
