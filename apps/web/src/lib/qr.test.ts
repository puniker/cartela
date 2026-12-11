import { afterEach, describe, expect, it, vi } from "vitest";

import { getMenuPublicUrl, shortMenuUrl } from "./qr";
import { QR_PNG_SIZE } from "./qr-design/download";
import { QR_OPTIONS } from "./qr-design/matrix";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getMenuPublicUrl", () => {
  it("construye ${NEXT_PUBLIC_SITE_URL}/c/<slug>", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://carta.example.test");
    expect(getMenuPublicUrl("bar-pepe")).toBe("https://carta.example.test/c/bar-pepe");
  });

  it("no añade barra doble si NEXT_PUBLIC_SITE_URL acaba en /", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://carta.example.test/");
    expect(getMenuPublicUrl("bar-pepe")).toBe("https://carta.example.test/c/bar-pepe");
  });

  it("sin NEXT_PUBLIC_SITE_URL ni VERCEL_URL usa localhost:3000", () => {
    const saved = { site: process.env.NEXT_PUBLIC_SITE_URL, vercel: process.env.VERCEL_URL };
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_URL;
    try {
      expect(getMenuPublicUrl("bar-pepe")).toBe("http://localhost:3000/c/bar-pepe");
    } finally {
      if (saved.site !== undefined) process.env.NEXT_PUBLIC_SITE_URL = saved.site;
      if (saved.vercel !== undefined) process.env.VERCEL_URL = saved.vercel;
    }
  });
});

describe("shortMenuUrl", () => {
  it("quita el protocolo y la barra final", () => {
    expect(shortMenuUrl("https://cartela.app/c/bar-pepe/")).toBe("cartela.app/c/bar-pepe");
  });
});

describe("QR_PNG_SIZE", () => {
  it("la descarga PNG mide al menos 2048 px", () => {
    expect(QR_PNG_SIZE).toBeGreaterThanOrEqual(2048);
  });
});

describe("QR_OPTIONS", () => {
  it("usa corrección de errores M o Q (contrato §3.4)", () => {
    expect(["M", "Q"]).toContain(QR_OPTIONS.errorCorrectionLevel);
  });

  it("negro sobre blanco con margen de quiet zone", () => {
    expect(QR_OPTIONS.color).toEqual({ dark: "#000000", light: "#FFFFFF" });
    expect(QR_OPTIONS.margin).toBeGreaterThan(0);
  });
});
