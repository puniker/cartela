import { describe, expect, it } from "vitest";

import { WebhookPublicMenuCache } from "../../src/infrastructure/web/webhook-public-menu-cache";

const WEBHOOK_URL = "https://web.example.test/api/revalidate";
const SECRET = "s".repeat(40);

type Call = { url: string; init: RequestInit };

function fakeFetch(statuses: number[] = []) {
  const calls: Call[] = [];
  const fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(null, { status: statuses[calls.length - 1] ?? 204 });
  }) as typeof globalThis.fetch;
  return { calls, fetch };
}

const id = (n: number) => `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;

describe("WebhookPublicMenuCache", () => {
  it("POST con X-Internal-Key y { business_ids }", async () => {
    const { calls, fetch } = fakeFetch();
    await new WebhookPublicMenuCache({ url: WEBHOOK_URL, internalSecret: SECRET, fetch }).revalidate([id(1), id(2)]);

    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.url).toBe(WEBHOOK_URL);
    expect(call?.init.method).toBe("POST");
    expect(call?.init.headers).toEqual({ "content-type": "application/json", "x-internal-key": SECRET });
    expect(JSON.parse(String(call?.init.body))).toEqual({ business_ids: [id(1), id(2)] });
    expect(call?.init.signal).toBeInstanceOf(AbortSignal);
  });

  it("trocea en lotes de 100", async () => {
    const { calls, fetch } = fakeFetch();
    const ids = Array.from({ length: 250 }, (_, index) => id(index + 1));
    await new WebhookPublicMenuCache({ url: WEBHOOK_URL, internalSecret: SECRET, fetch }).revalidate(ids);
    expect(calls.map((call) => (JSON.parse(String(call.init.body)) as { business_ids: string[] }).business_ids.length)).toEqual([
      100, 100, 50,
    ]);
  });

  it("una respuesta que no es 2xx o un fallo de red lanzan error", async () => {
    const { fetch } = fakeFetch([500]);
    await expect(new WebhookPublicMenuCache({ url: WEBHOOK_URL, internalSecret: SECRET, fetch }).revalidate([id(1)])).rejects.toThrow(
      "500",
    );

    const failing = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof globalThis.fetch;
    await expect(
      new WebhookPublicMenuCache({ url: WEBHOOK_URL, internalSecret: SECRET, fetch: failing }).revalidate([id(1)]),
    ).rejects.toThrow("fetch failed");
  });
});
