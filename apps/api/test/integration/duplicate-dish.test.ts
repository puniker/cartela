import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
  insertStaffMember,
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

/** `POST /v1/businesses/:businessId/dishes/:dishId/duplicate` (spec rediseño v4, D11). */
describe("duplicar plato", () => {
  let t: TestApp;
  let owner: { token: string; userId: string };
  let intruder: { token: string; userId: string };
  let businessId: string;
  let otherBusinessId: string;
  let base: string;
  let categoryId: string;
  let otherCategoryId: string;
  let first: string;
  let pulpo: string;
  let last: string;
  let pulpoImage: string;

  const duplicate = (dishId: string, token = owner.token, business = base) =>
    call(t, "POST", `${business}/dishes/${dishId}/duplicate`, { token });
  const dishesOf = async (category: string) =>
    ((await call(t, "GET", `${base}/menu`, { token: owner.token })).json() as { dishes: Dish[] }).dishes.filter(
      (dish) => dish.category_id === category,
    );
  const storagePath = (key: string) => path.join(t.storageDir, key);

  beforeAll(async () => {
    t = await createTestApp();
    owner = await registerUser(t, "duplicar@example.test");
    intruder = await registerUser(t, "duplicar-intruso@example.test");
    businessId = (await createBusiness(t, owner.token, "bar-duplicar")).id;
    otherBusinessId = (await createBusiness(t, intruder.token, "bar-intruso")).id;
    base = `/v1/businesses/${businessId}`;
    categoryId = await createCategory(t, owner.token, businessId, "Raciones");
    otherCategoryId = await createCategory(t, owner.token, businessId, "Postres");

    first = await createDish(t, owner.token, businessId, categoryId, "Bravas");
    pulpo = await createDish(t, owner.token, businessId, categoryId, "Pulpo a feira", {
      translations: { es: { name: "Pulpo a feira", description: "Con cachelos" }, en: { name: "Galician octopus", description: null } },
      price: 18.5,
      allergen_codes: ["molluscs", "sulphites"],
      is_available: false,
    });
    last = await createDish(t, owner.token, businessId, categoryId, "Calamares");
    await createDish(t, owner.token, businessId, otherCategoryId, "Tarta de queso");

    pulpoImage = `dish-images/${businessId}/${pulpo}/foto-1-aaaaaa.jpg`;
    mkdirSync(path.dirname(storagePath(pulpoImage)), { recursive: true });
    writeFileSync(storagePath(pulpoImage), IMAGE_BYTES.jpeg);
    const image = await call(t, "PUT", `${base}/dishes/${pulpo}/image`, { token: owner.token, body: { path: pulpoImage } });
    expect(image.statusCode).toBe(200);
  });

  afterAll(async () => {
    await t.close();
  });

  it("201 con el plato nuevo: mismos datos, «(copia)» en castellano, foto copiada a su carpeta", async () => {
    const original = (await call(t, "GET", `${base}/dishes/${pulpo}`, { token: owner.token })).json() as Dish;
    t.clock.advance(60_000);
    const response = await duplicate(pulpo);
    expect(response.statusCode).toBe(201);
    const copy = response.json() as Dish;

    expect(copy.id).not.toBe(pulpo);
    expect(copy).toEqual({
      id: copy.id,
      category_id: categoryId,
      position: original.position + 1,
      price: 18.5,
      image_path: expect.stringMatching(new RegExp(`^dish-images/${businessId}/${copy.id}/foto-\\d+-[A-Za-z0-9_-]+\\.jpg$`)),
      is_available: false,
      sold_out_at: original.sold_out_at,
      translations: {
        es: { name: "Pulpo a feira (copia)", description: "Con cachelos" },
        en: { name: "Galician octopus", description: null },
      },
      allergen_codes: original.allergen_codes,
    });
    expect(original.allergen_codes).toEqual(["sulphites", "molluscs"]);
    expect((await call(t, "GET", `${base}/dishes/${copy.id}`, { token: owner.token })).json()).toEqual(copy);

    // El fichero es una copia independiente.
    expect(readFileSync(storagePath(copy.image_path as string))).toEqual(IMAGE_BYTES.jpeg);
    expect(existsSync(storagePath(pulpoImage))).toBe(true);

    // Justo debajo del original; los siguientes bajan un puesto. La otra categoría no cambia.
    const order = await dishesOf(categoryId);
    expect(order.map((dish) => [dish.id, dish.position])).toEqual([
      [first, 0],
      [pulpo, 1],
      [copy.id, 2],
      [last, 3],
    ]);
    expect((await dishesOf(otherCategoryId)).map((dish) => dish.position)).toEqual([0]);

    // Borrar la copia no toca la foto del original.
    expect((await call(t, "DELETE", `${base}/dishes/${copy.id}`, { token: owner.token })).statusCode).toBe(204);
    expect(existsSync(storagePath(copy.image_path as string))).toBe(false);
    expect(existsSync(storagePath(pulpoImage))).toBe(true);
  });

  it("disponible y sin foto: copia disponible, sin hora de agotado ni foto; el último va al final", async () => {
    const copy = (await duplicate(last)).json() as Dish;
    expect(copy).toMatchObject({ is_available: true, sold_out_at: null, image_path: null, position: 4 });
    expect((await dishesOf(categoryId)).at(-1)?.id).toBe(copy.id);
  });

  it("el nombre en castellano no pasa de 150 caracteres", async () => {
    const id = await createDish(t, owner.token, businessId, otherCategoryId, "x".repeat(150));
    const copy = (await duplicate(id)).json() as Dish;
    const name = copy.translations.es?.name ?? "";
    expect([...name]).toHaveLength(150);
    expect(name.endsWith(" (copia)")).toBe(true);
  });

  it("si el fichero de la foto ya no existe, la copia va sin foto", async () => {
    const id = await createDish(t, owner.token, businessId, otherCategoryId, "Flan");
    const key = `dish-images/${businessId}/${id}/foto-2-bbbbbb.webp`;
    mkdirSync(path.dirname(storagePath(key)), { recursive: true });
    writeFileSync(storagePath(key), IMAGE_BYTES.webp);
    await call(t, "PUT", `${base}/dishes/${id}/image`, { token: owner.token, body: { path: key } });
    rmSync(storagePath(key));

    const response = await duplicate(id);
    expect(response.statusCode).toBe(201);
    expect((response.json() as Dish).image_path).toBeNull();
  });

  it("el personal también puede (menu:write)", async () => {
    const staff = await registerUser(t, "duplicar-staff@example.test");
    insertStaffMember(t, businessId, staff.userId);
    expect((await duplicate(first, staff.token)).statusCode).toBe(201);
  });

  it("aislamiento por negocio: no se puede duplicar un plato de otro local", async () => {
    const count = () => (t.sqlite.prepare("SELECT count(*) AS n FROM dishes").get() as { n: number }).n;
    const before = count();

    // Sin ser miembro del local del plato.
    const foreign = await duplicate(pulpo, intruder.token);
    expect(foreign.statusCode).toBe(404);
    expect(errorCode(foreign)).toBe("not_member");

    // Con su propio local en la URL y el id de un plato ajeno.
    const crossTenant = await duplicate(pulpo, intruder.token, `/v1/businesses/${otherBusinessId}`);
    expect(crossTenant.statusCode).toBe(404);
    expect(errorCode(crossTenant)).toBe("dish_not_found");

    expect(count()).toBe(before);
  });

  it("plato inexistente o id mal formado → 404 dish_not_found; sin sesión → 401", async () => {
    for (const id of ["no-es-uuid", "00000000-0000-4000-8000-00000000dead"]) {
      const response = await duplicate(id);
      expect(response.statusCode).toBe(404);
      expect(errorCode(response)).toBe("dish_not_found");
    }
    expect((await call(t, "POST", `${base}/dishes/${pulpo}/duplicate`)).statusCode).toBe(401);
  });
});
