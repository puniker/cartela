import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  IMAGE_BYTES,
  call,
  createBusiness,
  createTestApp,
  errorCode,
  insertStaffMember,
  registerUser,
  type TestApp,
} from "../helpers/test-app";

type BusinessSummary = {
  id: string;
  name: string;
  slug: string;
  logo_path: string | null;
  location: string | null;
  template_id: string;
  primary_color: string;
  accent_color: string | null;
  background_color: string | null;
  font_family: string | null;
  default_language: string;
  enabled_languages: string[];
  plan: string;
  is_published: boolean;
};

describe("negocios", () => {
  let t: TestApp;
  let owner: { token: string; userId: string };
  let other: { token: string; userId: string };

  beforeAll(async () => {
    t = await createTestApp();
    owner = await registerUser(t, "duena@example.test");
    other = await registerUser(t, "otro@example.test");
  });

  afterAll(async () => {
    await t.close();
  });

  describe("alta", () => {
    it("crea el negocio con los valores por defecto y el creador como admin", async () => {
      const response = await call(t, "POST", "/v1/businesses", {
        token: owner.token,
        body: { name: "  Bar Pepe  ", slug: "  Bar-Pepe ", location: "  Bilbao " },
      });
      expect(response.statusCode).toBe(201);
      const business = response.json() as BusinessSummary;
      expect(business).toEqual({
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        name: "Bar Pepe",
        slug: "bar-pepe",
        logo_path: null,
        location: "Bilbao",
        template_id: "mantel",
        primary_color: "#1F4E79",
        accent_color: null,
        background_color: null,
        font_family: null,
        default_language: "es",
        enabled_languages: ["es", "en"],
        plan: "free",
        is_published: true,
        daily_reset_enabled: false,
      });
      const me = await call(t, "GET", "/v1/me", { token: owner.token });
      expect((me.json() as { memberships: unknown[] }).memberships).toEqual([{ role: "admin", business }]);
      expect((await call(t, "GET", `/v1/businesses/${business.id}`, { token: owner.token })).json()).toEqual(business);
    });

    it("sin sesión → 401", async () => {
      const response = await call(t, "POST", "/v1/businesses", { body: { name: "X", slug: "sin-sesion" } });
      expect(response.statusCode).toBe(401);
    });

    it.each([
      [{ name: "   ", slug: "nombre-vacio" }, "invalid_name"],
      [{ name: "x".repeat(81), slug: "nombre-largo" }, "invalid_name"],
      [{ name: "Bar", slug: "ubicacion-larga", location: "x".repeat(201) }, "invalid_location"],
      [{ name: "Bar", slug: "ab" }, "slug_invalid"],
      [{ name: "Bar", slug: "bar--pepe" }, "slug_invalid"],
      [{ name: "Bar", slug: "bar_pepe" }, "slug_invalid"],
      [{ name: "Bar", slug: "c" }, "slug_invalid"],
      [{ name: "Bar", slug: "panel" }, "slug_reserved"],
      [{ name: "Bar", slug: "ADMIN" }, "slug_reserved"],
    ])("%j → %s", async (body, code) => {
      const response = await call(t, "POST", "/v1/businesses", { token: owner.token, body });
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe(code);
    });

    it("slug ocupado (sin distinguir mayúsculas) → 409 slug_taken", async () => {
      const response = await call(t, "POST", "/v1/businesses", { token: other.token, body: { name: "Otro", slug: "BAR-PEPE" } });
      expect(response.statusCode).toBe(409);
      expect(errorCode(response)).toBe("slug_taken");
    });

    it("ubicación vacía se guarda como null", async () => {
      const response = await call(t, "POST", "/v1/businesses", {
        token: other.token,
        body: { name: "Sin ubicación", slug: "sin-ubicacion", location: "   " },
      });
      expect((response.json() as BusinessSummary).location).toBeNull();
    });
  });

  describe("slug: disponibilidad, cambio y redirecciones", () => {
    let business: BusinessSummary;

    beforeAll(async () => {
      const created = await createBusiness(t, owner.token, "slug-original");
      business = (await call(t, "GET", `/v1/businesses/${created.id}`, { token: owner.token })).json() as BusinessSummary;
    });

    it("availability: razones de formato, reservado y ocupado", async () => {
      const check = async (query: string, token = owner.token) =>
        (await call(t, "GET", `/v1/slugs/availability?${query}`, { token })).json();
      expect(await check("slug=libre-del-todo")).toEqual({ available: true, reason: null });
      expect(await check("slug=No%20Vale")).toEqual({ available: false, reason: "slug_invalid" });
      expect(await check("slug=registro")).toEqual({ available: false, reason: "slug_reserved" });
      expect(await check("slug=slug-original")).toEqual({ available: false, reason: "slug_taken" });
      // El propio negocio puede conservar su slug.
      expect(await check(`slug=slug-original&business_id=${business.id}`)).toEqual({ available: true, reason: null });
      // business_id de un negocio ajeno no cuenta.
      expect(await check(`slug=slug-original&business_id=${business.id}`, other.token)).toEqual({
        available: false,
        reason: "slug_taken",
      });
      expect((await call(t, "GET", "/v1/slugs/availability?slug=x")).statusCode).toBe(401);
      const badId = await call(t, "GET", "/v1/slugs/availability?slug=hola&business_id=no-uuid", { token: owner.token });
      expect(errorCode(badId)).toBe("validation_failed");
    });

    it("cambiar el slug devuelve previous_slug y deja una redirección", async () => {
      const response = await call(t, "PATCH", `/v1/businesses/${business.id}`, {
        token: owner.token,
        body: { slug: "slug-nuevo" },
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ business: { slug: "slug-nuevo" }, previous_slug: "slug-original" });
      expect(t.sqlite.prepare("SELECT old_slug FROM slug_redirects WHERE business_id = ?").all(business.id)).toEqual([
        { old_slug: "slug-original" },
      ]);

      // Otro negocio no puede quedarse el slug antiguo (protege los QR impresos).
      const steal = await call(t, "POST", "/v1/businesses", { token: other.token, body: { name: "Ladrón", slug: "slug-original" } });
      expect(errorCode(steal)).toBe("slug_taken");
    });

    it("mismo slug → sin cambios y previous_slug null", async () => {
      const response = await call(t, "PATCH", `/v1/businesses/${business.id}`, { token: owner.token, body: { slug: "SLUG-NUEVO" } });
      expect(response.json()).toMatchObject({ business: { slug: "slug-nuevo" }, previous_slug: null });
    });

    it("volver al slug antiguo propio está permitido y borra esa redirección", async () => {
      const back = await call(t, "PATCH", `/v1/businesses/${business.id}`, { token: owner.token, body: { slug: "slug-original" } });
      expect(back.statusCode).toBe(200);
      expect(back.json()).toMatchObject({ previous_slug: "slug-nuevo" });
      expect(t.sqlite.prepare("SELECT old_slug FROM slug_redirects WHERE business_id = ?").all(business.id)).toEqual([
        { old_slug: "slug-nuevo" },
      ]);
    });

    it("PATCH vacío no cambia nada", async () => {
      const before = t.sqlite.prepare("SELECT updated_at FROM businesses WHERE id = ?").get(business.id);
      t.clock.advance(1000);
      const response = await call(t, "PATCH", `/v1/businesses/${business.id}`, { token: owner.token, body: {} });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ business: { slug: "slug-original" }, previous_slug: null });
      expect(t.sqlite.prepare("SELECT updated_at FROM businesses WHERE id = ?").get(business.id)).toEqual(before);
    });
  });

  describe("ajustes: plantilla, color e idiomas", () => {
    let id: string;

    beforeAll(async () => {
      id = (await createBusiness(t, owner.token, "ajustes")).id;
    });

    const patch = (body: unknown) => call(t, "PATCH", `/v1/businesses/${id}`, { token: owner.token, body });

    it("plantilla gratuita sí; premium con plan free → 403 premium_template; inexistente → template_not_found", async () => {
      for (const template of ["noche", "manana", "mantel"]) {
        expect((await patch({ template_id: template })).json()).toMatchObject({ business: { template_id: template } });
      }
      for (const template of ["pizarra", "terraza", "vermut", "mercado"]) {
        const premium = await patch({ template_id: template });
        expect(premium.statusCode).toBe(403);
        expect(errorCode(premium)).toBe("premium_template");
      }
      // Las plantillas retiradas en V5 ya no existen.
      for (const template of ["no-existe", "clasica", "moderna", "minimal"]) {
        const missing = await patch({ template_id: template });
        expect(missing.statusCode).toBe(400);
        expect(errorCode(missing)).toBe("template_not_found");
      }
      expect(t.sqlite.prepare("SELECT template_id FROM businesses WHERE id = ?").get(id)).toEqual({ template_id: "mantel" });
    });

    it("con plan pro se permite la plantilla premium", async () => {
      t.sqlite.prepare("UPDATE businesses SET plan = 'pro' WHERE id = ?").run(id);
      expect((await patch({ template_id: "terraza" })).statusCode).toBe(200);
      t.sqlite.prepare("UPDATE businesses SET plan = 'free', template_id = 'mantel' WHERE id = ?").run(id);
    });

    it("color: se normaliza a mayúsculas; formato no válido → invalid_color", async () => {
      expect((await patch({ primary_color: "#a1b2c3" })).json()).toMatchObject({ business: { primary_color: "#A1B2C3" } });
      for (const color of ["red", "#12345", "#1234567", "#GGGGGG"]) {
        expect(errorCode(await patch({ primary_color: color }))).toBe("invalid_color");
      }
    });

    it("diseño: acento, fondo y tipografía se guardan, se leen en /v1/me y null los restablece", async () => {
      const saved = await patch({ accent_color: "#c0ffee", background_color: "#FAF7F0", font_family: "rounded" });
      expect(saved.statusCode).toBe(200);
      const design = { accent_color: "#C0FFEE", background_color: "#FAF7F0", font_family: "rounded" };
      expect(saved.json()).toMatchObject({ business: design, previous_slug: null });
      expect((await call(t, "GET", `/v1/businesses/${id}`, { token: owner.token })).json()).toMatchObject(design);
      const me = (await call(t, "GET", "/v1/me", { token: owner.token })).json() as {
        memberships: { business: BusinessSummary }[];
      };
      expect(me.memberships.find((m) => m.business.id === id)?.business).toMatchObject(design);

      // Solo cambian las claves presentes.
      expect((await patch({ font_family: "serif" })).json()).toMatchObject({ business: { ...design, font_family: "serif" } });

      const reset = await patch({ accent_color: null, background_color: null, font_family: null });
      expect(reset.json()).toMatchObject({ business: { accent_color: null, background_color: null, font_family: null } });
    });

    it("diseño: color no válido → 400 invalid_color y tipografía fuera de lista → 400 invalid_font, con field_errors", async () => {
      for (const field of ["accent_color", "background_color"]) {
        for (const color of ["red", "#12345", "#GGGGGG", "", 123]) {
          const response = await patch({ [field]: color });
          expect(response.statusCode).toBe(400);
          expect(response.json()).toMatchObject({ error: { code: "invalid_color", field_errors: { [field]: "invalid_color" } } });
        }
      }
      for (const font of ["comic", "", "SERIF", 1]) {
        const response = await patch({ font_family: font });
        expect(response.statusCode).toBe(400);
        expect(response.json()).toMatchObject({ error: { code: "invalid_font", field_errors: { font_family: "invalid_font" } } });
      }
    });

    it("idiomas: se deduplican y ordenan en orden canónico", async () => {
      const response = await patch({ enabled_languages: ["fr", "es", "en", "fr", "eu"] });
      expect(response.json()).toMatchObject({ business: { enabled_languages: ["es", "eu", "en", "fr"], default_language: "es" } });
    });

    it("idiomas: sin es, idioma desconocido o default fuera de los activos → invalid_languages", async () => {
      expect(errorCode(await patch({ enabled_languages: ["en", "fr"] }))).toBe("invalid_languages");
      expect(errorCode(await patch({ enabled_languages: ["es", "pt"] }))).toBe("invalid_languages");
      expect(errorCode(await patch({ default_language: "de" }))).toBe("invalid_languages");
      expect(errorCode(await patch({ enabled_languages: ["es", "de"], default_language: "en" }))).toBe("invalid_languages");
      // Quitar el idioma que es el predeterminado.
      expect((await patch({ enabled_languages: ["es", "en"], default_language: "en" })).statusCode).toBe(200);
      expect(errorCode(await patch({ enabled_languages: ["es"] }))).toBe("invalid_languages");
    });

    it("default_language y enabled_languages juntos", async () => {
      const response = await patch({ enabled_languages: ["es", "gl"], default_language: "gl" });
      expect(response.json()).toMatchObject({ business: { enabled_languages: ["es", "gl"], default_language: "gl" } });
    });

    it("nombre, ubicación y publicación", async () => {
      const response = await patch({ name: " Nuevo nombre ", location: "", is_published: false });
      expect(response.json()).toMatchObject({ business: { name: "Nuevo nombre", location: null, is_published: false } });
      expect(errorCode(await patch({ name: "" }))).toBe("invalid_name");
    });
  });

  describe("logo", () => {
    let id: string;

    function putFile(key: string): void {
      const full = path.join(t.storageDir, key);
      mkdirSync(path.dirname(full), { recursive: true });
      writeFileSync(full, IMAGE_BYTES.png);
    }

    beforeAll(async () => {
      id = (await createBusiness(t, owner.token, "con-logo")).id;
    });

    it("asigna un logo existente de su carpeta y al reemplazarlo borra el anterior", async () => {
      const first = `logos/${id}/logo-1-aaaaaa.png`;
      const second = `logos/${id}/logo-2-bbbbbb.png`;
      putFile(first);
      putFile(second);

      const set = await call(t, "PUT", `/v1/businesses/${id}/logo`, { token: owner.token, body: { path: first } });
      expect(set.statusCode).toBe(200);
      expect((set.json() as BusinessSummary).logo_path).toBe(first);

      await call(t, "PUT", `/v1/businesses/${id}/logo`, { token: owner.token, body: { path: second } });
      expect(existsSync(path.join(t.storageDir, first))).toBe(false);

      const removed = await call(t, "PUT", `/v1/businesses/${id}/logo`, { token: owner.token, body: { path: null } });
      expect((removed.json() as BusinessSummary).logo_path).toBeNull();
      expect(existsSync(path.join(t.storageDir, second))).toBe(false);
    });

    it.each([
      (id: string) => `logos/${id}/no-existe.png`,
      (id: string) => `logos/${id}/logo.svg`,
      (id: string) => `logos/${id}`,
      (id: string) => `logos/${id}/sub/logo.png`,
      (id: string) => `dish-images/${id}/logo.png`,
      () => "/etc/passwd",
      () => "",
    ])("ruta no válida → invalid_path (%#)", async (build) => {
      const key = build(id);
      if (key.endsWith(".svg")) putFile(key);
      const response = await call(t, "PUT", `/v1/businesses/${id}/logo`, { token: owner.token, body: { path: key } });
      expect(response.statusCode).toBe(400);
      expect(errorCode(response)).toBe("invalid_path");
    });
  });

  describe("diseño de la carta: permisos, premium, validación y aislamiento", () => {
    const DESIGN = { accent_color: "#C0FFEE", background_color: "#1C1A17", font_family: "rounded" };

    let a: { id: string; slug: string };
    let b: { id: string; slug: string };
    let staffUser: { token: string; userId: string };

    /** Los tres campos de diseño de un negocio. */
    const designOf = (id: string) =>
      t.sqlite
        .prepare("SELECT accent_color, background_color, font_family FROM businesses WHERE id = ?")
        .get(id) as { accent_color: string | null; background_color: string | null; font_family: string | null };

    /** Fila completa como JSON, para comparar antes y después de una petición. */
    const rowOf = (id: string) => JSON.stringify(t.sqlite.prepare("SELECT * FROM businesses WHERE id = ?").get(id));

    const patchA = (body: unknown, token: string | null = owner.token, internalKey?: string | null) =>
      call(t, "PATCH", `/v1/businesses/${a.id}`, { token, body, internalKey });

    beforeAll(async () => {
      a = await createBusiness(t, owner.token, "diseno-a");
      b = await createBusiness(t, other.token, "diseno-b");
      staffUser = await registerUser(t, "staff-diseno@example.test");
      insertStaffMember(t, a.id, staffUser.userId);
    });

    describe("permisos", () => {
      it.each([
        ["el acento", { accent_color: "#112233" }],
        ["el fondo", { background_color: null }],
        ["la tipografía", { font_family: "serif" }],
        ["los tres a la vez", { accent_color: "#112233", background_color: null, font_family: "serif" }],
      ])("staff no puede cambiar %s → 403 not_owner, sin efecto", async (_, body) => {
        const before = rowOf(a.id);
        const response = await patchA(body, staffUser.token);
        expect(response.statusCode).toBe(403);
        expect(errorCode(response)).toBe("not_owner");
        expect(rowOf(a.id)).toBe(before);
      });

      it("miembro de otro negocio no ve ni cambia el diseño de A → 404 not_member", async () => {
        const before = rowOf(a.id);
        const response = await patchA({ accent_color: "#112233", font_family: "serif" }, other.token);
        expect(response.statusCode).toBe(404);
        expect(errorCode(response)).toBe("not_member");
        expect(rowOf(a.id)).toBe(before);
      });

      it("sin sesión → 401 not_authenticated, sin efecto", async () => {
        const before = rowOf(a.id);
        const response = await patchA({ accent_color: "#112233" }, null);
        expect(response.statusCode).toBe(401);
        expect(errorCode(response)).toBe("not_authenticated");
        expect(rowOf(a.id)).toBe(before);
      });

      it("sin internal key → 403 forbidden_client, sin efecto", async () => {
        const before = rowOf(a.id);
        const response = await patchA({ background_color: "#FBF8F2" }, owner.token, null);
        expect(response.statusCode).toBe(403);
        expect(errorCode(response)).toBe("forbidden_client");
        expect(rowOf(a.id)).toBe(before);
      });

      it("internal key incorrecta → 403 forbidden_client, sin efecto", async () => {
        const before = rowOf(a.id);
        const response = await patchA(
          { font_family: "rounded" },
          owner.token,
          "otra-clave-que-no-es-la-buena-0000000",
        );
        expect(response.statusCode).toBe(403);
        expect(errorCode(response)).toBe("forbidden_client");
        expect(rowOf(a.id)).toBe(before);
      });
    });

    describe("transaccionalidad: un error no guarda nada, ni siquiera los campos válidos", () => {
      beforeAll(async () => {
        const response = await patchA({ accent_color: "#ABCDEF", background_color: "#FBF8F2", font_family: "sans" });
        expect(response.statusCode).toBe(200);
      });

      it.each([
        [
          "plantilla premium sin plan pro",
          { template_id: "pizarra", accent_color: "#112233", background_color: "#445566", font_family: "rounded", name: "No guardar" },
          403,
          "premium_template",
        ],
        [
          "plantilla inexistente",
          { template_id: "no-existe", accent_color: "#112233", font_family: "serif" },
          400,
          "template_not_found",
        ],
        ["idiomas sin es", { enabled_languages: ["en"], accent_color: "#112233" }, 400, "invalid_languages"],
        ["slug de otro negocio", { slug: "diseno-b", font_family: "rounded" }, 409, "slug_taken"],
        ["tipografía fuera de lista", { name: "Otro nombre", font_family: "Comic" }, 400, "invalid_font"],
      ])("%s → %i %s, y la fila no cambia", async (_, body, status, code) => {
        const before = rowOf(a.id);
        const response = await patchA(body);
        expect(response.statusCode).toBe(status);
        expect(errorCode(response)).toBe(code);
        expect(rowOf(a.id)).toBe(before);
      });
    });

    describe("validación", () => {
      it.each([
        [{ accent_color: "#FFF" }, "invalid_color", { accent_color: "invalid_color" }],
        [{ background_color: "#fff" }, "invalid_color", { background_color: "invalid_color" }],
        [{ background_color: "" }, "invalid_color", { background_color: "invalid_color" }],
        [{ font_family: "" }, "invalid_font", { font_family: "invalid_font" }],
        [{ font_family: "Comic" }, "invalid_font", { font_family: "invalid_font" }],
        [
          { accent_color: "#FFF", font_family: "Comic" },
          "invalid_color",
          { accent_color: "invalid_color", font_family: "invalid_font" },
        ],
      ])("%j → 400 %s con field_errors", async (body, code, fieldErrors) => {
        const response = await patchA(body);
        expect(response.statusCode).toBe(400);
        const error = (response.json() as { error: { code: string; field_errors: unknown } }).error;
        expect(error.code).toBe(code);
        expect(error.field_errors).toEqual(fieldErrors);
      });

      it("el color con espacios se acepta y se guarda en mayúsculas", async () => {
        const response = await patchA({ accent_color: " #a1b2c3 " });
        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject({ business: { accent_color: "#A1B2C3" } });
      });

      it("claves desconocidas se ignoran y no aparecen en la respuesta", async () => {
        const response = await patchA({ font_family: "rounded", font_size: 20, foo: "bar" });
        expect(response.statusCode).toBe(200);
        const business = (response.json() as { business: Record<string, unknown> }).business;
        expect(business.font_family).toBe("rounded");
        expect(business).not.toHaveProperty("font_size");
        expect(business).not.toHaveProperty("foo");
      });
    });

    describe("aislamiento entre negocios", () => {
      it("el diseño de A no se filtra a B ni a su carta pública", async () => {
        expect((await patchA(DESIGN)).statusCode).toBe(200);

        const nulls = { accent_color: null, background_color: null, font_family: null };
        expect(designOf(b.id)).toEqual(nulls);

        const bDetail = await call(t, "GET", `/v1/businesses/${b.id}`, { token: other.token });
        expect(bDetail.json()).toMatchObject(nulls);

        const publicB = await call(t, "GET", "/v1/public/menus/diseno-b");
        expect(publicB.json()).toMatchObject({ status: "ok", business: nulls });

        const publicA = await call(t, "GET", "/v1/public/menus/diseno-a");
        expect(publicA.json()).toMatchObject({ status: "ok", business: DESIGN });

        const otherMe = await call(t, "GET", "/v1/me", { token: other.token });
        expect(otherMe.body).not.toContain("#C0FFEE");
        expect(otherMe.body).not.toContain("#1C1A17");
        const memberships = (otherMe.json() as { memberships: { business: { id: string } }[] }).memberships;
        expect(memberships.some((m) => m.business.id === a.id)).toBe(false);
      });
    });

    describe("lectura", () => {
      it("staff puede leer el diseño en el detalle y en /v1/me", async () => {
        const detail = await call(t, "GET", `/v1/businesses/${a.id}`, { token: staffUser.token });
        expect(detail.statusCode).toBe(200);
        expect(detail.json()).toMatchObject(DESIGN);

        const me = await call(t, "GET", "/v1/me", { token: staffUser.token });
        const membership = (me.json() as { memberships: { business: Record<string, unknown> }[] }).memberships.find(
          (m) => m.business.id === a.id,
        );
        expect(membership?.business).toMatchObject(DESIGN);
      });

      it("cambiar el logo no resetea el diseño y la respuesta lo incluye", async () => {
        const before = JSON.stringify(designOf(a.id));
        const response = await call(t, "PUT", `/v1/businesses/${a.id}/logo`, { token: owner.token, body: { path: null } });
        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject(DESIGN);
        expect(JSON.stringify(designOf(a.id))).toBe(before);
      });
    });

    describe("defensa en la base de datos (CHECK de V3__menu_design.sql)", () => {
      it("rechaza colores y tipografías fuera de formato; acepta minúsculas y NULL", () => {
        const original = designOf(a.id);
        const setAccent = t.sqlite.prepare("UPDATE businesses SET accent_color = ? WHERE id = ?");
        const setBackground = t.sqlite.prepare("UPDATE businesses SET background_color = ? WHERE id = ?");
        const setFont = t.sqlite.prepare("UPDATE businesses SET font_family = ? WHERE id = ?");
        try {
          for (const value of ["red", "#GGGGGG", "#12345", "#1234567", ""]) {
            expect(() => setAccent.run(value, a.id)).toThrow(/CHECK/);
            expect(() => setBackground.run(value, a.id)).toThrow(/CHECK/);
          }
          for (const value of ["comic", "SERIF", ""]) {
            expect(() => setFont.run(value, a.id)).toThrow(/CHECK/);
          }
          expect(() => setAccent.run("#abcdef", a.id)).not.toThrow();
          expect(() => setBackground.run("#abcdef", a.id)).not.toThrow();
          expect(() => setAccent.run(null, a.id)).not.toThrow();
          expect(() => setBackground.run(null, a.id)).not.toThrow();
          expect(() => setFont.run(null, a.id)).not.toThrow();
        } finally {
          t.sqlite
            .prepare("UPDATE businesses SET accent_color = ?, background_color = ?, font_family = ? WHERE id = ?")
            .run(original.accent_color, original.background_color, original.font_family, a.id);
        }
        expect(designOf(a.id)).toEqual(original);
      });
    });
  });
});
