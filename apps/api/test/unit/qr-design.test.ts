import { rmSync } from "node:fs";

import { DEFAULT_QR_DESIGN, type MemberRole } from "@cartela/shared";
import { pino } from "pino";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TenantContext } from "../../src/application/context";
import * as auth from "../../src/application/use-cases/auth";
import * as businesses from "../../src/application/use-cases/businesses";
import { getQrDesign, saveQrDesign } from "../../src/application/use-cases/qr";
import { createContainer, type Container } from "../../src/container";
import { openDatabase } from "../../src/infrastructure/sqlite/database";
import { FakeOAuthProvider, MemoryEmailSender, SequentialIds, TestClock, fastPasswordHasher } from "../helpers/fakes";
import { createMigratedDatabase, testConfig } from "../helpers/test-app";

/** Casos de uso del QR con SQLite real y Clock/IdGenerator deterministas (sin HTTP). */
describe("casos de uso del QR", () => {
  let dir: string;
  let container: Container;
  let clock: TestClock;
  let logger: ReturnType<typeof pino>;
  let emails: MemoryEmailSender;

  const ctx = () => container.context;
  const meta = { userAgent: "vitest", ip: "127.0.0.1" };

  beforeEach(() => {
    const db = createMigratedDatabase();
    dir = db.dir;
    clock = new TestClock();
    emails = new MemoryEmailSender();
    logger = pino({ level: "silent" });
    container = createContainer(testConfig(dir), logger, {
      connection: openDatabase(db.databasePath),
      clock,
      ids: new SequentialIds(),
      emails,
      passwords: fastPasswordHasher(),
      oauth: new FakeOAuthProvider(),
    });
  });

  afterEach(async () => {
    await container.close();
    rmSync(dir, { recursive: true, force: true });
  });

  async function verifiedUser(email: string): Promise<string> {
    await auth.signUp(ctx(), { email, password: "contraseña-1", next: undefined }, meta);
    const result = await auth.verifyEmail(ctx(), emails.tokenFor(email, "signup"), meta);
    return result.user.id;
  }

  /** Negocio con admin y un staff ya insertado como miembro. */
  async function businessWithMembers(slug: string): Promise<{ admin: TenantContext; staff: TenantContext }> {
    const adminId = await verifiedUser(`admin-${slug}@example.test`);
    const staffId = await verifiedUser(`staff-${slug}@example.test`);
    const business = await businesses.createBusiness(ctx(), adminId, { name: "Bar", slug, location: null });
    container.connection.sqlite
      .prepare("INSERT INTO business_members (business_id, user_id, role, created_at) VALUES (?, ?, 'staff', ?)")
      .run(business.id, staffId, clock.now().toISOString());
    return {
      admin: { businessId: business.id, userId: adminId, role: "admin" },
      staff: { businessId: business.id, userId: staffId, role: "staff" },
    };
  }

  function qrRowCount(businessId: string): number {
    const row = container.connection.sqlite
      .prepare("SELECT COUNT(*) AS n FROM qr_designs WHERE business_id = ?")
      .get(businessId) as { n: number };
    return row.n;
  }

  describe("JSON guardado no válido", () => {
    it("devuelve el diseño por defecto con updated_at null y avisa una vez en el log", async () => {
      const { admin } = await businessWithMembers("invalido");
      container.connection.sqlite
        .prepare("INSERT INTO qr_designs (business_id, design, updated_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
        .run(admin.businessId, '{"version":99}', admin.userId, clock.now().toISOString(), clock.now().toISOString());

      const warn = vi.spyOn(logger, "warn");
      const result = await getQrDesign(ctx(), admin);

      expect(result).toEqual({ design: DEFAULT_QR_DESIGN, updated_at: null });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        expect.objectContaining({
          businessId: admin.businessId,
          issues: expect.any(Array),
        }),
        expect.any(String),
      );
      const [payload] = warn.mock.calls[0] as unknown as [{ issues: unknown[] }];
      expect(payload.issues.length).toBeGreaterThan(0);
    });

    it("con un diseño válido guardado no avisa en el log", async () => {
      const { admin } = await businessWithMembers("valido");
      await saveQrDesign(ctx(), admin, { ...DEFAULT_QR_DESIGN, foreground: "#1F4E79" });

      const warn = vi.spyOn(logger, "warn");
      const result = await getQrDesign(ctx(), admin);

      expect(result.design.foreground).toBe("#1F4E79");
      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe("resultado por defecto", () => {
    it("no es la misma referencia que DEFAULT_QR_DESIGN y mutarlo no altera la constante", async () => {
      const { admin } = await businessWithMembers("referencia");
      const first = await getQrDesign(ctx(), admin);

      expect(Object.isFrozen(DEFAULT_QR_DESIGN)).toBe(true);
      expect(first.design).not.toBe(DEFAULT_QR_DESIGN);

      (first.design as { foreground: string }).foreground = "#123456";
      expect(DEFAULT_QR_DESIGN.foreground).toBe("#000000");

      const second = await getQrDesign(ctx(), admin);
      expect(second.design.foreground).toBe("#000000");
    });
  });

  describe("roles", () => {
    it("un rol desconocido no puede leer ni guardar: not_owner y no se crea fila", async () => {
      const { admin } = await businessWithMembers("rol-desconocido");
      const unknown = { ...admin, role: "owner" as MemberRole };

      await expect(getQrDesign(ctx(), unknown)).rejects.toMatchObject({ code: "not_owner" });
      await expect(saveQrDesign(ctx(), unknown, DEFAULT_QR_DESIGN)).rejects.toMatchObject({ code: "not_owner" });
      expect(qrRowCount(admin.businessId)).toBe(0);
    });

    it("staff y admin pueden leer y guardar", async () => {
      const { admin, staff } = await businessWithMembers("roles-validos");

      await expect(getQrDesign(ctx(), admin)).resolves.toEqual({ design: DEFAULT_QR_DESIGN, updated_at: null });
      await expect(getQrDesign(ctx(), staff)).resolves.toEqual({ design: DEFAULT_QR_DESIGN, updated_at: null });

      await expect(saveQrDesign(ctx(), admin, DEFAULT_QR_DESIGN)).resolves.toEqual({
        design: DEFAULT_QR_DESIGN,
        updated_at: clock.now().toISOString(),
      });
      await expect(saveQrDesign(ctx(), staff, { ...DEFAULT_QR_DESIGN, title_text: "Staff" })).resolves.toMatchObject({
        design: { title_text: "Staff" },
        updated_at: clock.now().toISOString(),
      });
    });
  });

  describe("saveQrDesign", () => {
    it("usa el Clock para updated_at y tenant.userId para updated_by", async () => {
      const { admin, staff } = await businessWithMembers("reloj");

      clock.advance(90_000);
      const result = await saveQrDesign(ctx(), staff, { ...DEFAULT_QR_DESIGN, title_text: "Hoy" });
      expect(result.updated_at).toBe("2026-12-11T10:01:30.000Z");

      const row = container.connection.sqlite
        .prepare("SELECT updated_by, created_at, updated_at FROM qr_designs WHERE business_id = ?")
        .get(admin.businessId);
      expect(row).toEqual({
        updated_by: staff.userId,
        created_at: "2026-12-11T10:01:30.000Z",
        updated_at: "2026-12-11T10:01:30.000Z",
      });
    });
  });
});
