import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { revalidateTag, after } = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  after: vi.fn<(task: () => Promise<void>) => void>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidateTag, updateTag: vi.fn() }));
vi.mock("next/server", () => ({ after }));

import { POST } from "./route";

const SECRET = "s".repeat(40);
const ID = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
const ID2 = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

function call(body: unknown, key: string | null = SECRET, raw = false): Promise<Response> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (key !== null) headers.set("X-Internal-Key", key);
  return POST(
    new Request("http://localhost/api/revalidate", {
      method: "POST",
      headers,
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  vi.stubEnv("API_URL", "http://api.test");
  vi.stubEnv("API_INTERNAL_SECRET", SECRET);
  revalidateTag.mockClear();
  after.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/revalidate (webhook de la API)", () => {
  it("con la clave interna y ids válidos revalida menu:<id> de cada negocio y responde 204", async () => {
    const response = await call({ business_ids: [ID, ID2.toUpperCase(), ID] });
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    // Sin duplicados y en minúsculas (el esquema normaliza los UUID).
    expect(revalidateTag.mock.calls).toEqual([
      [`menu:${ID}`, { expire: 0 }],
      [`menu:${ID2}`, { expire: 0 }],
    ]);
    // Segunda invalidación diferida (render que se solape con el cambio).
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("la segunda invalidación de after() vuelve a expirar las mismas etiquetas", async () => {
    vi.useFakeTimers();
    try {
      await call({ business_ids: [ID] });
      const task = after.mock.calls[0]![0];
      revalidateTag.mockClear();
      const done = task();
      await vi.runAllTimersAsync();
      await done;
      expect(revalidateTag.mock.calls).toEqual([[`menu:${ID}`, { expire: 0 }]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ["sin cabecera", null],
    ["con otra clave", "otra-clave"],
    ["con la clave casi igual", `${SECRET}x`],
    ["vacía", ""],
  ])("401 %s, sin revalidar nada", async (_label, key) => {
    const response = await call({ business_ids: [ID] }, key);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: { code: "forbidden_client", message: expect.any(String) } });
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
  });

  it("401 si la web no tiene API_INTERNAL_SECRET configurado", async () => {
    vi.stubEnv("API_INTERNAL_SECRET", "");
    const response = await call({ business_ids: [ID] }, "");
    expect(response.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it.each([
    ["JSON no válido", "{no es json", true],
    ["sin business_ids", {}, false],
    ["lista vacía", { business_ids: [] }, false],
    ["id que no es UUID", { business_ids: ["b1"] }, false],
    ["más de 100 ids", { business_ids: Array.from({ length: 101 }, () => ID) }, false],
    ["business_ids no es lista", { business_ids: ID }, false],
  ])("400 con %s, sin revalidar nada", async (_label, body, raw) => {
    const response = await call(body, SECRET, raw);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: { code: "validation_failed", message: expect.any(String) } });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("100 ids es el máximo permitido", async () => {
    const response = await call({ business_ids: Array.from({ length: 100 }, () => ID) });
    expect(response.status).toBe(204);
  });
});
