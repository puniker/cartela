import { DEFAULT_QR_DESIGN, type QrDesign } from "@cartela/shared/qr";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { requireCurrentBusiness } from "@/lib/auth/session";
import { getQrDesign } from "@/lib/qr-design/api";
import { fetchBusinessLogo, toRasterLogo, type LogoImage } from "@/lib/qr-design/logo";
import { renderQrPng } from "@/lib/qr-design/png";
import { renderQrSvg } from "@/lib/qr-design/render-svg";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireCurrentBusiness: vi.fn() }));
vi.mock("@/lib/qr-design/api", () => ({ getQrDesign: vi.fn(), putQrDesign: vi.fn() }));
vi.mock("@/lib/qr-design/logo", () => ({
  fetchBusinessLogo: vi.fn(async () => null),
  toRasterLogo: vi.fn(async (logo: LogoImage) => logo),
}));
vi.mock("@/lib/qr-design/png", () => ({
  renderQrPng: vi.fn(async () => ({ png: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) })),
}));

import { GET } from "./route";

const BID = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
// El QR codifica la URL pública con `#qr` (contador de visitas, specs/visitas §3).
const URL_CARTA = "https://carta.example.test/c/bar-pepe#qr";
const LABEL = "Código QR que abre la carta de Bar Pepe";
const SAVED: QrDesign = {
  ...DEFAULT_QR_DESIGN,
  foreground: "#123456",
  module_style: "dots",
  title_text: "Hola",
  title_position: "top",
};
const PNG_HREF = "data:image/png;base64,iVBORw0KGgo=";
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const SECURITY_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

async function download(query: string): Promise<Response> {
  return GET(new Request(`http://localhost/panel/qr/descargar?${query}`));
}

function expectSecurityHeaders(response: Response) {
  expect(response.headers.get("Cache-Control")).toBe(SECURITY_HEADERS["Cache-Control"]);
  expect(response.headers.get("X-Content-Type-Options")).toBe(SECURITY_HEADERS["X-Content-Type-Options"]);
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://carta.example.test");
  vi.mocked(requireCurrentBusiness).mockResolvedValue({
    business: { id: BID, slug: "bar-pepe", name: "Bar Pepe", logo_path: null },
    role: "admin",
    isAdmin: true,
    user: { id: "u-1", email: "admin@example.test", display_name: "Admin" },
    memberships: [],
  } as unknown as Awaited<ReturnType<typeof requireCurrentBusiness>>);
  vi.mocked(getQrDesign).mockResolvedValue({ design: SAVED, updated_at: "2026-12-11T10:00:00.000Z" });
  vi.mocked(fetchBusinessLogo).mockResolvedValue(null);
  vi.mocked(toRasterLogo).mockImplementation(async (logo) => logo);
  vi.mocked(renderQrPng).mockResolvedValue({ png: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), width: 2048, height: 2048 });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("parámetros no válidos", () => {
  it.each([
    ["sin formato", ""],
    ["formato gif", "formato=gif"],
    ["PNG con plantilla", "formato=png&plantilla=cartel-a4"],
    ["plantilla que no existe", "formato=pdf&plantilla=nope"],
  ])("%s → 400 en texto plano, con cabeceras de seguridad y en castellano", async (_label, query) => {
    const response = await download(query);
    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toMatch(/^text\/plain/);
    expectSecurityHeaders(response);
    const body = await response.text();
    expect(body.trim().length).toBeGreaterThan(0);
    expect(body).toMatch(/[a-záéíóúñ]/i);
  });

  it("se valida antes de leer el diseño", async () => {
    await download("formato=gif");
    expect(getQrDesign).not.toHaveBeenCalled();
  });

  it("consulta el diseño del negocio actual", async () => {
    await download("formato=svg");
    expect(getQrDesign).toHaveBeenCalledWith(BID);
  });
});

describe("SVG", () => {
  it("200 con el tipo, el nombre de fichero y las cabeceras de seguridad", async () => {
    const response = await download("formato=svg");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/svg+xml; charset=utf-8");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="qr-carta-bar-pepe.svg"');
    expectSecurityHeaders(response);
  });

  it("el cuerpo es el SVG del diseño guardado (no el de por defecto)", async () => {
    const response = await download("formato=svg");
    const body = await response.text();
    const expected = renderQrSvg({ url: URL_CARTA, design: SAVED, logo: null, label: LABEL }).svg;
    expect(body).toBe(expected);
    expect(body).toContain("#123456");
    expect(body).toContain("Hola");
  });
});

describe("PNG", () => {
  it("200 image/png con nombre .png y el diseño guardado", async () => {
    const response = await download("formato=png");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="qr-carta-bar-pepe.png"');
    expectSecurityHeaders(response);
    expect(renderQrPng).toHaveBeenCalledWith({ url: URL_CARTA, design: SAVED, logoDataUri: null });
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
  });
});

describe("PDF", () => {
  it("solo-qr: 200 application/pdf y página de 100 mm de ancho", async () => {
    const response = await download("formato=pdf");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="qr-carta-bar-pepe.pdf"');
    expectSecurityHeaders(response);
    const doc = await PDFDocument.load(new Uint8Array(await response.arrayBuffer()));
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getPages()[0]!.getMediaBox().width).toBeCloseTo((100 * 72) / 25.4, 2);
  });

  it("plantilla cartel-a5: 200 con 148 × 210 mm y nombre con la plantilla", async () => {
    const response = await download("formato=pdf&plantilla=cartel-a5");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="qr-carta-bar-pepe-cartel-a5.pdf"');
    const doc = await PDFDocument.load(new Uint8Array(await response.arrayBuffer()));
    const { width, height } = doc.getPages()[0]!.getMediaBox();
    expect(width).toBeCloseTo((148 * 72) / 25.4, 2);
    expect(height).toBeCloseTo((210 * 72) / 25.4, 2);
  });
});

describe("errores de lectura y generación", () => {
  it("si falla la lectura del diseño → 502 con cabeceras de seguridad", async () => {
    vi.mocked(getQrDesign).mockRejectedValueOnce(new Error("API caída"));
    const response = await download("formato=svg");
    expect(response.status).toBe(502);
    expect(response.headers.get("Content-Type")).toMatch(/^text\/plain/);
    expectSecurityHeaders(response);
    expect(await response.text()).toMatch(/diseño/);
  });

  it("si falla el PNG → 500 con mensaje en castellano", async () => {
    vi.mocked(renderQrPng).mockRejectedValueOnce(new Error("resvg"));
    const response = await download("formato=png");
    expect(response.status).toBe(500);
    expectSecurityHeaders(response);
    expect(await response.text()).toMatch(/No se ha podido generar/);
  });
});

describe("logo", () => {
  const LOGO: LogoImage = {
    bytes: PNG_BYTES,
    type: "image/png",
    dataUri: PNG_HREF,
  };

  it("icono logo con logo: el SVG incluye la imagen incrustada", async () => {
    vi.mocked(getQrDesign).mockResolvedValueOnce({ design: { ...SAVED, icon: "logo" }, updated_at: null });
    vi.mocked(fetchBusinessLogo).mockResolvedValueOnce(LOGO);
    const response = await download("formato=svg");
    const body = await response.text();
    expect(body).toContain('<image href="data:image/png;base64,');
  });

  it("solo-qr con icono ninguno no descarga el logo (ni para SVG, PNG o PDF)", async () => {
    await download("formato=svg");
    await download("formato=png");
    await download("formato=pdf");
    expect(fetchBusinessLogo).not.toHaveBeenCalled();
  });

  it("pegatinas con icono ninguno no descarga el logo", async () => {
    const response = await download("formato=pdf&plantilla=pegatinas");
    expect(response.status).toBe(200);
    expect(fetchBusinessLogo).not.toHaveBeenCalled();
  });
});
