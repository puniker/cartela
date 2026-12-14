import { rmSync } from "node:fs";
import { Readable } from "node:stream";

import { pino } from "pino";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TenantContext } from "../../src/application/context";
import type { FileStorage, StoredFile } from "../../src/application/ports";
import * as businesses from "../../src/application/use-cases/businesses";
import * as menu from "../../src/application/use-cases/menu";
import * as auth from "../../src/application/use-cases/auth";
import { getPublicMenu } from "../../src/application/use-cases/public-menu/get-public-menu";
import { completeUpload, requestUpload } from "../../src/application/use-cases/uploads/uploads";
import { createContainer, type Container } from "../../src/container";
import { openDatabase } from "../../src/infrastructure/sqlite/database";
import { FakeOAuthProvider, MemoryEmailSender, SequentialIds, TestClock, fastPasswordHasher } from "../helpers/fakes";
import { IMAGE_BYTES, createMigratedDatabase, testConfig } from "../helpers/test-app";

/** Almacenamiento en memoria para los casos de uso de subidas. */
class MemoryFileStorage implements FileStorage {
  readonly files = new Map<string, Buffer>();
  async put(key: string, data: Buffer) {
    this.files.set(key, data);
  }
  async exists(key: string) {
    return this.files.has(key);
  }
  async delete(key: string) {
    this.files.delete(key);
  }
  async read(key: string): Promise<StoredFile | null> {
    const data = this.files.get(key);
    return data ? { stream: Readable.from(data), size: data.length } : null;
  }
  async copy(sourceKey: string, targetKey: string) {
    const data = this.files.get(sourceKey);
    if (!data) return false;
    this.files.set(targetKey, data);
    return true;
  }
}

/** Casos de uso con SQLite real y Clock/IdGenerator deterministas (sin HTTP). */
describe("casos de uso", () => {
  let dir: string;
  let container: Container;
  let clock: TestClock;
  let emails: MemoryEmailSender;
  let files: MemoryFileStorage;
  let passwords: ReturnType<typeof fastPasswordHasher>;

  const ctx = () => container.context;
  const meta = { userAgent: "vitest", ip: "127.0.0.1" };

  beforeEach(() => {
    const db = createMigratedDatabase();
    dir = db.dir;
    clock = new TestClock();
    emails = new MemoryEmailSender();
    files = new MemoryFileStorage();
    passwords = fastPasswordHasher();
    container = createContainer(testConfig(dir), pino({ level: "silent" }), {
      connection: openDatabase(db.databasePath),
      clock,
      ids: new SequentialIds(),
      emails,
      files,
      passwords,
      oauth: new FakeOAuthProvider(),
    });
  });

  afterEach(async () => {
    await container.close();
    rmSync(dir, { recursive: true, force: true });
  });

  async function verifiedUser(email: string): Promise<string> {
    await auth.signUp(ctx(), { email, password: "contraseña-1", next: undefined }, meta);
    const token = emails.tokenFor(email, "signup");
    const result = await auth.verifyEmail(ctx(), token, meta);
    return result.user.id;
  }

  async function adminTenant(slug = "bar-uno"): Promise<TenantContext> {
    const userId = await verifiedUser(`${slug}@example.test`);
    const business = await businesses.createBusiness(ctx(), userId, { name: "Bar", slug, location: null });
    return { businessId: business.id, userId, role: "admin" };
  }

  it("ids y fechas deterministas en el alta de usuario y negocio", async () => {
    const userId = await verifiedUser("ana@example.test");
    expect(userId).toBe("00000000-0000-4000-8000-000000000001");
    clock.advance(1000);
    const business = await businesses.createBusiness(ctx(), userId, { name: "Bar", slug: "bar-ana", location: null });
    expect(business.id).toMatch(/^00000000-0000-4000-8000-0000000000[0-9a-f]{2}$/);
    const row = container.connection.sqlite.prepare("SELECT created_at, created_by FROM businesses WHERE id = ?").get(business.id);
    expect(row).toEqual({ created_at: "2026-12-11T10:00:01.000Z", created_by: userId });
  });

  it("login con usuario inexistente verifica igualmente el hash ficticio", async () => {
    const verify = vi.spyOn(passwords, "verify");
    const dummy = vi.spyOn(passwords, "dummyHash");
    await expect(auth.login(ctx(), { email: "nadie@example.test", password: "x" }, meta)).rejects.toMatchObject({
      code: "invalid_credentials",
    });
    expect(dummy).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledTimes(1);
  });

  it("signup con un email que ya existe: email_exists", async () => {
    await verifiedUser("dup@example.test");
    await expect(
      auth.signUp(ctx(), { email: "dup@example.test", password: "otra-contraseña", next: undefined }, meta),
    ).rejects.toMatchObject({ code: "email_exists" });
  });

  it("updateBusiness: cambio de slug con redirección fechada por el Clock", async () => {
    const tenant = await adminTenant("slug-a");
    clock.advance(5000);
    const result = await businesses.updateBusiness(ctx(), tenant, { slug: "slug-b" });
    expect(result.previous_slug).toBe("slug-a");
    expect(container.connection.sqlite.prepare("SELECT * FROM slug_redirects").all()).toEqual([
      { old_slug: "slug-a", business_id: tenant.businessId, created_at: "2026-12-11T10:00:05.000Z" },
    ]);
  });

  it("staff no puede actualizar el negocio aunque llame al caso de uso directamente", async () => {
    const tenant = await adminTenant();
    await expect(businesses.updateBusiness(ctx(), { ...tenant, role: "staff" }, { name: "X" })).rejects.toMatchObject({
      code: "not_owner",
    });
    await expect(
      requestUpload(ctx(), { ...tenant, role: "staff" }, { kind: "logo", content_type: "image/png", size: 10 }),
    ).rejects.toMatchObject({ code: "not_owner" });
  });

  it("carta pública: empates de posición se resuelven por created_at y después por id", async () => {
    const tenant = await adminTenant("orden");
    const first = await menu.createCategory(ctx(), tenant, { translations: { es: { name: "Primera" } } });
    clock.advance(1);
    const second = await menu.createCategory(ctx(), tenant, { translations: { es: { name: "Segunda" } } });
    const third = await menu.createCategory(ctx(), tenant, { translations: { es: { name: "Tercera" } } });
    container.connection.sqlite.prepare("UPDATE categories SET position = 0").run();

    const result = await getPublicMenu(ctx(), "orden");
    if (result.status !== "ok") throw new Error("se esperaba ok");
    // second y third tienen el mismo created_at: decide el id (secuencial).
    expect(result.categories.map((category) => category.id)).toEqual([first.id, second.id, third.id]);
  });

  it("subida: clave con el Clock, ticket de un solo uso y comprobación de la firma", async () => {
    const tenant = await adminTenant("subida");
    const ticket = await requestUpload(ctx(), tenant, { kind: "logo", content_type: "image/png", size: 16 });
    expect(ticket.path).toMatch(new RegExp(`^logos/${tenant.businessId}/logo-${clock.now().getTime()}-`));
    const token = new URL(ticket.upload_url).pathname.split("/").at(-1) as string;

    await expect(
      completeUpload(ctx(), { ticket: token, contentType: "image/png", body: Buffer.from("<svg/>") }),
    ).rejects.toMatchObject({ code: "invalid_image_type" });
    expect(files.files.size).toBe(0);
    // El ticket ya se consumió en el primer intento.
    await expect(completeUpload(ctx(), { ticket: token, contentType: "image/png", body: IMAGE_BYTES.png })).rejects.toMatchObject({
      code: "upload_invalid",
    });

    const second = await requestUpload(ctx(), tenant, { kind: "logo", content_type: "image/png", size: 16 });
    const secondToken = new URL(second.upload_url).pathname.split("/").at(-1) as string;
    expect(await completeUpload(ctx(), { ticket: secondToken, contentType: "image/png", body: IMAGE_BYTES.png })).toEqual({
      path: second.path,
    });
    expect(files.files.get(second.path)).toEqual(IMAGE_BYTES.png);

    const summary = await businesses.setBusinessLogo(ctx(), tenant, second.path);
    expect(summary.logo_path).toBe(second.path);
  });

  it("borrar un plato borra su foto aunque falle el borrado de otro fichero (no deshace la operación)", async () => {
    const tenant = await adminTenant("fotos");
    const category = await menu.createCategory(ctx(), tenant, { translations: { es: { name: "C" } } });
    const dish = await menu.createDish(ctx(), tenant, {
      category_id: category.id,
      translations: { es: { name: "D" } },
      price: 1,
      allergen_codes: [],
    });
    const key = `dish-images/${tenant.businessId}/${dish.id}/foto-1-abcdef.png`;
    files.files.set(key, IMAGE_BYTES.png);
    await menu.setDishImage(ctx(), tenant, dish.id, key);

    vi.spyOn(files, "delete").mockRejectedValueOnce(new Error("disco lleno"));
    await expect(menu.deleteDish(ctx(), tenant, dish.id)).resolves.toBeUndefined();
    await expect(menu.getDish(ctx(), tenant, dish.id)).rejects.toMatchObject({ code: "dish_not_found" });
  });
});
