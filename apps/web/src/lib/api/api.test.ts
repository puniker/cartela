import { afterEach, describe, expect, it, vi } from "vitest";

import { SESSION_MAX_AGE_SECONDS } from "@/lib/cookies";
import { validateUploadRequest } from "@/lib/uploads/validation";

import { clientIpFrom } from "./client-ip";
import { getDishImageUrl, getFileUrl, getLogoUrl, maxImageMegabytes, validateImageFile } from "./files";
import { clearAuthCookies, sessionMaxAge, setSessionCookie, type CookieWriter } from "./session-cookie";

const BID = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
const DID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getFileUrl", () => {
  it("construye ${NEXT_PUBLIC_API_PUBLIC_URL}/files/<clave> codificando cada segmento", () => {
    vi.stubEnv("NEXT_PUBLIC_API_PUBLIC_URL", "https://api.ejemplo.es/");
    expect(getLogoUrl(`logos/${BID}/logo 1.png`)).toBe(`https://api.ejemplo.es/files/logos/${BID}/logo%201.png`);
    expect(getDishImageUrl(`dish-images/${BID}/${DID}/foto.jpg`)).toBe(
      `https://api.ejemplo.es/files/dish-images/${BID}/${DID}/foto.jpg`,
    );
  });

  it("respeta un prefijo de ruta en la URL pública", () => {
    vi.stubEnv("NEXT_PUBLIC_API_PUBLIC_URL", "https://nas.ejemplo.es/api");
    expect(getFileUrl("logos/a/b.png")).toBe("https://nas.ejemplo.es/api/files/logos/a/b.png");
  });

  it("sin clave o sin URL configurada → null", () => {
    vi.stubEnv("NEXT_PUBLIC_API_PUBLIC_URL", "https://api.ejemplo.es");
    expect(getFileUrl(null)).toBeNull();
    expect(getFileUrl("")).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_API_PUBLIC_URL", "");
    expect(getFileUrl("logos/a/b.png")).toBeNull();
  });
});

describe("validateImageFile", () => {
  it("acepta PNG, JPEG y WebP dentro del límite de cada tipo", () => {
    expect(validateImageFile({ type: "image/png", size: 1000 }, "logo")).toEqual({ ok: true, type: "image/png" });
    expect(validateImageFile({ type: "image/webp", size: 5 * 1024 * 1024 }, "dish_image").ok).toBe(true);
  });

  it("rechaza SVG, ficheros vacíos y los que superan 2 MB (logo) o 5 MB (foto)", () => {
    expect(validateImageFile({ type: "image/svg+xml", size: 10 }, "logo").ok).toBe(false);
    expect(validateImageFile({ type: "image/png", size: 0 }, "logo").ok).toBe(false);
    expect(validateImageFile({ type: "image/png", size: 2 * 1024 * 1024 + 1 }, "logo")).toEqual({
      ok: false,
      error: "La imagen pesa demasiado. Máximo 2 MB.",
    });
    expect(validateImageFile({ type: "image/jpeg", size: 5 * 1024 * 1024 + 1 }, "dish_image").ok).toBe(false);
  });

  it("megas para los textos de ayuda", () => {
    expect(maxImageMegabytes("logo")).toBe(2);
    expect(maxImageMegabytes("dish_image")).toBe(5);
  });
});

describe("validateUploadRequest", () => {
  it("logo y foto de plato válidos (el id sale en minúsculas)", () => {
    expect(validateUploadRequest({ kind: "logo", contentType: "image/png", size: 10 })).toEqual({
      ok: true,
      data: { kind: "logo", contentType: "image/png", size: 10 },
    });
    expect(
      validateUploadRequest({ kind: "dish_image", dishId: DID.toUpperCase(), contentType: "image/jpeg", size: 10 }),
    ).toEqual({ ok: true, data: { kind: "dish_image", dishId: DID, contentType: "image/jpeg", size: 10 } });
  });

  it("mismos códigos que uploadTicketRequestSchema", () => {
    expect(validateUploadRequest({ kind: "logo", contentType: "image/svg+xml", size: 10 })).toEqual({
      ok: false,
      code: "invalid_image_type",
    });
    expect(validateUploadRequest({ kind: "logo", contentType: "image/png", size: 2_097_153 })).toEqual({
      ok: false,
      code: "image_too_large",
    });
    expect(validateUploadRequest({ kind: "dish_image", contentType: "image/png", size: 10 })).toEqual({
      ok: false,
      code: "dish_not_found",
    });
    expect(validateUploadRequest({ kind: "logo", contentType: "image/png", size: 0 })).toEqual({
      ok: false,
      code: "validation_failed",
    });
    expect(validateUploadRequest({ kind: "pdf", contentType: "image/png", size: 10 })).toEqual({
      ok: false,
      code: "validation_failed",
    });
    expect(validateUploadRequest(null)).toEqual({ ok: false, code: "validation_failed" });
  });
});

describe("cookie de sesión", () => {
  const now = Date.parse("2026-12-11T10:00:00.000Z");

  it("dura hasta expires_at, con un máximo de 30 días", () => {
    expect(sessionMaxAge("2026-12-12T10:00:00.000Z", now)).toBe(86_400);
    expect(sessionMaxAge("2027-06-01T00:00:00.000Z", now)).toBe(SESSION_MAX_AGE_SECONDS);
    expect(sessionMaxAge("2026-12-10T10:00:00.000Z", now)).toBe(0);
    expect(sessionMaxAge("no-es-fecha", now)).toBe(SESSION_MAX_AGE_SECONDS);
    expect(sessionMaxAge(null, now)).toBe(SESSION_MAX_AGE_SECONDS);
  });

  it("httpOnly, SameSite=Lax, path / y el token tal cual", () => {
    const set = vi.fn();
    const store: CookieWriter = { set, delete: vi.fn() };
    setSessionCookie(store, { token: "tok", expires_at: new Date(Date.now() + 3600_000).toISOString() });
    expect(set).toHaveBeenCalledWith(
      "cartela_sesion",
      "tok",
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" }),
    );
  });

  it("al cerrar sesión borra sesión, negocio actual y cookies técnicas", () => {
    const remove = vi.fn();
    clearAuthCookies({ set: vi.fn(), delete: remove });
    expect(remove.mock.calls.map(([name]) => name).sort()).toEqual(
      ["cartela_oauth_state", "cartela_reset", "cartela_sesion", "negocio_actual"].sort(),
    );
  });
});

describe("clientIpFrom", () => {
  const headers = (values: Record<string, string>) => new Headers(values);

  it("primer valor de x-forwarded-for o x-real-ip", () => {
    expect(clientIpFrom(headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIpFrom(headers({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1");
  });

  it("sin cabeceras o con basura → null", () => {
    expect(clientIpFrom(headers({}))).toBeNull();
    expect(clientIpFrom(headers({ "x-forwarded-for": "<script>" }))).toBeNull();
  });
});
