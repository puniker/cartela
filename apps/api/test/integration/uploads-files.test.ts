import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  API_PUBLIC_URL,
  IMAGE_BYTES,
  WEB_BASE_URL,
  call,
  createBusiness,
  createCategory,
  createDish,
  createTestApp,
  errorCode,
  registerUser,
  type TestApp,
} from "../helpers/test-app";

type Ticket = { upload_url: string; path: string; expires_at: string; max_bytes: number };

describe("subidas con ticket y /files", () => {
  let t: TestApp;
  let token: string;
  let businessId: string;
  let dishId: string;

  async function ticket(body: Record<string, unknown>): Promise<Ticket> {
    const response = await call(t, "POST", `/v1/businesses/${businessId}/uploads`, { token, body });
    if (response.statusCode !== 201) throw new Error(`${response.statusCode} ${response.body}`);
    return response.json() as Ticket;
  }

  function put(uploadUrl: string, payload: Buffer, contentType = "image/png", origin?: string) {
    return t.app.inject({
      method: "PUT",
      url: new URL(uploadUrl).pathname,
      headers: { "content-type": contentType, ...(origin ? { origin } : {}) },
      payload,
    });
  }

  beforeAll(async () => {
    t = await createTestApp();
    token = (await registerUser(t, "subidas@example.test")).token;
    businessId = (await createBusiness(t, token, "bar-subidas")).id;
    const category = await createCategory(t, token, businessId, "Raciones");
    dishId = await createDish(t, token, businessId, category, "Pulpo");
  });

  afterAll(async () => {
    await t.close();
  });

  describe("ticket", () => {
    it("logo: clave generada por la API, URL absoluta con API_PUBLIC_URL, 10 min, 2 MB", async () => {
      const response = await ticket({ kind: "logo", content_type: "image/webp", size: 1000 });
      expect(response.path).toMatch(new RegExp(`^logos/${businessId}/logo-\\d+-[A-Za-z0-9_-]+\\.webp$`));
      expect(response.upload_url).toMatch(new RegExp(`^${API_PUBLIC_URL}/v1/uploads/[A-Za-z0-9_-]{43}$`));
      expect(response.expires_at).toBe("2026-12-11T10:10:00.000Z");
      expect(response.max_bytes).toBe(2 * 1024 * 1024);
      const stored = t.sqlite.prepare("SELECT token_hash FROM upload_tickets WHERE storage_key = ?").get(response.path) as {
        token_hash: string;
      };
      expect(stored.token_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(response.upload_url).not.toContain(stored.token_hash);
    });

    it("foto: en la carpeta del plato, 5 MB", async () => {
      const response = await ticket({ kind: "dish_image", dish_id: dishId, content_type: "image/jpeg", size: 1000 });
      expect(response.path).toMatch(new RegExp(`^dish-images/${businessId}/${dishId}/foto-\\d+-[A-Za-z0-9_-]+\\.jpg$`));
      expect(response.max_bytes).toBe(5 * 1024 * 1024);
    });

    it.each([
      [{ kind: "logo", content_type: "image/svg+xml", size: 10 }, "invalid_image_type", 415],
      [{ kind: "logo", content_type: "text/html", size: 10 }, "invalid_image_type", 415],
      [{ kind: "logo", content_type: "image/png", size: 2 * 1024 * 1024 + 1 }, "image_too_large", 413],
      [{ kind: "dish_image", dish_id: "00000000-0000-4000-8000-00000000dead", content_type: "image/png", size: 10 }, "dish_not_found", 404],
      // Sin `dish_id`: el esquema de shared usa `dish_not_found` para un id ausente o mal formado.
      [{ kind: "dish_image", content_type: "image/png", size: 10 }, "dish_not_found", 404],
      [{ kind: "otro", content_type: "image/png", size: 10 }, "validation_failed", 400],
    ])("%j → %s", async (body, code, status) => {
      const response = await call(t, "POST", `/v1/businesses/${businessId}/uploads`, { token, body });
      expect(response.statusCode).toBe(status);
      expect(errorCode(response)).toBe(code);
    });

    it("dish_image de 5 MB es válido; de 5 MB + 1 no", async () => {
      await ticket({ kind: "dish_image", dish_id: dishId, content_type: "image/png", size: 5 * 1024 * 1024 });
      const tooLarge = await call(t, "POST", `/v1/businesses/${businessId}/uploads`, {
        token,
        body: { kind: "dish_image", dish_id: dishId, content_type: "image/png", size: 5 * 1024 * 1024 + 1 },
      });
      expect(errorCode(tooLarge)).toBe("image_too_large");
    });
  });

  describe("PUT /v1/uploads/:ticket", () => {
    it("sube una imagen válida (con CORS para la web) y la sirve /files con caché immutable", async () => {
      const { upload_url, path: key } = await ticket({ kind: "dish_image", dish_id: dishId, content_type: "image/png", size: 16 });
      const response = await put(upload_url, IMAGE_BYTES.png, "image/png", WEB_BASE_URL);
      expect(response.statusCode).toBe(201);
      expect(response.json()).toEqual({ path: key });
      expect(response.headers["access-control-allow-origin"]).toBe(WEB_BASE_URL);
      expect(readFileSync(path.join(t.storageDir, key))).toEqual(IMAGE_BYTES.png);

      const file = await t.app.inject({ method: "GET", url: `/files/${key}` });
      expect(file.statusCode).toBe(200);
      expect(file.headers["content-type"]).toBe("image/png");
      expect(file.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
      expect(file.headers["x-content-type-options"]).toBe("nosniff");
      expect(file.rawPayload).toEqual(IMAGE_BYTES.png);

      // Después se asigna al plato y aparece en la carta.
      const assign = await call(t, "PUT", `/v1/businesses/${businessId}/dishes/${dishId}/image`, { token, body: { path: key } });
      expect(assign.json()).toMatchObject({ image_path: key });
    });

    it("el ticket es de un solo uso", async () => {
      const { upload_url } = await ticket({ kind: "logo", content_type: "image/png", size: 16 });
      expect((await put(upload_url, IMAGE_BYTES.png)).statusCode).toBe(201);
      const again = await put(upload_url, IMAGE_BYTES.png);
      expect(again.statusCode).toBe(400);
      expect(errorCode(again)).toBe("upload_invalid");
    });

    it("ticket caducado → upload_invalid y no se escribe nada", async () => {
      const { upload_url, path: key } = await ticket({ kind: "logo", content_type: "image/png", size: 16 });
      t.clock.advance(10 * 60 * 1000 + 1);
      const response = await put(upload_url, IMAGE_BYTES.png);
      expect(errorCode(response)).toBe("upload_invalid");
      expect(existsSync(path.join(t.storageDir, key))).toBe(false);
    });

    it("ticket inventado o mal formado → upload_invalid", async () => {
      expect(errorCode(await put(`${API_PUBLIC_URL}/v1/uploads/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, IMAGE_BYTES.png))).toBe(
        "upload_invalid",
      );
      expect(errorCode(await put(`${API_PUBLIC_URL}/v1/uploads/corto`, IMAGE_BYTES.png))).toBe("upload_invalid");
    });

    it.each([
      ["SVG", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), "image/png"],
      ["HTML disfrazado de PNG", Buffer.from("<!doctype html><html><script>alert(1)</script></html>"), "image/png"],
      ["JPEG con ticket PNG", IMAGE_BYTES.jpeg, "image/png"],
      ["PNG enviado como image/jpeg", IMAGE_BYTES.png, "image/jpeg"],
      ["SVG declarado", Buffer.from("<svg/>"), "image/svg+xml"],
      ["vacío", Buffer.alloc(0), "image/png"],
    ])("%s → 415 invalid_image_type y no se escribe nada", async (_name, payload, contentType) => {
      const { upload_url, path: key } = await ticket({ kind: "logo", content_type: "image/png", size: 16 });
      const response = await put(upload_url, payload, contentType);
      expect(response.statusCode).toBe(415);
      expect(errorCode(response)).toBe("invalid_image_type");
      expect(existsSync(path.join(t.storageDir, key))).toBe(false);
    });

    it("fichero más grande que el máximo del ticket → 413 image_too_large", async () => {
      const { upload_url, path: key } = await ticket({ kind: "logo", content_type: "image/png", size: 16 });
      const big = Buffer.concat([IMAGE_BYTES.png, Buffer.alloc(2 * 1024 * 1024)]);
      const response = await put(upload_url, big);
      expect(response.statusCode).toBe(413);
      expect(errorCode(response)).toBe("image_too_large");
      expect(existsSync(path.join(t.storageDir, key))).toBe(false);
    });

    it("cuerpo por encima del límite absoluto (5 MB) → 413 image_too_large", async () => {
      const { upload_url } = await ticket({ kind: "dish_image", dish_id: dishId, content_type: "image/png", size: 16 });
      const response = await put(upload_url, Buffer.concat([IMAGE_BYTES.png, Buffer.alloc(5 * 1024 * 1024)]));
      expect(response.statusCode).toBe(413);
      expect(errorCode(response)).toBe("image_too_large");
    });

    it("JPEG y WebP reales se aceptan", async () => {
      const jpeg = await ticket({ kind: "dish_image", dish_id: dishId, content_type: "image/jpeg", size: 16 });
      expect((await put(jpeg.upload_url, IMAGE_BYTES.jpeg, "image/jpeg")).statusCode).toBe(201);
      const webp = await ticket({ kind: "logo", content_type: "image/webp", size: 16 });
      expect((await put(webp.upload_url, IMAGE_BYTES.webp, "image/webp; charset=binary")).statusCode).toBe(201);
    });

    it("borrar el plato invalida sus tickets pendientes", async () => {
      const category = await createCategory(t, token, businessId, "Temporal");
      const dish = await createDish(t, token, businessId, category, "Efímero");
      const { upload_url } = await ticket({ kind: "dish_image", dish_id: dish, content_type: "image/png", size: 16 });
      await call(t, "DELETE", `/v1/businesses/${businessId}/dishes/${dish}`, { token });
      expect(errorCode(await put(upload_url, IMAGE_BYTES.png))).toBe("upload_invalid");
    });
  });

  describe("GET /files/*", () => {
    function writeRaw(relative: string, content: Buffer | string): void {
      const full = path.join(t.storageDir, relative);
      mkdirSync(path.dirname(full), { recursive: true });
      writeFileSync(full, content);
    }

    it.each([
      "/files/../cartela.db",
      "/files/..%2Fcartela.db",
      "/files/%2e%2e/%2e%2e/etc/passwd",
      `/files/logos/%2e%2e/secreto.png`,
      "/files/logos/00000000-0000-4000-8000-000000000001/..%2F..%2F..%2Fcartela.db",
      "/files/otra-carpeta/00000000-0000-4000-8000-000000000001/x.png",
      "/files/logos/no-uuid/x.png",
      "/files/logos/00000000-0000-4000-8000-000000000001/x.svg",
      "/files/logos/00000000-0000-4000-8000-000000000001/x.html",
      "/files/logos/00000000-0000-4000-8000-000000000001/x.png.tmp",
      "/files/logos/00000000-0000-4000-8000-000000000001",
      "/files/",
    ])("%s → 404", async (url) => {
      const response = await t.app.inject({ method: "GET", url });
      expect(response.statusCode).toBe(404);
      expect(response.body).not.toContain("SQLite");
    });

    it("no sirve ficheros fuera de las carpetas públicas aunque existan", async () => {
      writeRaw("privado/00000000-0000-4000-8000-000000000001/x.png", IMAGE_BYTES.png);
      writeRaw(`logos/${businessId}/nota.txt`, "hola");
      expect((await t.app.inject({ method: "GET", url: "/files/privado/00000000-0000-4000-8000-000000000001/x.png" })).statusCode).toBe(404);
      expect((await t.app.inject({ method: "GET", url: `/files/logos/${businessId}/nota.txt` })).statusCode).toBe(404);
    });

    it("fichero válido pero inexistente → 404 not_found", async () => {
      const response = await t.app.inject({ method: "GET", url: `/files/logos/${businessId}/logo-1-zzzzzz.png` });
      expect(response.statusCode).toBe(404);
      expect(errorCode(response)).toBe("not_found");
    });
  });
});
