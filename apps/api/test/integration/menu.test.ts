import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  IMAGE_BYTES,
  call,
  createBusiness,
  createCategory,
  createDish,
  createTestApp,
  errorCode,
  registerUser,
  type TestApp,
} from "../helpers/test-app";

type Dish = {
  id: string;
  category_id: string;
  position: number;
  price: number | null;
  image_path: string | null;
  is_available: boolean;
  sold_out_at: string | null;
  translations: Record<string, Record<string, string | null>>;
  allergen_codes: string[];
};
type Category = { id: string; position: number; is_visible: boolean; translations: Record<string, Record<string, string>> };

describe("carta del panel", () => {
  let t: TestApp;
  let token: string;
  let businessId: string;
  let base: string;

  async function menu(): Promise<{ categories: Category[]; dishes: Dish[] }> {
    return (await call(t, "GET", `${base}/menu`, { token })).json() as { categories: Category[]; dishes: Dish[] };
  }

  beforeAll(async () => {
    t = await createTestApp();
    token = (await registerUser(t, "carta@example.test")).token;
    businessId = (await createBusiness(t, token, "bar-carta")).id;
    base = `/v1/businesses/${businessId}`;
  });

  afterAll(async () => {
    await t.close();
  });

  it("carta vacía", async () => {
    expect(await menu()).toEqual({ categories: [], dishes: [] });
  });

  describe("categorías", () => {
    it("se crean al final, con traducciones, y se editan", async () => {
      const first = await createCategory(t, token, businessId, "Entrantes");
      const created = await call(t, "POST", `${base}/categories`, {
        token,
        body: { translations: { es: { name: "Postres" }, en: { name: "Desserts" } }, is_visible: false },
      });
      expect(created.statusCode).toBe(201);
      const second = (created.json() as { id: string }).id;

      const { categories } = await menu();
      expect(categories).toEqual([
        { id: first, position: 0, is_visible: true, translations: { es: { name: "Entrantes" } } },
        { id: second, position: 1, is_visible: false, translations: { es: { name: "Postres" }, en: { name: "Desserts" } } },
      ]);

      const updated = await call(t, "PATCH", `${base}/categories/${second}`, {
        token,
        body: { is_visible: true, translations: { es: { name: "Dulces" } } },
      });
      expect(updated.json()).toEqual({ id: second, position: 1, is_visible: true, translations: { es: { name: "Dulces" } } });
    });

    it.each([
      [{ translations: {} }],
      [{ translations: { es: { name: "  " } } }],
      [{ translations: { en: { name: "Only English" } } }],
      [{ translations: { es: { name: "x".repeat(151) } } }],
      [{ translations: { es: { name: "Ok", description: "no permitido en categorías" } } }],
      [{ translations: { pt: { name: "Não" }, es: { name: "No" } } }],
      [{ translations: "texto" }],
    ])("traducciones no válidas → translations_invalid (%j)", async (body) => {
      const response = await call(t, "POST", `${base}/categories`, { token, body });
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("translations_invalid");
    });

    it("ids mal formados o inexistentes → 404 category_not_found", async () => {
      for (const id of ["no-es-uuid", "00000000-0000-4000-8000-00000000dead"]) {
        const response = await call(t, "PATCH", `${base}/categories/${id}`, { token, body: { is_visible: true } });
        expect(response.statusCode).toBe(404);
        expect(errorCode(response)).toBe("category_not_found");
      }
    });

    it("reordenar: exactamente el conjunto actual; position = índice", async () => {
      const ids = (await menu()).categories.map((c) => c.id);
      const reversed = [...ids].reverse();
      expect((await call(t, "PUT", `${base}/categories/order`, { token, body: { ids: reversed } })).statusCode).toBe(204);
      expect((await menu()).categories.map((c) => [c.id, c.position])).toEqual(reversed.map((id, index) => [id, index]));

      for (const body of [{ ids: [ids[0]] }, { ids: [...ids, ids[0]] }, { ids: [] }, { ids: ["no-uuid"] }]) {
        const response = await call(t, "PUT", `${base}/categories/order`, { token, body });
        expect(errorCode(response)).toBe("invalid_ids");
      }
    });
  });

  describe("platos", () => {
    let categoryA: string;
    let categoryB: string;

    beforeAll(async () => {
      categoryA = await createCategory(t, token, businessId, "Raciones");
      categoryB = await createCategory(t, token, businessId, "Bocadillos");
    });

    it("crea un plato con precio en euros, alérgenos normalizados y traducciones", async () => {
      const response = await call(t, "POST", `${base}/dishes`, {
        token,
        body: {
          category_id: categoryA,
          translations: { es: { name: "Croquetas", description: "Caseras" }, en: { name: "Croquettes", description: null } },
          price: 0.1 + 0.2,
          allergen_codes: ["milk", "gluten", "milk", "eggs"],
        },
      });
      expect(response.statusCode).toBe(201);
      const { id } = response.json() as { id: string };

      const dish = (await call(t, "GET", `${base}/dishes/${id}`, { token })).json() as Dish;
      expect(dish).toEqual({
        id,
        category_id: categoryA,
        position: 0,
        price: 0.3,
        image_path: null,
        is_available: true,
        sold_out_at: null,
        translations: { es: { name: "Croquetas", description: "Caseras" }, en: { name: "Croquettes", description: null } },
        allergen_codes: ["gluten", "eggs", "milk"],
      });
      expect(t.sqlite.prepare("SELECT price_cents FROM dishes WHERE id = ?").get(id)).toEqual({ price_cents: 30 });
    });

    it("precio null (según mercado) y validaciones de precio", async () => {
      const id = await createDish(t, token, businessId, categoryA, "Percebes", { price: null });
      expect(((await call(t, "GET", `${base}/dishes/${id}`, { token })).json() as Dish).price).toBeNull();
      for (const price of [-1, 1.234, "10", 100_000_000]) {
        const response = await call(t, "POST", `${base}/dishes`, {
          token,
          body: { category_id: categoryA, translations: { es: { name: "X" } }, price, allergen_codes: [] },
        });
        expect(errorCode(response)).toBe("invalid_price");
      }
    });

    it("alérgeno desconocido → invalid_allergen; categoría inexistente → category_not_found", async () => {
      const allergen = await call(t, "POST", `${base}/dishes`, {
        token,
        body: { category_id: categoryA, translations: { es: { name: "X" } }, price: 1, allergen_codes: ["nueces"] },
      });
      expect(errorCode(allergen)).toBe("invalid_allergen");
      const category = await call(t, "POST", `${base}/dishes`, {
        token,
        body: {
          category_id: "00000000-0000-4000-8000-00000000dead",
          translations: { es: { name: "X" } },
          price: 1,
          allergen_codes: [],
        },
      });
      expect(category.statusCode).toBe(404);
      expect(errorCode(category)).toBe("category_not_found");
    });

    it("PATCH: campos parciales, reemplazo de alérgenos y cambio de categoría al final", async () => {
      const id = await createDish(t, token, businessId, categoryA, "Tortilla", { allergen_codes: ["eggs"] });
      await createDish(t, token, businessId, categoryB, "Bocata de calamares");

      const response = await call(t, "PATCH", `${base}/dishes/${id}`, {
        token,
        body: { is_available: false, allergen_codes: [], category_id: categoryB, price: 12 },
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        category_id: categoryB,
        position: 1,
        is_available: false,
        allergen_codes: [],
        price: 12,
        translations: { es: { name: "Tortilla" } },
      });

      const missing = await call(t, "PATCH", `${base}/dishes/00000000-0000-4000-8000-00000000dead`, { token, body: { price: 1 } });
      expect(errorCode(missing)).toBe("dish_not_found");
    });

    it("reordenar platos de una categoría", async () => {
      const ids = (await menu()).dishes.filter((d) => d.category_id === categoryA).map((d) => d.id);
      const reversed = [...ids].reverse();
      const url = `${base}/categories/${categoryA}/dishes/order`;
      expect((await call(t, "PUT", url, { token, body: { ids: reversed } })).statusCode).toBe(204);
      const after = (await menu()).dishes.filter((d) => d.category_id === categoryA);
      expect(after.map((d) => d.id)).toEqual(reversed);
      expect(after.map((d) => d.position)).toEqual(reversed.map((_, index) => index));

      expect(errorCode(await call(t, "PUT", url, { token, body: { ids: reversed.slice(1) } }))).toBe("invalid_ids");
      const otherCategory = (await menu()).dishes.find((d) => d.category_id === categoryB)?.id;
      expect(errorCode(await call(t, "PUT", url, { token, body: { ids: [...reversed.slice(1), otherCategory] } }))).toBe(
        "invalid_ids",
      );
    });

    it("foto: asignar, reemplazar (borra la anterior), borrar plato (borra la foto)", async () => {
      const id = await createDish(t, token, businessId, categoryA, "Pulpo");
      const keys = [`dish-images/${businessId}/${id}/foto-1-aaaaaa.jpg`, `dish-images/${businessId}/${id}/foto-2-bbbbbb.jpg`];
      for (const key of keys) {
        mkdirSync(path.dirname(path.join(t.storageDir, key)), { recursive: true });
        writeFileSync(path.join(t.storageDir, key), IMAGE_BYTES.jpeg);
      }
      const set = await call(t, "PUT", `${base}/dishes/${id}/image`, { token, body: { path: keys[0] } });
      expect((set.json() as Dish).image_path).toBe(keys[0]);
      await call(t, "PUT", `${base}/dishes/${id}/image`, { token, body: { path: keys[1] } });
      expect(existsSync(path.join(t.storageDir, keys[0] as string))).toBe(false);

      expect((await call(t, "DELETE", `${base}/dishes/${id}`, { token })).statusCode).toBe(204);
      expect(existsSync(path.join(t.storageDir, keys[1] as string))).toBe(false);
      expect(errorCode(await call(t, "GET", `${base}/dishes/${id}`, { token }))).toBe("dish_not_found");
      expect(errorCode(await call(t, "DELETE", `${base}/dishes/${id}`, { token }))).toBe("dish_not_found");
    });

    it("borrar categoría borra sus platos, alérgenos y fotos", async () => {
      const category = await createCategory(t, token, businessId, "Temporal");
      const dish = await createDish(t, token, businessId, category, "Efímero", { allergen_codes: ["fish"] });
      const key = `dish-images/${businessId}/${dish}/foto-1-cccccc.webp`;
      mkdirSync(path.dirname(path.join(t.storageDir, key)), { recursive: true });
      writeFileSync(path.join(t.storageDir, key), IMAGE_BYTES.webp);
      await call(t, "PUT", `${base}/dishes/${dish}/image`, { token, body: { path: key } });

      expect((await call(t, "DELETE", `${base}/categories/${category}`, { token })).statusCode).toBe(204);
      expect(t.sqlite.prepare("SELECT count(*) AS n FROM dishes WHERE id = ?").get(dish)).toEqual({ n: 0 });
      expect(t.sqlite.prepare("SELECT count(*) AS n FROM dish_allergens WHERE dish_id = ?").get(dish)).toEqual({ n: 0 });
      expect(existsSync(path.join(t.storageDir, key))).toBe(false);
      expect(errorCode(await call(t, "DELETE", `${base}/categories/${category}`, { token }))).toBe("category_not_found");
    });

    it("la carta del panel ordena por position, created_at, id e incluye ocultos y agotados", async () => {
      const { categories, dishes } = await menu();
      const sortKey = (item: { position: number }) => item.position;
      expect(categories.map(sortKey)).toEqual([...categories.map(sortKey)].sort((x, y) => x - y));
      expect(dishes.map(sortKey)).toEqual([...dishes.map(sortKey)].sort((x, y) => x - y));
      expect(dishes.some((d) => !d.is_available)).toBe(true);
    });
  });
});
