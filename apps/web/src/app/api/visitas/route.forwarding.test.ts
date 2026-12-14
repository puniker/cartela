import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * El reenvío real a la API (sin simular `apiFetch`): la API limita a 30 visitas/min por IP del
 * visitante, así que la petición tiene que llevar `X-Client-IP` con la IP del navegador (no la del
 * servidor de Next), además de `X-Internal-Key` y sin `Authorization`.
 */

const { requestHeaders } = vi.hoisted(() => ({ requestHeaders: { current: new Headers() } }));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => requestHeaders.current,
  cookies: async () => ({ get: () => undefined }),
}));

import { POST } from "./route";

const SECRET = "s".repeat(40);
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("API_URL", "http://api.test");
  vi.stubEnv("API_INTERNAL_SECRET", SECRET);
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function visit(headers: Record<string, string>): Promise<Response> {
  const all = { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0 (iPhone)", "Sec-Fetch-Site": "same-origin", ...headers };
  requestHeaders.current = new Headers(all);
  return POST(
    new Request("http://localhost/api/visitas", {
      method: "POST",
      headers: all,
      body: JSON.stringify({ slug: "bar-pepe", source: "qr", device_language: "fr-FR" }),
    }),
  );
}

describe("POST /api/visitas → API", () => {
  it("reenvía con X-Internal-Key, la IP del visitante y sin sesión", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const response = await visit({ "X-Forwarded-For": "203.0.113.7, 10.0.0.1" });
    expect(response.status).toBe(204);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://api.test/v1/public/menus/bar-pepe/visits");
    const headers = init?.headers as Record<string, string>;
    expect(init?.method).toBe("POST");
    expect(headers["X-Internal-Key"]).toBe(SECRET);
    expect(headers["X-Client-IP"]).toBe("203.0.113.7");
    expect(headers.Authorization).toBeUndefined();
    expect(JSON.parse(init?.body as string)).toEqual({ source: "qr", device_language: "fr" });
  });

  it("si la API responde 429 (cuota del visitante), la web responde 204", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: { code: "rate_limited", message: "Demasiadas peticiones" } }, { status: 429 }),
    );
    const response = await visit({ "X-Forwarded-For": "203.0.113.7" });
    expect(response.status).toBe(204);
  });
});
