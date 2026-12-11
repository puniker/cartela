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

/**
 * Sustituye a supabase/tests/rls_roles.test.sql: `staff` (insertado en BD porque la gestión
 * de equipo está fuera de alcance) gestiona la carta pero no el negocio.
 */
describe("roles: admin y staff", () => {
  let t: TestApp;
  let admin: { token: string; userId: string };
  let staff: { token: string; userId: string };
  let business: { id: string; slug: string };
  let category: string;
  let dish: string;

  beforeAll(async () => {
    t = await createTestApp();
    admin = await registerUser(t, "admin@example.test");
    staff = await registerUser(t, "staff@example.test");
    business = await createBusiness(t, admin.token, "bar-roles");
    insertStaffMember(t, business.id, staff.userId);
    category = await createCategory(t, admin.token, business.id, "Entrantes");
    dish = await createDish(t, admin.token, business.id, category, "Croquetas");
  });

  afterAll(async () => {
    await t.close();
  });

  it("el creador del negocio es admin", () => {
    const row = t.sqlite
      .prepare("SELECT role FROM business_members WHERE business_id = ? AND user_id = ?")
      .get(business.id, admin.userId) as { role: string };
    expect(row.role).toBe("admin");
  });

  it("staff ve el negocio en /v1/me con su rol y puede leerlo", async () => {
    const me = await call(t, "GET", "/v1/me", { token: staff.token });
    expect((me.json() as { memberships: { role: string }[] }).memberships).toEqual([
      expect.objectContaining({ role: "staff", business: expect.objectContaining({ id: business.id }) }),
    ]);
    expect((await call(t, "GET", `/v1/businesses/${business.id}`, { token: staff.token })).statusCode).toBe(200);
  });

  it("staff gestiona la carta: categorías, platos, alérgenos, disponibilidad, orden y fotos", async () => {
    const base = `/v1/businesses/${business.id}`;
    const newCategory = await createCategory(t, staff.token, business.id, "Postres");
    const newDish = await createDish(t, staff.token, business.id, newCategory, "Flan", { allergen_codes: ["eggs"] });

    expect((await call(t, "PATCH", `${base}/categories/${newCategory}`, { token: staff.token, body: { is_visible: false } })).statusCode).toBe(200);
    expect(
      (await call(t, "PATCH", `${base}/dishes/${dish}`, { token: staff.token, body: { is_available: false, allergen_codes: ["milk"] } })).statusCode,
    ).toBe(200);
    expect((await call(t, "PUT", `${base}/categories/order`, { token: staff.token, body: { ids: [newCategory, category] } })).statusCode).toBe(204);

    const ticket = await call(t, "POST", `${base}/uploads`, {
      token: staff.token,
      body: { kind: "dish_image", dish_id: newDish, content_type: "image/png", size: IMAGE_BYTES.png.length },
    });
    expect(ticket.statusCode).toBe(201);
    const { upload_url, path } = ticket.json() as { upload_url: string; path: string };
    const upload = await t.app.inject({
      method: "PUT",
      url: new URL(upload_url).pathname,
      headers: { "content-type": "image/png" },
      payload: IMAGE_BYTES.png,
    });
    expect(upload.statusCode).toBe(201);
    expect((await call(t, "PUT", `${base}/dishes/${newDish}/image`, { token: staff.token, body: { path } })).statusCode).toBe(200);

    expect((await call(t, "DELETE", `${base}/dishes/${newDish}`, { token: staff.token })).statusCode).toBe(204);
    expect((await call(t, "DELETE", `${base}/categories/${newCategory}`, { token: staff.token })).statusCode).toBe(204);
  });

  it("staff NO puede business:update (ajustes, slug, idiomas, publicación) → 403 not_owner", async () => {
    const snapshot = JSON.stringify(t.sqlite.prepare("SELECT * FROM businesses WHERE id = ?").get(business.id));
    for (const body of [
      { name: "Cambiado" },
      { slug: "otro-slug" },
      { enabled_languages: ["es", "fr"] },
      { default_language: "en" },
      { is_published: false },
      { template_id: "moderna" },
      { accent_color: "#112233" },
      { background_color: "#FBF8F2" },
      { font_family: "rounded" },
      { accent_color: null, background_color: null, font_family: null },
      {},
    ]) {
      const response = await call(t, "PATCH", `/v1/businesses/${business.id}`, { token: staff.token, body });
      expect(response.statusCode).toBe(403);
      expect(errorCode(response)).toBe("not_owner");
    }
    const logo = await call(t, "PUT", `/v1/businesses/${business.id}/logo`, { token: staff.token, body: { path: null } });
    expect(errorCode(logo)).toBe("not_owner");
    expect(JSON.stringify(t.sqlite.prepare("SELECT * FROM businesses WHERE id = ?").get(business.id))).toBe(snapshot);
  });

  it("staff NO puede pedir ticket de subida de logo → 403 not_owner", async () => {
    const response = await call(t, "POST", `/v1/businesses/${business.id}/uploads`, {
      token: staff.token,
      body: { kind: "logo", content_type: "image/png", size: 100 },
    });
    expect(response.statusCode).toBe(403);
    expect(errorCode(response)).toBe("not_owner");
    expect((t.sqlite.prepare("SELECT count(*) AS n FROM upload_tickets WHERE kind = 'logo'").get() as { n: number }).n).toBe(0);
  });

  it("admin sí puede actualizar el negocio y pedir ticket de logo", async () => {
    const patch = await call(t, "PATCH", `/v1/businesses/${business.id}`, { token: admin.token, body: { name: "Bar Roles" } });
    expect(patch.statusCode).toBe(200);
    const ticket = await call(t, "POST", `/v1/businesses/${business.id}/uploads`, {
      token: admin.token,
      body: { kind: "logo", content_type: "image/webp", size: 100 },
    });
    expect(ticket.statusCode).toBe(201);
  });

  it("al quitar la membresía, staff deja de ver el negocio (404 not_member)", async () => {
    t.sqlite.prepare("DELETE FROM business_members WHERE business_id = ? AND user_id = ?").run(business.id, staff.userId);
    const response = await call(t, "GET", `/v1/businesses/${business.id}/menu`, { token: staff.token });
    expect(response.statusCode).toBe(404);
    expect(errorCode(response)).toBe("not_member");
  });
});
