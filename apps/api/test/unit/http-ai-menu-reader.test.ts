import { describe, expect, it, vi } from "vitest";

import { AiMenuReaderError } from "../../src/application/ports";
import { DisabledAiMenuReader, HttpAiMenuReader } from "../../src/infrastructure/ai/http-ai-menu-reader";
import { IMAGE_BYTES } from "../helpers/test-app";

const menu = { language: "es", categories: [{ name: "A", dishes: [{ name: "X" }] }] };

function okResponse(content: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
}

function reader(fetchFn: typeof fetch, timeoutMs?: number) {
  return new HttpAiMenuReader({
    baseUrl: "https://ai.example.test/v1/",
    apiKey: "clave-de-prueba",
    model: "chat",
    fetch: fetchFn,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  });
}

describe("HttpAiMenuReader (fetch simulado)", () => {
  it("llama a /chat/completions con Bearer, modelo e imágenes como data: URL en base64", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => okResponse(JSON.stringify(menu)));
    const result = await reader(fetchFn).readMenu([
      { bytes: IMAGE_BYTES.png, contentType: "image/png" },
      { bytes: IMAGE_BYTES.jpeg, contentType: "image/jpeg" },
    ]);
    expect(result).toEqual(menu);

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe("https://ai.example.test/v1/chat/completions");
    expect(init!.method).toBe("POST");
    expect((init!.headers as Record<string, string>).authorization).toBe("Bearer clave-de-prueba");
    const body = JSON.parse(init!.body as string) as {
      model: string;
      messages: Array<{ role: string; content: unknown }>;
    };
    expect(body.model).toBe("chat");
    const user = body.messages.find((message) => message.role === "user")!.content as Array<{
      type: string;
      image_url?: { url: string };
    }>;
    const urls = user.filter((part) => part.type === "image_url").map((part) => part.image_url!.url);
    expect(urls).toEqual([
      `data:image/png;base64,${IMAGE_BYTES.png.toString("base64")}`,
      `data:image/jpeg;base64,${IMAGE_BYTES.jpeg.toString("base64")}`,
    ]);
  });

  it("acepta el JSON dentro de un bloque ```json", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => okResponse("```json\n" + JSON.stringify(menu) + "\n```"));
    await expect(reader(fetchFn).readMenu([{ bytes: IMAGE_BYTES.png, contentType: "image/png" }])).resolves.toEqual(menu);
  });

  it.each([
    ["respuesta no 2xx", async () => new Response("{}", { status: 500 })],
    ["contenido que no es JSON", async () => okResponse("hola")],
    ["sin contenido", async () => new Response(JSON.stringify({ choices: [] }), { status: 200 })],
    [
      "fallo de red",
      async () => {
        throw new TypeError("fetch failed");
      },
    ],
  ])("%s → AiMenuReaderError", async (_name, impl) => {
    const fetchFn = vi.fn<typeof fetch>(impl);
    await expect(reader(fetchFn).readMenu([{ bytes: IMAGE_BYTES.png, contentType: "image/png" }])).rejects.toBeInstanceOf(
      AiMenuReaderError,
    );
  });

  it("aborta y falla cuando se supera el tiempo máximo", async () => {
    const fetchFn = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init!.signal!.addEventListener("abort", () => reject(new DOMException("abortado", "AbortError")));
        }),
    );
    await expect(reader(fetchFn, 20).readMenu([{ bytes: IMAGE_BYTES.png, contentType: "image/png" }])).rejects.toThrow(
      "tardó demasiado",
    );
  });

  it("sin configurar siempre falla con AiMenuReaderError", async () => {
    await expect(new DisabledAiMenuReader().readMenu()).rejects.toBeInstanceOf(AiMenuReaderError);
  });
});
