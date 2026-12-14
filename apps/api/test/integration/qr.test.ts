import { randomUUID } from "node:crypto";

import { DEFAULT_QR_DESIGN, apiRoutes } from "@cartela/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  call,
  createBusiness,
  createTestApp,
  errorCode,
  insertStaffMember,
  registerUser,
  type TestApp,
} from "../helpers/test-app";

type Row = { business_id: string; design: string; updated_by: string | null; created_at: string; updated_at: string };

const JSON_HEADERS = { "content-type": "application/json" };

/** Diseño válido y distinto del por defecto (colores en minúsculas y título con espacios). */
function customDesign(overrides: Record<string, unknown> = {}) {
  return {
    ...DEFAULT_QR_DESIGN,
    foreground: "#1f4e79",
    module_style: "dots",
    title_text: "  Escanea la carta ",
    title_position: "bottom",
    icon: "preset",
    icon_preset: "copa",
    icon_size: 0.25,
    ...overrides,
  };
}

/** Diseño normalizado tal y como debe devolverlo la API (mayúsculas, título recortado). */
const NORMALIZED = {
  ...DEFAULT_QR_DESIGN,
  foreground: "#1F4E79",
  module_style: "dots",
  title_text: "Escanea la carta",
  title_position: "bottom",
  icon: "preset",
  icon_preset: "copa",
  icon_size: 0.25,
};

describe("diseño del QR", () => {
  let t: TestApp;
  let admin: { token: string; userId: string };
  let staff: { token: string; userId: string };
  let business: { id: string; slug: string };

  beforeAll(async () => {
    t = await createTestApp();
    admin = await registerUser(t, "admin-qr@example.test");
    staff = await registerUser(t, "staff-qr@example.test");
    business = await createBusiness(t, admin.token, "bar-qr");
    insertStaffMember(t, business.id, staff.userId);
  });

  afterAll(async () => {
    await t.close();
  });

  function rowOf(businessId: string): Row | undefined {
    return t.sqlite.prepare("SELECT * FROM qr_designs WHERE business_id = ?").get(businessId) as Row | undefined;
  }

  describe("por defecto y persistencia", () => {
    it("sin diseño guardado devuelve el diseño por defecto", async () => {
      const response = await call(t, "GET", apiRoutes.qrDesign(business.id), { token: admin.token });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ design: DEFAULT_QR_DESIGN, updated_at: null });
      expect(response.json().design).toMatchObject({ icon: "preset", icon_preset: "cartela" });
    });

    it("icon_preset cartela se guarda y se devuelve tal cual", async () => {
      const local = await createBusiness(t, admin.token, "bar-qr-cartela");
      const body = customDesign({ icon_preset: "cartela" });
      const saved = await call(t, "PUT", apiRoutes.qrDesign(local.id), { token: admin.token, body });
      expect(saved.statusCode).toBe(200);
      expect(saved.json().design).toEqual({ ...NORMALIZED, icon_preset: "cartela" });
      expect(JSON.parse(rowOf(local.id)!.design)).toMatchObject({ icon: "preset", icon_preset: "cartela" });
    });

    it("PUT guarda el diseño normalizado y GET (admin y staff) devuelve exactamente lo mismo", async () => {
      const saved = await call(t, "PUT", apiRoutes.qrDesign(business.id), {
        token: admin.token,
        body: customDesign(),
      });
      expect(saved.statusCode).toBe(200);
      expect(saved.json()).toEqual({ design: NORMALIZED, updated_at: t.clock.now().toISOString() });

      const asAdmin = await call(t, "GET", apiRoutes.qrDesign(business.id), { token: admin.token });
      const asStaff = await call(t, "GET", apiRoutes.qrDesign(business.id), { token: staff.token });
      expect(asAdmin.statusCode).toBe(200);
      expect(asAdmin.json()).toEqual(saved.json());
      expect(asStaff.json()).toEqual(saved.json());
    });

    it("guardar DEFAULT_QR_DESIGN (restablecer) devuelve el por defecto con updated_at no nulo", async () => {
      const reset = await call(t, "PUT", apiRoutes.qrDesign(business.id), {
        token: admin.token,
        body: DEFAULT_QR_DESIGN,
      });
      expect(reset.statusCode).toBe(200);
      expect(reset.json()).toEqual({ design: DEFAULT_QR_DESIGN, updated_at: t.clock.now().toISOString() });

      const read = await call(t, "GET", apiRoutes.qrDesign(business.id), { token: staff.token });
      expect(read.json()).toEqual({ design: DEFAULT_QR_DESIGN, updated_at: t.clock.now().toISOString() });
    });
  });

  describe("upsert", () => {
    it("un segundo PUT sustituye la fila: created_at se conserva, updated_at avanza", async () => {
      const fresh = await createBusiness(t, admin.token, "bar-qr-upsert");
      const t0 = t.clock.now().toISOString();
      const first = await call(t, "PUT", apiRoutes.qrDesign(fresh.id), {
        token: admin.token,
        body: customDesign(),
      });
      expect(first.statusCode).toBe(200);

      t.clock.advance(60_000);
      const second = customDesign({ foreground: "#2E7D32", title_text: "Carta", icon: "none", icon_size: 0.2 });
      const t1 = t.clock.now().toISOString();
      const put = await call(t, "PUT", apiRoutes.qrDesign(fresh.id), { token: admin.token, body: second });
      expect(put.statusCode).toBe(200);
      expect(put.json()).toEqual({
        design: { ...second, title_text: "Carta", foreground: "#2E7D32" },
        updated_at: t1,
      });

      const rows = t.sqlite.prepare("SELECT * FROM qr_designs WHERE business_id = ?").all(fresh.id) as Row[];
      expect(rows).toHaveLength(1);
      const row = rows[0];
      if (!row) throw new Error("no hay fila en qr_designs");
      expect(row).toMatchObject({ created_at: t0, updated_at: t1 });
      expect(JSON.parse(row.design)).toEqual({ ...second, title_text: "Carta", foreground: "#2E7D32" });

      const read = await call(t, "GET", apiRoutes.qrDesign(fresh.id), { token: admin.token });
      expect(read.json()).toEqual(put.json());
    });
  });

  describe("updated_by", () => {
    it("registra al admin tras su PUT y al staff tras el suyo", async () => {
      const fresh = await createBusiness(t, admin.token, "bar-qr-autor");
      insertStaffMember(t, fresh.id, staff.userId);

      await call(t, "PUT", apiRoutes.qrDesign(fresh.id), { token: admin.token, body: customDesign() });
      expect(rowOf(fresh.id)?.updated_by).toBe(admin.userId);

      await call(t, "PUT", apiRoutes.qrDesign(fresh.id), { token: staff.token, body: customDesign() });
      expect(rowOf(fresh.id)?.updated_by).toBe(staff.userId);
    });
  });

  describe("JSON guardado que no valida (UPDATE directo en BD)", () => {
    let local: { id: string };

    beforeAll(async () => {
      local = await createBusiness(t, admin.token, "bar-qr-corrupto");
      await call(t, "PUT", apiRoutes.qrDesign(local.id), { token: admin.token, body: customDesign() });
    });

    it.each([
      ["versión desconocida", '{"version":99}'],
      ["objeto vacío", "{}"],
      ["clave extra", JSON.stringify({ ...NORMALIZED, extra: true })],
      ["contraste bajo", JSON.stringify({ ...NORMALIZED, foreground: "#EEEEEE" })],
    ])("%s → GET 200 con el diseño por defecto y updated_at null", async (_name, stored) => {
      t.sqlite.prepare("UPDATE qr_designs SET design = ? WHERE business_id = ?").run(stored, local.id);
      const response = await call(t, "GET", apiRoutes.qrDesign(local.id), { token: admin.token });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ design: DEFAULT_QR_DESIGN, updated_at: null });
    });

    it("diseño válido guardado con colores en minúsculas → GET lo devuelve normalizado con el updated_at guardado", async () => {
      const stored = JSON.stringify({ ...NORMALIZED, foreground: "#1f4e79", background: "#ffffff" });
      const storedUpdatedAt = "2026-01-02T03:04:05.000Z";
      t.sqlite
        .prepare("UPDATE qr_designs SET design = ?, updated_at = ? WHERE business_id = ?")
        .run(stored, storedUpdatedAt, local.id);
      const response = await call(t, "GET", apiRoutes.qrDesign(local.id), { token: admin.token });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ design: NORMALIZED, updated_at: storedUpdatedAt });
    });

    it("diseño guardado con el por defecto anterior (sin icono, cubiertos) → GET lo devuelve sin cambios", async () => {
      const previousDefault = { ...DEFAULT_QR_DESIGN, icon: "none", icon_preset: "cubiertos" };
      const storedUpdatedAt = "2026-01-02T03:04:05.000Z";
      t.sqlite
        .prepare("UPDATE qr_designs SET design = ?, updated_at = ? WHERE business_id = ?")
        .run(JSON.stringify(previousDefault), storedUpdatedAt, local.id);
      const response = await call(t, "GET", apiRoutes.qrDesign(local.id), { token: admin.token });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ design: previousDefault, updated_at: storedUpdatedAt });
    });
  });

  describe("aislamiento por tenant", () => {
    let a: { token: string; userId: string };
    let b: { token: string; userId: string };
    let s1: { token: string; userId: string };
    let n1: { id: string };
    let n2: { id: string };
    let n3: { id: string };
    const dA = customDesign({ foreground: "#0B3D91", title_text: "Bar A" });
    const dB = customDesign({ foreground: "#7A1F1F", title_text: "Bar B", title_position: "top" });

    beforeAll(async () => {
      a = await registerUser(t, "a-iso-qr@example.test");
      b = await registerUser(t, "b-iso-qr@example.test");
      s1 = await registerUser(t, "s1-iso-qr@example.test");
      n1 = await createBusiness(t, a.token, "iso-qr-n1");
      n2 = await createBusiness(t, b.token, "iso-qr-n2");
      n3 = await createBusiness(t, b.token, "iso-qr-n3");
      insertStaffMember(t, n1.id, s1.userId);
      await call(t, "PUT", apiRoutes.qrDesign(n1.id), { token: a.token, body: dA });
      await call(t, "PUT", apiRoutes.qrDesign(n2.id), { token: b.token, body: dB });
    });

    it("cada admin ve su propio diseño", async () => {
      const ownA = await call(t, "GET", apiRoutes.qrDesign(n1.id), { token: a.token });
      const ownB = await call(t, "GET", apiRoutes.qrDesign(n2.id), { token: b.token });
      expect(ownA.json()).toMatchObject({ design: { foreground: "#0B3D91", title_text: "Bar A" } });
      expect(ownB.json()).toMatchObject({ design: { foreground: "#7A1F1F", title_text: "Bar B" } });
    });

    it("A no puede leer ni escribir N2 (404 not_member) y la fila de N2 no cambia", async () => {
      const before = t.sqlite.prepare("SELECT * FROM qr_designs WHERE business_id = ?").all(n2.id);
      expect(before).toHaveLength(1);

      const read = await call(t, "GET", apiRoutes.qrDesign(n2.id), { token: a.token });
      const write = await call(t, "PUT", apiRoutes.qrDesign(n2.id), {
        token: a.token,
        body: customDesign({ foreground: "#000001", title_text: "Intruso" }),
      });
      expect([read.statusCode, errorCode(read)]).toEqual([404, "not_member"]);
      expect([write.statusCode, errorCode(write)]).toEqual([404, "not_member"]);

      const after = t.sqlite.prepare("SELECT * FROM qr_designs WHERE business_id = ?").all(n2.id);
      expect(after).toEqual(before);

      const stillB = await call(t, "GET", apiRoutes.qrDesign(n2.id), { token: b.token });
      expect(stillB.json()).toMatchObject({ design: { foreground: "#7A1F1F", title_text: "Bar B" } });
    });

    it("el staff de N1 no accede a N2 (404 not_member)", async () => {
      const read = await call(t, "GET", apiRoutes.qrDesign(n2.id), { token: s1.token });
      const write = await call(t, "PUT", apiRoutes.qrDesign(n2.id), { token: s1.token, body: dA });
      expect([read.statusCode, errorCode(read)]).toEqual([404, "not_member"]);
      expect([write.statusCode, errorCode(write)]).toEqual([404, "not_member"]);
    });

    it("A no puede escribir en N3 (de B, sin fila): 404 y sigue sin fila", async () => {
      const write = await call(t, "PUT", apiRoutes.qrDesign(n3.id), { token: a.token, body: dA });
      expect([write.statusCode, errorCode(write)]).toEqual([404, "not_member"]);
      const count = t.sqlite.prepare("SELECT COUNT(*) AS n FROM qr_designs WHERE business_id = ?").get(n3.id);
      expect(count).toEqual({ n: 0 });
    });

    it("negocio inexistente (UUID): GET y PUT → 404 not_member", async () => {
      const url = apiRoutes.qrDesign(randomUUID());
      const read = await call(t, "GET", url, { token: a.token });
      const write = await call(t, "PUT", url, { token: a.token, body: dA });
      expect([read.statusCode, errorCode(read)]).toEqual([404, "not_member"]);
      expect([write.statusCode, errorCode(write)]).toEqual([404, "not_member"]);
    });

    it("id que no es UUID no provoca 500", async () => {
      const url = "/v1/businesses/no-es-uuid/qr-design";
      const read = await call(t, "GET", url, { token: a.token });
      const write = await call(t, "PUT", url, { token: a.token, body: dA });
      // Observado: 404 not_member (no 400 ni 500). Se fija el valor real.
      expect([read.statusCode, errorCode(read)]).toEqual([404, "not_member"]);
      expect([write.statusCode, errorCode(write)]).toEqual([404, "not_member"]);
    });
  });

  describe("roles", () => {
    let local: { id: string };
    let owner: { token: string; userId: string };
    let member: { token: string; userId: string };

    beforeAll(async () => {
      owner = await registerUser(t, "roles-admin-qr@example.test");
      member = await registerUser(t, "roles-staff-qr@example.test");
      local = await createBusiness(t, owner.token, "roles-qr");
      insertStaffMember(t, local.id, member.userId);
    });

    it.each([
      ["admin", () => owner],
      ["staff", () => member],
    ])("%s puede leer (200) y guardar (200)", async (_role, who) => {
      const { token } = who();
      const read = await call(t, "GET", apiRoutes.qrDesign(local.id), { token });
      expect(read.statusCode).toBe(200);
      const write = await call(t, "PUT", apiRoutes.qrDesign(local.id), { token, body: customDesign() });
      expect(write.statusCode).toBe(200);
    });
  });

  describe("autenticación y cliente", () => {
    let local: { id: string };
    let admin2: { token: string; userId: string };

    beforeAll(async () => {
      admin2 = await registerUser(t, "auth-admin-qr@example.test");
      local = await createBusiness(t, admin2.token, "auth-qr");
    });

    it("sin token: GET y PUT → 401 not_authenticated", async () => {
      const read = await call(t, "GET", apiRoutes.qrDesign(local.id));
      const write = await call(t, "PUT", apiRoutes.qrDesign(local.id), { body: customDesign() });
      expect([read.statusCode, errorCode(read)]).toEqual([401, "not_authenticated"]);
      expect([write.statusCode, errorCode(write)]).toEqual([401, "not_authenticated"]);
    });

    it("Bearer inventado: GET y PUT → 401", async () => {
      const bogus = "token-inventado-que-no-existe";
      const read = await call(t, "GET", apiRoutes.qrDesign(local.id), { token: bogus });
      const write = await call(t, "PUT", apiRoutes.qrDesign(local.id), { token: bogus, body: customDesign() });
      expect([read.statusCode, errorCode(read)]).toEqual([401, "not_authenticated"]);
      expect([write.statusCode, errorCode(write)]).toEqual([401, "not_authenticated"]);
    });

    it("sin X-Internal-Key → 403 forbidden_client", async () => {
      const read = await call(t, "GET", apiRoutes.qrDesign(local.id), { token: admin2.token, internalKey: null });
      const write = await call(t, "PUT", apiRoutes.qrDesign(local.id), {
        token: admin2.token,
        internalKey: null,
        body: customDesign(),
      });
      expect([read.statusCode, errorCode(read)]).toEqual([403, "forbidden_client"]);
      expect([write.statusCode, errorCode(write)]).toEqual([403, "forbidden_client"]);
    });

    it("X-Internal-Key incorrecta → 403 forbidden_client", async () => {
      const wrong = "clave-incorrecta-0123456789-abcdefghijkl";
      const read = await call(t, "GET", apiRoutes.qrDesign(local.id), { token: admin2.token, internalKey: wrong });
      const write = await call(t, "PUT", apiRoutes.qrDesign(local.id), {
        token: admin2.token,
        internalKey: wrong,
        body: customDesign(),
      });
      expect([read.statusCode, errorCode(read)]).toEqual([403, "forbidden_client"]);
      expect([write.statusCode, errorCode(write)]).toEqual([403, "forbidden_client"]);
    });
  });

  describe("validación del body en PUT", () => {
    let local: { id: string };
    let owner: { token: string; userId: string };

    beforeAll(async () => {
      owner = await registerUser(t, "validacion-admin-qr@example.test");
      local = await createBusiness(t, owner.token, "validacion-qr");
      await call(t, "PUT", apiRoutes.qrDesign(local.id), { token: owner.token, body: customDesign() });
    });

    function put(body: unknown, headers?: Record<string, string>) {
      return call(t, "PUT", apiRoutes.qrDesign(local.id), { token: owner.token, body, headers });
    }

    function storedRow(): unknown {
      return t.sqlite.prepare("SELECT * FROM qr_designs WHERE business_id = ?").get(local.id);
    }

    it.each([
      ["string JSON", '"hola"'],
      ["número", "1"],
      ["null", "null"],
      ["array", "[]"],
      ["booleano", "true"],
    ])("body %s → 400 validation_failed y la fila no cambia", async (_name, raw) => {
      const before = storedRow();
      const response = await put(raw, JSON_HEADERS);
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("validation_failed");
      expect(storedRow()).toEqual(before);
    });

    it("sin body → 400 validation_failed y la fila no cambia", async () => {
      const before = storedRow();
      const response = await put(undefined);
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("validation_failed");
      expect(storedRow()).toEqual(before);
    });

    it("varios campos inválidos a la vez → field_errors por campo", async () => {
      const before = storedRow();
      const response = await put(
        customDesign({ background: "blanco", title_text: "x".repeat(41), module_style: "x", icon_size: 0.5 }),
      );
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ error: { code: "invalid_color" } });
      expect(response.json().error.field_errors).toEqual({
        background: "invalid_color",
        title_text: "invalid_qr_title",
        module_style: "invalid_qr_design",
        icon_size: "invalid_qr_design",
      });
      expect(storedRow()).toEqual(before);
    });

    it("falta icon_size → field_errors.icon_size = invalid_qr_design", async () => {
      const withoutSize: Record<string, unknown> = { ...customDesign() };
      delete withoutSize.icon_size;
      const response = await put(withoutSize);
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ error: { field_errors: { icon_size: "invalid_qr_design" } } });
    });

    it("clave desconocida → invalid_qr_design", async () => {
      const response = await put({ ...customDesign(), sombra: true });
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("invalid_qr_design");
    });

    it("contraste bajo (#B8B8B8 sobre blanco) → qr_low_contrast en foreground", async () => {
      const response = await put(customDesign({ foreground: "#B8B8B8" }));
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        error: { code: "qr_low_contrast", field_errors: { foreground: "qr_low_contrast" } },
      });
    });

    it("contraste justo (#B7B7B7 sobre blanco) → 200", async () => {
      const response = await put(customDesign({ foreground: "#B7B7B7" }));
      expect(response.statusCode).toBe(200);
    });

    it("título vacío con title_position top → invalid_qr_title en title_text", async () => {
      const response = await put(customDesign({ title_text: "   ", title_position: "top" }));
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        error: { code: "invalid_qr_title", field_errors: { title_text: "invalid_qr_title" } },
      });
    });

    it("título de 40 caracteres → 200", async () => {
      const response = await put(customDesign({ title_text: "x".repeat(40), title_position: "top" }));
      expect(response.statusCode).toBe(200);
    });

    it("título de 41 caracteres → 400", async () => {
      const response = await put(customDesign({ title_text: "x".repeat(41), title_position: "top" }));
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ error: { field_errors: { title_text: "invalid_qr_title" } } });
    });

    it("título con caracteres de control en medio → 400 invalid_qr_title y la fila no cambia", async () => {
      const before = storedRow();
      const response = await put(customDesign({ title_text: "Hola\u0001\u000Bcarta", title_position: "top" }));
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        error: { code: "invalid_qr_title", field_errors: { title_text: "invalid_qr_title" } },
      });
      expect(storedRow()).toEqual(before);
    });

    it("clave __proto__ en el body → 4xx, nada guardado y sin contaminar el prototipo", async () => {
      const before = storedRow();
      const raw = `{"__proto__":{"polluted":true},${JSON.stringify(DEFAULT_QR_DESIGN).slice(1)}`;
      const response = await put(raw, JSON_HEADERS);
      // Observado: 400 validation_failed (la clave desconocida "__proto__" no pasa el esquema estricto).
      expect([response.statusCode, errorCode(response)]).toEqual([400, "validation_failed"]);
      expect(storedRow()).toEqual(before);
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    });
  });

  describe("base de datos", () => {
    it("borrar el negocio elimina su diseño (ON DELETE CASCADE)", async () => {
      const owner = await registerUser(t, "borrar-negocio-qr@example.test");
      const local = await createBusiness(t, owner.token, "borrar-negocio-qr");
      await call(t, "PUT", apiRoutes.qrDesign(local.id), { token: owner.token, body: customDesign() });
      expect(t.sqlite.prepare("SELECT COUNT(*) AS n FROM qr_designs WHERE business_id = ?").get(local.id)).toEqual({
        n: 1,
      });

      t.sqlite.prepare("DELETE FROM businesses WHERE id = ?").run(local.id);
      expect(t.sqlite.prepare("SELECT COUNT(*) AS n FROM qr_designs WHERE business_id = ?").get(local.id)).toEqual({
        n: 0,
      });
    });

    it("borrar el usuario que guardó el último diseño deja updated_by NULL y el diseño sigue legible", async () => {
      const admin = await registerUser(t, "autor-admin-qr@example.test");
      const staffUser = await registerUser(t, "autor-staff-qr@example.test");
      const local = await createBusiness(t, admin.token, "autor-qr");
      insertStaffMember(t, local.id, staffUser.userId);

      await call(t, "PUT", apiRoutes.qrDesign(local.id), { token: admin.token, body: customDesign() });
      const saved = await call(t, "PUT", apiRoutes.qrDesign(local.id), {
        token: staffUser.token,
        body: customDesign({ title_text: "Del staff" }),
      });
      expect(saved.statusCode).toBe(200);

      t.sqlite.prepare("DELETE FROM users WHERE id = ?").run(staffUser.userId);

      const row = t.sqlite.prepare("SELECT updated_by FROM qr_designs WHERE business_id = ?").get(local.id);
      expect(row).toEqual({ updated_by: null });
      const read = await call(t, "GET", apiRoutes.qrDesign(local.id), { token: admin.token });
      expect(read.statusCode).toBe(200);
      expect(read.json()).toEqual(saved.json());
    });

    describe("CHECK de design", () => {
      let local: { id: string };
      let owner: { token: string; userId: string };

      beforeAll(async () => {
        owner = await registerUser(t, "check-qr@example.test");
        local = await createBusiness(t, owner.token, "check-qr");
      });

      const insertSql =
        "INSERT INTO qr_designs (business_id, design, updated_by, created_at, updated_at) VALUES (?, ?, NULL, ?, ?)";

      it.each([
        ["array", "[1,2]"],
        ["string", '"texto"'],
        ["número", "123"],
        ["null", "null"],
        ["no JSON", "no json"],
      ])("INSERT con design %s → CHECK constraint failed", (_name, design) => {
        const now = t.clock.now().toISOString();
        expect(() => t.sqlite.prepare(insertSql).run(local.id, design, now, now)).toThrow(
          /CHECK constraint failed/,
        );
        expect(t.sqlite.prepare("SELECT COUNT(*) AS n FROM qr_designs WHERE business_id = ?").get(local.id)).toEqual({
          n: 0,
        });
      });

      it.each([
        ["array", "[1,2]"],
        ["string", '"texto"'],
        ["número", "123"],
        ["null", "null"],
        ["no JSON", "no json"],
      ])("UPDATE a design %s → CHECK constraint failed y la fila no cambia", async (_name, design) => {
        await call(t, "PUT", apiRoutes.qrDesign(local.id), { token: owner.token, body: customDesign() });
        const before = t.sqlite.prepare("SELECT * FROM qr_designs WHERE business_id = ?").get(local.id);
        expect(() =>
          t.sqlite.prepare("UPDATE qr_designs SET design = ? WHERE business_id = ?").run(design, local.id),
        ).toThrow(/CHECK constraint failed/);
        expect(t.sqlite.prepare("SELECT * FROM qr_designs WHERE business_id = ?").get(local.id)).toEqual(before);
      });

      it("INSERT con design '{}' lo acepta la BD (solo exige objeto JSON)", async () => {
        const empty = await createBusiness(t, owner.token, "check-qr-vacio");
        const now = t.clock.now().toISOString();
        expect(() => t.sqlite.prepare(insertSql).run(empty.id, "{}", now, now)).not.toThrow();
        expect(t.sqlite.prepare("SELECT design FROM qr_designs WHERE business_id = ?").get(empty.id)).toEqual({
          design: "{}",
        });
      });
    });
  });
});
