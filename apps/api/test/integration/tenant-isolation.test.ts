import { mkdirSync, writeFileSync } from "node:fs";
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

/**
 * Sustituye a supabase/tests/rls_aislamiento.test.sql: el usuario A (admin de N1) intenta
 * leer y modificar el negocio N2 de B endpoint a endpoint. Nunca debe ver nada ni dejar
 * huella; la respuesta no revela si el recurso existe.
 */
describe("aislamiento multi-tenant", () => {
  let t: TestApp;
  let a: { token: string; userId: string };
  let b: { token: string; userId: string };
  let n1: { id: string; slug: string };
  let n2: { id: string; slug: string };
  let n1Category: string;
  let n1Dish: string;
  let n2Category: string;
  let n2Dish: string;
  let n2Snapshot: string;

  function snapshotN2(): string {
    const rows = {
      business: t.sqlite.prepare("SELECT * FROM businesses WHERE id = ?").all(n2.id),
      members: t.sqlite.prepare("SELECT * FROM business_members WHERE business_id = ?").all(n2.id),
      categories: t.sqlite.prepare("SELECT * FROM categories WHERE business_id = ? ORDER BY id").all(n2.id),
      dishes: t.sqlite.prepare("SELECT * FROM dishes WHERE business_id = ? ORDER BY id").all(n2.id),
      allergens: t.sqlite.prepare("SELECT * FROM dish_allergens WHERE business_id = ? ORDER BY dish_id, allergen_code").all(n2.id),
      redirects: t.sqlite.prepare("SELECT * FROM slug_redirects WHERE business_id = ?").all(n2.id),
      tickets: t.sqlite.prepare("SELECT * FROM upload_tickets WHERE business_id = ?").all(n2.id),
    };
    return JSON.stringify(rows);
  }

  beforeAll(async () => {
    t = await createTestApp();
    a = await registerUser(t, "a@example.test");
    b = await registerUser(t, "b@example.test");
    n1 = await createBusiness(t, a.token, "qa-n1");
    n2 = await createBusiness(t, b.token, "qa-n2");
    n1Category = await createCategory(t, a.token, n1.id, "Entrantes N1");
    n1Dish = await createDish(t, a.token, n1.id, n1Category, "Croquetas N1");
    n2Category = await createCategory(t, b.token, n2.id, "Entrantes N2");
    await createCategory(t, b.token, n2.id, "Postres N2");
    n2Dish = await createDish(t, b.token, n2.id, n2Category, "Ensalada N2", { allergen_codes: ["eggs", "milk"] });
    await createDish(t, b.token, n2.id, n2Category, "Flan N2");

    // Logo y foto reales de N2 en disco y en BD (para intentar reutilizar sus rutas).
    const n2Logo = `logos/${n2.id}/logo-1-abcdef.png`;
    const n2Photo = `dish-images/${n2.id}/${n2Dish}/foto-1-abcdef.png`;
    for (const key of [n2Logo, n2Photo]) {
      mkdirSync(path.dirname(path.join(t.storageDir, key)), { recursive: true });
      writeFileSync(path.join(t.storageDir, key), IMAGE_BYTES.png);
    }
    expect((await call(t, "PUT", `/v1/businesses/${n2.id}/logo`, { token: b.token, body: { path: n2Logo } })).statusCode).toBe(200);
    expect(
      (await call(t, "PUT", `/v1/businesses/${n2.id}/dishes/${n2Dish}/image`, { token: b.token, body: { path: n2Photo } })).statusCode,
    ).toBe(200);
    expect((await call(t, "PATCH", `/v1/businesses/${n2.id}`, { token: b.token, body: { slug: "qa-n2-x" } })).statusCode).toBe(200);

    n2Snapshot = snapshotN2();
  });

  afterAll(async () => {
    await t.close();
  });

  type Attempt = { name: string; method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; url: () => string; body?: () => unknown; code: string };

  const attempts: Attempt[] = [
    { name: "leer el negocio", method: "GET", url: () => `/v1/businesses/${n2.id}`, code: "not_member" },
    { name: "editar el negocio", method: "PATCH", url: () => `/v1/businesses/${n2.id}`, body: () => ({ name: "Hackeado" }), code: "not_member" },
    {
      name: "cambiar el diseño de la carta",
      method: "PATCH",
      url: () => `/v1/businesses/${n2.id}`,
      body: () => ({ accent_color: "#FF0000", background_color: "#000000", font_family: "rounded" }),
      code: "not_member",
    },
    { name: "cambiar el slug", method: "PATCH", url: () => `/v1/businesses/${n2.id}`, body: () => ({ slug: "robado" }), code: "not_member" },
    { name: "quitar el logo", method: "PUT", url: () => `/v1/businesses/${n2.id}/logo`, body: () => ({ path: null }), code: "not_member" },
    { name: "leer la carta", method: "GET", url: () => `/v1/businesses/${n2.id}/menu`, code: "not_member" },
    {
      name: "crear categoría",
      method: "POST",
      url: () => `/v1/businesses/${n2.id}/categories`,
      body: () => ({ translations: { es: { name: "Intrusa" } } }),
      code: "not_member",
    },
    {
      name: "editar categoría",
      method: "PATCH",
      url: () => `/v1/businesses/${n2.id}/categories/${n2Category}`,
      body: () => ({ is_visible: false }),
      code: "not_member",
    },
    { name: "borrar categoría", method: "DELETE", url: () => `/v1/businesses/${n2.id}/categories/${n2Category}`, code: "not_member" },
    {
      name: "reordenar categorías",
      method: "PUT",
      url: () => `/v1/businesses/${n2.id}/categories/order`,
      body: () => ({ ids: [] }),
      code: "not_member",
    },
    { name: "leer plato", method: "GET", url: () => `/v1/businesses/${n2.id}/dishes/${n2Dish}`, code: "not_member" },
    {
      name: "crear plato",
      method: "POST",
      url: () => `/v1/businesses/${n2.id}/dishes`,
      body: () => ({ category_id: n2Category, translations: { es: { name: "Intruso" } }, price: 1, allergen_codes: [] }),
      code: "not_member",
    },
    {
      name: "editar plato y alérgenos",
      method: "PATCH",
      url: () => `/v1/businesses/${n2.id}/dishes/${n2Dish}`,
      body: () => ({ is_available: false, allergen_codes: [] }),
      code: "not_member",
    },
    {
      name: "quitar foto",
      method: "PUT",
      url: () => `/v1/businesses/${n2.id}/dishes/${n2Dish}/image`,
      body: () => ({ path: null }),
      code: "not_member",
    },
    { name: "borrar plato", method: "DELETE", url: () => `/v1/businesses/${n2.id}/dishes/${n2Dish}`, code: "not_member" },
    {
      name: "reordenar platos",
      method: "PUT",
      url: () => `/v1/businesses/${n2.id}/categories/${n2Category}/dishes/order`,
      body: () => ({ ids: [n2Dish] }),
      code: "not_member",
    },
    {
      name: "pedir ticket de logo",
      method: "POST",
      url: () => `/v1/businesses/${n2.id}/uploads`,
      body: () => ({ kind: "logo", content_type: "image/png", size: 100 }),
      code: "not_member",
    },
    {
      name: "pedir ticket de foto",
      method: "POST",
      url: () => `/v1/businesses/${n2.id}/uploads`,
      body: () => ({ kind: "dish_image", dish_id: n2Dish, content_type: "image/png", size: 100 }),
      code: "not_member",
    },
  ];

  describe("A contra el negocio N2 de B", () => {
    it.each(attempts)("$name → 404 sin efecto", async (attempt) => {
      const response = await call(t, attempt.method, attempt.url(), { token: a.token, body: attempt.body?.() });
      expect(response.statusCode).toBe(404);
      expect(errorCode(response)).toBe(attempt.code);
      expect(response.body).not.toContain("N2");
    });

    it("la respuesta es la misma que para un negocio inexistente", async () => {
      const foreign = await call(t, "GET", `/v1/businesses/${n2.id}`, { token: a.token });
      const missing = await call(t, "GET", "/v1/businesses/00000000-0000-4000-8000-00000000ffff", { token: a.token });
      expect(foreign.statusCode).toBe(missing.statusCode);
      expect(foreign.json()).toEqual(missing.json());
    });

    it("N2 queda intacto tras todos los intentos", () => {
      expect(snapshotN2()).toBe(n2Snapshot);
    });
  });

  describe("A usa ids de N2 dentro de su propio negocio N1", () => {
    it("leer/editar/borrar la categoría de N2 vía N1 → category_not_found", async () => {
      const base = `/v1/businesses/${n1.id}/categories/${n2Category}`;
      for (const [method, body] of [
        ["PATCH", { is_visible: false }],
        ["DELETE", undefined],
      ] as const) {
        const response = await call(t, method, base, { token: a.token, body });
        expect(response.statusCode).toBe(404);
        expect(errorCode(response)).toBe("category_not_found");
      }
      const reorder = await call(t, "PUT", `${base}/dishes/order`, { token: a.token, body: { ids: [n2Dish] } });
      expect(errorCode(reorder)).toBe("category_not_found");
    });

    it("leer/editar/borrar el plato de N2 vía N1 → dish_not_found", async () => {
      const base = `/v1/businesses/${n1.id}/dishes/${n2Dish}`;
      for (const [method, url, body] of [
        ["GET", base, undefined],
        ["PATCH", base, { price: 0 }],
        ["PUT", `${base}/image`, { path: null }],
        ["DELETE", base, undefined],
      ] as const) {
        const response = await call(t, method, url, { token: a.token, body });
        expect(response.statusCode).toBe(404);
        expect(errorCode(response)).toBe("dish_not_found");
      }
      const ticket = await call(t, "POST", `/v1/businesses/${n1.id}/uploads`, {
        token: a.token,
        body: { kind: "dish_image", dish_id: n2Dish, content_type: "image/png", size: 100 },
      });
      expect(errorCode(ticket)).toBe("dish_not_found");
    });

    it("crear un plato de N1 en una categoría de N2 → category_not_found", async () => {
      const response = await call(t, "POST", `/v1/businesses/${n1.id}/dishes`, {
        token: a.token,
        body: { category_id: n2Category, translations: { es: { name: "Cuco" } }, price: 1, allergen_codes: [] },
      });
      expect(errorCode(response)).toBe("category_not_found");
    });

    it("mover un plato de N1 a una categoría de N2 → category_not_found", async () => {
      const response = await call(t, "PATCH", `/v1/businesses/${n1.id}/dishes/${n1Dish}`, {
        token: a.token,
        body: { category_id: n2Category },
      });
      expect(errorCode(response)).toBe("category_not_found");
    });

    it("reordenar con ids de N2 → invalid_ids", async () => {
      const categories = await call(t, "PUT", `/v1/businesses/${n1.id}/categories/order`, {
        token: a.token,
        body: { ids: [n1Category, n2Category] },
      });
      expect(errorCode(categories)).toBe("invalid_ids");
      const swapped = await call(t, "PUT", `/v1/businesses/${n1.id}/categories/order`, {
        token: a.token,
        body: { ids: [n2Category] },
      });
      expect(errorCode(swapped)).toBe("invalid_ids");
      const dishes = await call(t, "PUT", `/v1/businesses/${n1.id}/categories/${n1Category}/dishes/order`, {
        token: a.token,
        body: { ids: [n1Dish, n2Dish] },
      });
      expect(errorCode(dishes)).toBe("invalid_ids");
    });

    it("asignar como logo o foto de N1 una ruta de la carpeta de N2 → invalid_path", async () => {
      const logo = await call(t, "PUT", `/v1/businesses/${n1.id}/logo`, {
        token: a.token,
        body: { path: `logos/${n2.id}/logo-1-abcdef.png` },
      });
      expect(logo.statusCode).toBe(400);
      expect(errorCode(logo)).toBe("invalid_path");

      const photo = await call(t, "PUT", `/v1/businesses/${n1.id}/dishes/${n1Dish}/image`, {
        token: a.token,
        body: { path: `dish-images/${n2.id}/${n2Dish}/foto-1-abcdef.png` },
      });
      expect(errorCode(photo)).toBe("invalid_path");

      // Misma carpeta de negocio pero de otro plato, o con traversal.
      const otherDish = await call(t, "PUT", `/v1/businesses/${n1.id}/dishes/${n1Dish}/image`, {
        token: a.token,
        body: { path: `dish-images/${n1.id}/${n2Dish}/foto-1-abcdef.png` },
      });
      expect(errorCode(otherDish)).toBe("invalid_path");
      const traversal = await call(t, "PUT", `/v1/businesses/${n1.id}/logo`, {
        token: a.token,
        body: { path: `logos/${n1.id}/../${n2.id}/logo-1-abcdef.png` },
      });
      expect(errorCode(traversal)).toBe("invalid_path");
    });

    it("la carta de N1 no contiene nada de N2", async () => {
      const menu = await call(t, "GET", `/v1/businesses/${n1.id}/menu`, { token: a.token });
      const body = menu.json() as { categories: { id: string }[]; dishes: { id: string }[] };
      expect(body.categories.map((c) => c.id)).toEqual([n1Category]);
      expect(body.dishes.map((d) => d.id)).toEqual([n1Dish]);
    });

    it("/v1/me solo lista los negocios propios", async () => {
      const me = await call(t, "GET", "/v1/me", { token: a.token });
      const memberships = (me.json() as { memberships: { role: string; business: { id: string } }[] }).memberships;
      expect(memberships).toEqual([expect.objectContaining({ role: "admin", business: expect.objectContaining({ id: n1.id }) })]);
    });

    it("N2 sigue intacto", () => {
      expect(snapshotN2()).toBe(n2Snapshot);
    });
  });

  describe("slugs de N2", () => {
    it("availability no revela como libre el slug actual ni el antiguo de N2, aunque se pase su business_id", async () => {
      for (const slug of ["qa-n2-x", "qa-n2"]) {
        for (const query of [`slug=${slug}`, `slug=${slug}&business_id=${n2.id}`]) {
          const response = await call(t, "GET", `/v1/slugs/availability?${query}`, { token: a.token });
          expect(response.json()).toEqual({ available: false, reason: "slug_taken" });
        }
      }
    });

    it("A no puede quedarse con el slug actual ni con el antiguo de N2", async () => {
      for (const slug of ["qa-n2-x", "qa-n2"]) {
        const response = await call(t, "PATCH", `/v1/businesses/${n1.id}`, { token: a.token, body: { slug } });
        expect(response.statusCode).toBe(409);
        expect(errorCode(response)).toBe("slug_taken");
      }
    });
  });

  describe("FK compuesta (defensa en la BD)", () => {
    it("SQLite rechaza un plato de N1 colgado de una categoría de N2", () => {
      const insert = () =>
        t.sqlite
          .prepare(
            `INSERT INTO dishes (id, business_id, category_id, position, translations, created_at, updated_at)
             VALUES ('00000000-0000-4000-8000-0000000000aa', ?, ?, 0, '{"es":{"name":"x"}}', 'x', 'x')`,
          )
          .run(n1.id, n2Category);
      expect(insert).toThrow(/FOREIGN KEY/);
    });

    it("SQLite rechaza alérgenos de un plato con el business_id de otro negocio", () => {
      const insert = () =>
        t.sqlite
          .prepare("INSERT INTO dish_allergens (dish_id, business_id, allergen_code) VALUES (?, ?, 'gluten')")
          .run(n2Dish, n1.id);
      expect(insert).toThrow(/FOREIGN KEY/);
    });

    it("SQLite rechaza un logo fuera de la carpeta del negocio", () => {
      const update = () =>
        t.sqlite.prepare("UPDATE businesses SET logo_path = ? WHERE id = ?").run(`logos/${n2.id}/x.png`, n1.id);
      expect(update).toThrow(/CHECK/);
    });
  });
});
