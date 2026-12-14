import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { IMPORT_MAX_CATEGORIES, IMPORT_MAX_DISHES, IMPORT_MAX_IMAGE_BYTES } from "@cartela/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { AiMenuReaderError } from "../../src/application/ports";
import { LocalDiskFileStorage } from "../../src/infrastructure/storage/local-disk-file-storage";
import {
  IMAGE_BYTES,
  call,
  createBusiness,
  createCategory,
  createDish,
  createTestApp,
  errorCode,
  insertStaffMember,
  registerUser,
  type TestApp,
} from "../helpers/test-app";

type Photo = { bytes: Buffer; filename?: string };

function multipart(photos: Photo[]) {
  const boundary = "----cartela-test-boundary";
  const chunks: Buffer[] = [];
  for (const photo of photos) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="images"; filename="${photo.filename ?? "carta.jpg"}"\r\nContent-Type: application/octet-stream\r\n\r\n`,
      ),
      photo.bytes,
      Buffer.from("\r\n"),
    );
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(chunks), headers: { "content-type": `multipart/form-data; boundary=${boundary}` } };
}

const dish = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  description: null,
  price_cents: 950,
  allergens: [],
  ...extra,
});

class FailingDeleteStorage extends LocalDiskFileStorage {
  deleteAttempts: string[] = [];
  override async delete(key: string): Promise<void> {
    this.deleteAttempts.push(key);
    throw new Error("disco lleno");
  }
}

describe("importar la carta desde foto", () => {
  let t: TestApp;
  let admin: { token: string; userId: string };
  let business: { id: string; slug: string };
  let idBudget = Number.POSITIVE_INFINITY;

  beforeEach(async () => {
    idBudget = Number.POSITIVE_INFINITY;
    t = await createTestApp({
      overrides: {
        ids: {
          uuid() {
            if (idBudget <= 0) throw new Error("fallo forzado");
            idBudget -= 1;
            return randomUUID();
          },
        },
      },
    });
    admin = await registerUser(t, "admin@example.test");
    business = await createBusiness(t, admin.token, "bar-import");
  });

  afterEach(async () => {
    await t.close();
  });

  const proposalUrl = (id = business.id) => `/v1/businesses/${id}/menu/import/proposal`;
  const importUrl = (id = business.id) => `/v1/businesses/${id}/menu/import`;

  function propose(photos: Photo[], token: string | null = admin.token, id = business.id) {
    const { body, headers } = multipart(photos);
    return call(t, "POST", proposalUrl(id), { token, body, headers });
  }

  function importMenu(body: unknown, token: string | null = admin.token, id = business.id) {
    return call(t, "POST", importUrl(id), { token, body });
  }

  function snapshot(id = business.id): string {
    return JSON.stringify({
      categories: t.sqlite.prepare("SELECT * FROM categories WHERE business_id = ? ORDER BY id").all(id),
      dishes: t.sqlite.prepare("SELECT * FROM dishes WHERE business_id = ? ORDER BY id").all(id),
      allergens: t.sqlite.prepare("SELECT * FROM dish_allergens WHERE business_id = ? ORDER BY dish_id, allergen_code").all(id),
      languages: t.sqlite.prepare("SELECT enabled_languages FROM businesses WHERE id = ?").get(id),
    });
  }

  describe("permisos", () => {
    it("staff recibe 403 not_owner en las dos rutas, sin sesión 401 y la IA no se llama", async () => {
      const staff = await registerUser(t, "staff@example.test");
      insertStaffMember(t, business.id, staff.userId);

      const proposal = await propose([{ bytes: IMAGE_BYTES.jpeg }], staff.token);
      expect(proposal.statusCode).toBe(403);
      expect(errorCode(proposal)).toBe("not_owner");
      const replace = await importMenu({ language: "es", confirm_replace: true, categories: [] }, staff.token);
      expect(replace.statusCode).toBe(403);
      expect(errorCode(replace)).toBe("not_owner");

      expect((await propose([{ bytes: IMAGE_BYTES.jpeg }], null)).statusCode).toBe(401);
      expect((await importMenu({ language: "es", confirm_replace: true, categories: [] }, null)).statusCode).toBe(401);
      expect(t.ai.calls).toHaveLength(0);
    });
  });

  describe("propuesta", () => {
    it("con 1 foto devuelve idioma, categorías y platos normalizados", async () => {
      t.ai.response = {
        language: "EN ",
        categories: [
          {
            name: "  Starters ",
            dishes: [
              { name: " Croquettes ", description: "  Ham ", price_cents: 950, allergens: ["milk", "gluten", "milk", "kryptonita"] },
              { name: "   ", price_cents: 100 },
            ],
          },
          { name: "Vacía", dishes: [] },
        ],
      };
      const response = await propose([{ bytes: IMAGE_BYTES.jpeg }]);
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        language: "en",
        truncated: false,
        categories: [
          {
            name: "Starters",
            dishes: [{ name: "Croquettes", description: "Ham", price_cents: 950, allergens: ["gluten", "milk"] }],
          },
        ],
      });
      expect(t.ai.calls).toHaveLength(1);
      expect(t.ai.calls[0]![0]!.contentType).toBe("image/jpeg");
    });

    it("con 6 fotos de los tres tipos admitidos las pasa todas a la IA", async () => {
      const photos = [IMAGE_BYTES.png, IMAGE_BYTES.jpeg, IMAGE_BYTES.webp, IMAGE_BYTES.png, IMAGE_BYTES.jpeg, IMAGE_BYTES.webp];
      const response = await propose(photos.map((bytes) => ({ bytes })));
      expect(response.statusCode).toBe(200);
      expect(t.ai.calls[0]!.map((image) => image.contentType)).toEqual([
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/png",
        "image/jpeg",
        "image/webp",
      ]);
    });

    it("idioma desconocido → es; varios precios → el primero y el resto al final de la descripción; sin precio → null", async () => {
      t.ai.response = {
        language: "klingon",
        categories: [
          {
            name: "Tapas",
            dishes: [
              { name: "Bravas", description: "Con alioli", prices_cents: [450, 900] },
              { name: "Pan", description: null, price_cents: 200, prices_cents: [200, 350] },
              { name: "Agua", price_cents: null },
            ],
          },
        ],
      };
      const json = (await propose([{ bytes: IMAGE_BYTES.png }])).json() as {
        language: string;
        categories: Array<{ dishes: Array<{ description: string | null; price_cents: number | null }> }>;
      };
      expect(json.language).toBe("es");
      const [bravas, pan, agua] = json.categories[0]!.dishes;
      expect(bravas).toMatchObject({ price_cents: 450, description: "Con alioli\nOtros precios: 9,00 €" });
      expect(pan).toMatchObject({ price_cents: 200, description: "Otros precios: 3,50 €" });
      expect(agua).toMatchObject({ price_cents: null, description: null });
    });

    it("recorta a 40 categorías y 400 platos con truncated: true", async () => {
      t.ai.response = {
        language: "es",
        categories: Array.from({ length: IMPORT_MAX_CATEGORIES + 5 }, (_, c) => ({
          name: `Cat ${c}`,
          dishes: Array.from({ length: 20 }, (_, d) => ({ name: `Plato ${c}-${d}`, price_cents: 100 })),
        })),
      };
      const json = (await propose([{ bytes: IMAGE_BYTES.png }])).json() as {
        truncated: boolean;
        categories: Array<{ dishes: unknown[] }>;
      };
      expect(json.truncated).toBe(true);
      expect(json.categories.length).toBeLessThanOrEqual(IMPORT_MAX_CATEGORIES);
      expect(json.categories.reduce((total, c) => total + c.dishes.length, 0)).toBe(IMPORT_MAX_DISHES);
    });

    it("sin categorías con platos → 422 import_nothing_found", async () => {
      t.ai.response = { language: "es", categories: [{ name: "Vacía", dishes: [{ name: " " }] }] };
      const response = await propose([{ bytes: IMAGE_BYTES.png }]);
      expect(response.statusCode).toBe(422);
      expect(errorCode(response)).toBe("import_nothing_found");
    });

    it("7 fotos → 400 import_too_many_images sin llamar a la IA", async () => {
      const response = await propose(Array.from({ length: 7 }, () => ({ bytes: IMAGE_BYTES.png })));
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("import_too_many_images");
      expect(t.ai.calls).toHaveLength(0);
    });

    it("tipo real no admitido (SVG o HTML con nombre .jpg) → 415 invalid_image_type sin llamar a la IA", async () => {
      const response = await propose([
        { bytes: IMAGE_BYTES.png },
        { bytes: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"), filename: "carta.jpg" },
      ]);
      expect(response.statusCode).toBe(415);
      expect(errorCode(response)).toBe("invalid_image_type");
      expect(t.ai.calls).toHaveLength(0);
    });

    it("una foto de más de 5 MB → 413 image_too_large sin llamar a la IA", async () => {
      const big = Buffer.concat([IMAGE_BYTES.png, Buffer.alloc(IMPORT_MAX_IMAGE_BYTES)]);
      const response = await propose([{ bytes: big }]);
      expect(response.statusCode).toBe(413);
      expect(errorCode(response)).toBe("image_too_large");
      expect(t.ai.calls).toHaveLength(0);
    });

    it("sin fotos → 400 validation_failed", async () => {
      const response = await propose([]);
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("validation_failed");
    });

    it("error del proveedor, respuesta inválida o timeout → 502 ai_unavailable y no cambia nada", async () => {
      const before = snapshot();
      for (const failure of [
        new AiMenuReaderError("boom"),
        new AiMenuReaderError("La IA tardó demasiado en responder."),
        new Error("inesperado"),
      ]) {
        t.ai.error = failure;
        const response = await propose([{ bytes: IMAGE_BYTES.png }]);
        expect(response.statusCode).toBe(502);
        expect(errorCode(response)).toBe("ai_unavailable");
      }
      t.ai.error = null;
      for (const invalid of ["no json", null, { language: "es" }, { categories: "x" }, { categories: [{ name: "A", dishes: [{ name: 3 }] }] }]) {
        t.ai.response = invalid;
        const response = await propose([{ bytes: IMAGE_BYTES.png }]);
        expect(response.statusCode).toBe(502);
        expect(errorCode(response)).toBe("ai_unavailable");
      }
      expect(snapshot()).toBe(before);
    });

    it("no escribe fotos en FileStorage ni cambia la carta", async () => {
      const categoryId = await createCategory(t, admin.token, business.id, "Existente");
      await createDish(t, admin.token, business.id, categoryId, "Plato existente");
      const before = snapshot();
      const response = await propose([{ bytes: IMAGE_BYTES.png }, { bytes: IMAGE_BYTES.jpeg }]);
      expect(response.statusCode).toBe(200);
      expect(snapshot()).toBe(before);
      expect(existsSync(t.storageDir) ? readdirSync(t.storageDir, { recursive: true }) : []).toEqual([]);
    });
  });

  describe("importación (sustituye la carta)", () => {
    it("sin confirm_replace: true → 400 validation_failed y no cambia nada", async () => {
      const categoryId = await createCategory(t, admin.token, business.id, "Existente");
      await createDish(t, admin.token, business.id, categoryId, "Plato existente");
      const before = snapshot();

      for (const body of [
        { language: "es", categories: [{ name: "A", dishes: [dish("X")] }] },
        { language: "es", confirm_replace: false, categories: [{ name: "A", dishes: [dish("X")] }] },
        { language: "es", confirm_replace: "true", categories: [{ name: "A", dishes: [dish("X")] }] },
      ]) {
        const response = await importMenu(body);
        expect(response.statusCode).toBe(400);
        expect(errorCode(response)).toBe("validation_failed");
      }
      expect(snapshot()).toBe(before);
    });

    it("deja solo lo importado: sin fusión, posiciones desde 0, visible y disponible, alérgenos con business_id", async () => {
      const oldCategory = await createCategory(t, admin.token, business.id, "Raciones");
      const oldDish = await createDish(t, admin.token, business.id, oldCategory, "Croquetas", { allergen_codes: ["eggs"] });
      await createCategory(t, admin.token, business.id, "Postres");
      await call(t, "PATCH", `/v1/businesses/${business.id}/dishes/${oldDish}`, { token: admin.token, body: { is_available: false } });
      await call(t, "PATCH", `/v1/businesses/${business.id}/categories/${oldCategory}`, { token: admin.token, body: { is_visible: false } });

      const response = await importMenu({
        language: "es",
        confirm_replace: true,
        categories: [
          { name: "raciones", dishes: [dish("croquetas", { allergens: ["milk", "gluten"], price_cents: null }), dish("Bravas", { description: "Con alioli" })] },
          { name: "Bebidas", dishes: [dish("Agua")] },
        ],
      });
      expect(response.statusCode).toBe(201);
      expect(response.json()).toEqual({ categories_deleted: 2, dishes_deleted: 1, categories_created: 2, dishes_created: 3 });

      const menu = (await call(t, "GET", `/v1/businesses/${business.id}/menu`, { token: admin.token })).json() as {
        categories: Array<{ id: string; position: number; is_visible: boolean; translations: { es: { name: string } } }>;
        dishes: Array<{
          id: string;
          category_id: string;
          position: number;
          price: number | null;
          is_available: boolean;
          sold_out_at: string | null;
          allergen_codes: string[];
          translations: { es: { name: string; description: string | null } };
        }>;
      };
      expect(menu.categories.map((c) => [c.translations.es.name, c.position, c.is_visible])).toEqual([
        ["raciones", 0, true],
        ["Bebidas", 1, true],
      ]);
      expect(menu.dishes.map((d) => d.id)).not.toContain(oldDish);
      expect(menu.categories.map((c) => c.id)).not.toContain(oldCategory);
      const dishesOf = (categoryId: string) =>
        menu.dishes
          .filter((d) => d.category_id === categoryId)
          .sort((a, b) => a.position - b.position)
          .map((d) => [d.translations.es.name, d.position, d.price, d.is_available, d.sold_out_at, d.allergen_codes]);
      expect(dishesOf(menu.categories[0]!.id)).toEqual([
        ["croquetas", 0, null, true, null, ["gluten", "milk"]],
        ["Bravas", 1, 9.5, true, null, []],
      ]);
      expect(dishesOf(menu.categories[1]!.id)).toEqual([["Agua", 0, 9.5, true, null, []]]);
      expect(menu.dishes.find((d) => d.translations.es.name === "Bravas")!.translations.es.description).toBe("Con alioli");

      const allergenRows = t.sqlite.prepare("SELECT business_id FROM dish_allergens").all() as Array<{ business_id: string }>;
      expect(allergenRows).toHaveLength(2);
      expect(allergenRows.every((row) => row.business_id === business.id)).toBe(true);
    });

    it("con la carta vacía también funciona y cuenta 0 borrados", async () => {
      const response = await importMenu({ language: "es", confirm_replace: true, categories: [{ name: "A", dishes: [dish("X")] }] });
      expect(response.statusCode).toBe(201);
      expect(response.json()).toEqual({ categories_deleted: 0, dishes_deleted: 0, categories_created: 1, dishes_created: 1 });
    });

    it("con idioma en guarda translations.en y copia a es; activa en si no estaba", async () => {
      const before = t.sqlite.prepare("SELECT enabled_languages FROM businesses WHERE id = ?").get(business.id) as { enabled_languages: string };
      expect(before.enabled_languages).not.toContain('"fr"');

      const response = await importMenu({
        language: "fr",
        confirm_replace: true,
        categories: [{ name: "Entrées", dishes: [dish("Croquettes", { description: "Au jambon" })] }],
      });
      expect(response.statusCode).toBe(201);

      const category = t.sqlite.prepare("SELECT translations FROM categories WHERE business_id = ?").get(business.id) as { translations: string };
      expect(JSON.parse(category.translations)).toEqual({ fr: { name: "Entrées" }, es: { name: "Entrées" } });
      const dishRow = t.sqlite.prepare("SELECT translations FROM dishes WHERE business_id = ?").get(business.id) as { translations: string };
      expect(JSON.parse(dishRow.translations)).toEqual({
        fr: { name: "Croquettes", description: "Au jambon" },
        es: { name: "Croquettes", description: "Au jambon" },
      });
      const after = t.sqlite.prepare("SELECT enabled_languages FROM businesses WHERE id = ?").get(business.id) as { enabled_languages: string };
      expect(JSON.parse(after.enabled_languages)).toEqual(expect.arrayContaining(["es", "fr"]));
    });

    it("un código de alérgeno fuera de los 14 → 400 invalid_allergen y no cambia nada", async () => {
      const categoryId = await createCategory(t, admin.token, business.id, "Existente");
      await createDish(t, admin.token, business.id, categoryId, "Plato existente");
      const before = snapshot();
      const response = await importMenu({
        language: "es",
        confirm_replace: true,
        categories: [{ name: "A", dishes: [dish("X", { allergens: ["kryptonita"] })] }],
      });
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("invalid_allergen");
      expect(snapshot()).toBe(before);
    });

    it("más de 40 categorías o 400 platos → 413 import_too_large sin borrar nada", async () => {
      const categoryId = await createCategory(t, admin.token, business.id, "Existente");
      await createDish(t, admin.token, business.id, categoryId, "Plato existente");
      const before = snapshot();

      const tooManyCategories = await importMenu({
        language: "es",
        confirm_replace: true,
        categories: Array.from({ length: IMPORT_MAX_CATEGORIES + 1 }, (_, i) => ({ name: `C${i}`, dishes: [dish("X")] })),
      });
      expect(tooManyCategories.statusCode).toBe(413);
      expect(errorCode(tooManyCategories)).toBe("import_too_large");

      const tooManyDishes = await importMenu({
        language: "es",
        confirm_replace: true,
        categories: [{ name: "A", dishes: Array.from({ length: IMPORT_MAX_DISHES + 1 }, (_, i) => dish(`P${i}`)) }],
      });
      expect(tooManyDishes.statusCode).toBe(413);
      expect(errorCode(tooManyDishes)).toBe("import_too_large");
      expect(snapshot()).toBe(before);
    });

    it("todo o nada: si falla una inserción a mitad, la carta anterior queda intacta", async () => {
      const categoryId = await createCategory(t, admin.token, business.id, "Existente");
      await createDish(t, admin.token, business.id, categoryId, "Plato existente", { allergen_codes: ["eggs"] });
      const before = snapshot();

      idBudget = 3; // categoría, plato y segunda categoría: falla en el segundo plato
      const response = await importMenu({
        language: "fr",
        confirm_replace: true,
        categories: [
          { name: "A", dishes: [dish("X"), dish("Y")] },
          { name: "B", dishes: [dish("Z")] },
        ],
      });
      expect(response.statusCode).toBe(500);
      idBudget = Number.POSITIVE_INFINITY;
      expect(snapshot()).toBe(before);
    });

    it("borra las fotos de los platos borrados tras el commit", async () => {
      const categoryId = await createCategory(t, admin.token, business.id, "Existente");
      const dishId = await createDish(t, admin.token, business.id, categoryId, "Con foto");
      const key = `dish-images/${business.id}/${dishId}/foto-1.png`;
      const file = path.join(t.storageDir, key);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, IMAGE_BYTES.png);
      t.sqlite.prepare("UPDATE dishes SET image_path = ? WHERE id = ?").run(key, dishId);

      const response = await importMenu({ language: "es", confirm_replace: true, categories: [{ name: "A", dishes: [dish("X")] }] });
      expect(response.statusCode).toBe(201);
      expect(existsSync(file)).toBe(false);
    });

    it("si falla el borrado de ficheros la importación sigue siendo correcta", async () => {
      await t.close();
      const dir = mkdtempSync(path.join(tmpdir(), "cartela-import-files-"));
      const storage = new FailingDeleteStorage(dir);
      t = await createTestApp({ overrides: { files: storage } });
      admin = await registerUser(t, "admin2@example.test");
      business = await createBusiness(t, admin.token, "bar-import-2");
      const categoryId = await createCategory(t, admin.token, business.id, "Existente");
      const dishId = await createDish(t, admin.token, business.id, categoryId, "Con foto");
      const key = `dish-images/${business.id}/${dishId}/foto-1.png`;
      await storage.put(key, IMAGE_BYTES.png);
      t.sqlite.prepare("UPDATE dishes SET image_path = ? WHERE id = ?").run(key, dishId);

      const response = await importMenu({ language: "es", confirm_replace: true, categories: [{ name: "A", dishes: [dish("X")] }] });
      expect(response.statusCode).toBe(201);
      expect(storage.deleteAttempts).toEqual([key]);
      const names = t.sqlite.prepare("SELECT translations FROM dishes WHERE business_id = ?").all(business.id) as Array<{ translations: string }>;
      expect(names.map((row) => JSON.parse(row.translations).es.name)).toEqual(["X"]);
      rmSync(dir, { recursive: true, force: true });
    });
  });

  describe("aislamiento entre negocios", () => {
    it("un admin de A no puede importar en B (404 not_member) y B no cambia; importar en A no toca B", async () => {
      const other = await registerUser(t, "otro@example.test");
      const businessB = await createBusiness(t, other.token, "bar-otro");
      const categoryB = await createCategory(t, other.token, businessB.id, "Entrantes B");
      const dishB = await createDish(t, other.token, businessB.id, categoryB, "Plato B", { allergen_codes: ["milk"] });
      const keyB = `dish-images/${businessB.id}/${dishB}/foto-1.png`;
      const fileB = path.join(t.storageDir, keyB);
      mkdirSync(path.dirname(fileB), { recursive: true });
      writeFileSync(fileB, IMAGE_BYTES.png);
      t.sqlite.prepare("UPDATE dishes SET image_path = ? WHERE id = ?").run(keyB, dishB);
      const beforeB = snapshot(businessB.id);

      const intruder = await importMenu({ language: "es", confirm_replace: true, categories: [{ name: "A", dishes: [dish("X")] }] }, admin.token, businessB.id);
      expect(intruder.statusCode).toBe(404);
      expect(errorCode(intruder)).toBe("not_member");
      const proposal = await propose([{ bytes: IMAGE_BYTES.png }], admin.token, businessB.id);
      expect(proposal.statusCode).toBe(404);
      expect(t.ai.calls).toHaveLength(0);

      const own = await importMenu({ language: "es", confirm_replace: true, categories: [{ name: "A", dishes: [dish("X")] }] });
      expect(own.statusCode).toBe(201);
      expect(snapshot(businessB.id)).toBe(beforeB);
      expect(existsSync(fileB)).toBe(true);
    });
  });
});
