import { beforeEach, describe, expect, it, vi } from "vitest";

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/api/server", () => ({ apiFetch }));

import { POST } from "./route";

const BROWSER_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

function call(body: unknown, headers: Record<string, string> = {}, raw = false): Promise<Response> {
  return POST(
    new Request("http://localhost/api/visitas", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": BROWSER_UA, "Sec-Fetch-Site": "same-origin", ...headers },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  apiFetch.mockReset();
  apiFetch.mockResolvedValue(undefined);
});

describe("POST /api/visitas", () => {
  it("reenvía la visita a la API sin sesión y responde 204", async () => {
    const response = await call({ slug: "bar-pepe", source: "qr", device_language: "en-GB" });
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(apiFetch).toHaveBeenCalledWith("/v1/public/menus/bar-pepe/visits", {
      method: "POST",
      body: { source: "qr", device_language: "en" },
      token: null,
      timeoutMs: 3000,
    });
  });

  it("normaliza el slug y acepta un idioma desconocido como null", async () => {
    await call({ slug: "Bar-Pepe", source: "link", device_language: "x-klingon-raro" });
    expect(apiFetch).toHaveBeenCalledWith(
      "/v1/public/menus/bar-pepe/visits",
      expect.objectContaining({ body: { source: "link", device_language: null } }),
    );
  });

  it("descarta (204 sin llamar a la API) si trae la cookie de sesión del panel", async () => {
    const response = await call({ slug: "bar-pepe", source: "link" }, { Cookie: "carta_lang=en; cartela_sesion=abc" });
    expect(response.status).toBe(204);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("no confunde otras cookies con la de sesión", async () => {
    await call({ slug: "bar-pepe", source: "link" }, { Cookie: "carta_lang=en; cartela_sesion_x=1" });
    expect(apiFetch).toHaveBeenCalledOnce();
  });

  it.each([
    "Googlebot/2.1 (+http://www.google.com/bot.html)",
    "facebookexternalhit/1.1",
    "WhatsApp/2.23.20.0",
    "Mozilla/5.0 (compatible; bingpreview/2.0)",
    "Slurp",
  ])("descarta el user agent de robot %s", async (ua) => {
    const response = await call({ slug: "bar-pepe", source: "qr" }, { "User-Agent": ua });
    expect(response.status).toBe(204);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("descarta las peticiones de otro sitio", async () => {
    await call({ slug: "bar-pepe", source: "qr" }, { "Sec-Fetch-Site": "cross-site" });
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it.each([
    ["JSON no válido", "{", true],
    ["sin slug", { source: "qr" }, false],
    ["slug no válido", { slug: "../admin", source: "qr" }, false],
    ["origen desconocido", { slug: "bar-pepe", source: "email" }, false],
    ["cuerpo demasiado grande", { slug: "bar-pepe", source: "qr", relleno: "x".repeat(2000) }, false],
  ])("con %s responde 204 sin llamar a la API", async (_label, body, raw) => {
    const response = await call(body, {}, raw);
    expect(response.status).toBe(204);
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("si la API falla (404 de carta oculta, red…) responde 204 igualmente", async () => {
    apiFetch.mockRejectedValueOnce(Object.assign(new Error("not_found"), { status: 404 }));
    const response = await call({ slug: "bar-pepe", source: "qr" });
    expect(response.status).toBe(204);
  });
});
