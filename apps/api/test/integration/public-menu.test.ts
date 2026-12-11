import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ALLERGEN_CODES, APP_LANGUAGES } from "@cartela/shared";

import { call, createBusiness, createTestApp, registerUser, type TestApp } from "../helpers/test-app";

/** Sustituye a supabase/tests/publico_anon.test.sql e idiomas_activos.test.sql. */
describe("carta pública y catálogos", () => {
  let t: TestApp;
  let token: string;
  let business: { id: string; slug: string };
  const ids: Record<string, string> = {};

  const publicMenu = async (slug: string) => {
    const response = await call(t, "GET", `/v1/public/menus/${slug}`);
    expect(response.statusCode).toBe(200);
    return response.json() as Record<string, unknown>;
  };
  const patchBusiness = (body: unknown) => call(t, "PATCH", `/v1/businesses/${business.id}`, { token, body });

  async function post(url: string, body: unknown): Promise<string> {
    const response = await call(t, "POST", `/v1/businesses/${business.id}${url}`, { token, body });
    if (response.statusCode !== 201) throw new Error(response.body);
    return (response.json() as { id: string }).id;
  }

  beforeAll(async () => {
    t = await createTestApp();
    token = (await registerUser(t, "publico@example.test")).token;
    business = await createBusiness(t, token, "qa-test-n1", "Bar Público");

    // 3 categorías (una oculta) creadas en un orden distinto al de presentación.
    ids.postres = await post("/categories", { translations: { es: { name: "Postres" }, en: { name: "Desserts" } } });
    ids.oculta = await post("/categories", { translations: { es: { name: "Oculta" } }, is_visible: false });
    ids.entrantes = await post("/categories", {
      translations: { es: { name: "Entrantes" }, en: { name: "Starters" }, fr: { name: "Entrées" }, eu: { name: "Sarrerak" } },
    });
    await call(t, "PUT", `/v1/businesses/${business.id}/categories/order`, {
      token,
      body: { ids: [ids.entrantes, ids.postres, ids.oculta] },
    });

    const dish = (categoryId: string, name: string, extra: Record<string, unknown> = {}) =>
      post("/dishes", { category_id: categoryId, translations: { es: { name } }, price: 5, allergen_codes: [], ...extra });

    ids.croquetas = await dish(ids.entrantes, "Croquetas", {
      translations: {
        es: { name: "Croquetas", description: "De jamón" },
        en: { name: "Croquettes", description: "Ham" },
        fr: { name: "Croquettes", description: null },
        eu: { name: "Kroketak" },
      },
      price: 8.5,
      allergen_codes: ["milk", "gluten", "eggs"],
    });
    ids.agotado = await dish(ids.entrantes, "Agotado", { is_available: false });
    ids.ensalada = await dish(ids.entrantes, "Ensalada", { price: null, allergen_codes: ["mustard"] });
    ids.flan = await dish(ids.postres, "Flan", { allergen_codes: ["eggs", "milk"] });
    ids.escondido = await dish(ids.oculta, "Escondido");

    // Ensalada antes que Croquetas.
    await call(t, "PUT", `/v1/businesses/${business.id}/categories/${ids.entrantes}/dishes/order`, {
      token,
      body: { ids: [ids.ensalada, ids.croquetas, ids.agotado] },
    });
  });

  afterAll(async () => {
    await t.close();
  });

  it("devuelve la forma exacta de get_public_menu: solo visible/disponible, ordenado y sin datos internos", async () => {
    expect(await publicMenu("qa-test-n1")).toEqual({
      status: "ok",
      business: {
        id: business.id,
        name: "Bar Público",
        slug: "qa-test-n1",
        logo_path: null,
        location: null,
        template_id: "clasica",
        primary_color: "#1F4E79",
        accent_color: null,
        background_color: null,
        font_family: null,
        default_language: "es",
        enabled_languages: ["es", "en"],
      },
      categories: [
        {
          id: ids.entrantes,
          position: 0,
          translations: { es: { name: "Entrantes" }, en: { name: "Starters" } },
          dishes: [
            {
              id: ids.ensalada,
              position: 0,
              price: null,
              image_path: null,
              translations: { es: { name: "Ensalada" } },
              allergens: ["mustard"],
            },
            {
              id: ids.croquetas,
              position: 1,
              price: 8.5,
              image_path: null,
              translations: { es: { name: "Croquetas", description: "De jamón" }, en: { name: "Croquettes", description: "Ham" } },
              allergens: ["gluten", "eggs", "milk"],
            },
          ],
        },
        {
          id: ids.postres,
          position: 1,
          translations: { es: { name: "Postres" }, en: { name: "Desserts" } },
          dishes: [
            {
              id: ids.flan,
              position: 0,
              price: 5,
              image_path: null,
              translations: { es: { name: "Flan" } },
              allergens: ["eggs", "milk"],
            },
          ],
        },
      ],
    });
  });

  it("slug con mayúsculas o espacios se normaliza", async () => {
    expect((await publicMenu("QA-Test-N1")).status).toBe("ok");
    expect((await publicMenu("%20qa-test-n1%20")).status).toBe("ok");
  });

  it("slugs inexistentes o con formato no válido → not_found (200)", async () => {
    for (const slug of ["no-existe", "ab", "bar--x", "a_b_c"]) {
      expect(await publicMenu(slug)).toEqual({ status: "not_found" });
    }
  });

  it("idiomas activos: solo se publican sus traducciones; desactivar no borra textos", async () => {
    await patchBusiness({ enabled_languages: ["es", "en", "fr"] });
    let menu = (await publicMenu("qa-test-n1")) as { categories: { translations: object; dishes: { translations: object }[] }[] };
    expect(menu.categories[0]?.translations).toEqual({ es: { name: "Entrantes" }, en: { name: "Starters" }, fr: { name: "Entrées" } });
    expect(menu.categories[0]?.dishes[1]?.translations).toEqual({
      es: { name: "Croquetas", description: "De jamón" },
      en: { name: "Croquettes", description: "Ham" },
      fr: { name: "Croquettes", description: null },
    });

    await patchBusiness({ enabled_languages: ["es", "en"] });
    const stored = t.sqlite.prepare("SELECT translations FROM categories WHERE id = ?").get(ids.entrantes) as { translations: string };
    expect(JSON.parse(stored.translations)).toHaveProperty("fr");
    expect(JSON.parse(stored.translations)).toHaveProperty("eu");

    await patchBusiness({ enabled_languages: ["eu", "es", "fr"], default_language: "eu" });
    menu = (await publicMenu("qa-test-n1")) as typeof menu;
    expect(menu.categories[0]?.translations).toEqual({ es: { name: "Entrantes" }, eu: { name: "Sarrerak" }, fr: { name: "Entrées" } });
    expect((await publicMenu("qa-test-n1")).business).toMatchObject({ enabled_languages: ["es", "eu", "fr"], default_language: "eu" });

    await patchBusiness({ enabled_languages: ["es", "en"], default_language: "es" });
  });

  it("diseño de la carta: acento, fondo y tipografía salen en la carta pública; null vuelve a automático", async () => {
    const saved = await patchBusiness({ accent_color: "#b5651d", background_color: "#FFF8E7", font_family: "serif" });
    expect(saved.statusCode).toBe(200);
    expect((await publicMenu("qa-test-n1")).business).toMatchObject({
      primary_color: "#1F4E79",
      accent_color: "#B5651D",
      background_color: "#FFF8E7",
      font_family: "serif",
    });

    await patchBusiness({ accent_color: null, background_color: null, font_family: null });
    expect((await publicMenu("qa-test-n1")).business).toMatchObject({
      accent_color: null,
      background_color: null,
      font_family: null,
    });
  });

  it("un cambio de disponibilidad se ve al momento", async () => {
    await call(t, "PATCH", `/v1/businesses/${business.id}/dishes/${ids.flan}`, { token, body: { is_available: false } });
    const menu = (await publicMenu("qa-test-n1")) as { categories: { id: string; dishes: unknown[] }[] };
    expect(menu.categories.find((c) => c.id === ids.postres)?.dishes).toEqual([]);
    await call(t, "PATCH", `/v1/businesses/${business.id}/dishes/${ids.flan}`, { token, body: { is_available: true } });
  });

  it("cambio de slug: el antiguo redirige, el nuevo sirve la carta, la vuelta atrás encadena bien", async () => {
    await patchBusiness({ slug: "qa-test-n1-b" });
    expect(await publicMenu("qa-test-n1")).toEqual({ status: "redirect", redirect_slug: "qa-test-n1-b" });
    expect((await publicMenu("qa-test-n1-b")).status).toBe("ok");

    await patchBusiness({ slug: "qa-test-n1" });
    expect((await publicMenu("qa-test-n1")).status).toBe("ok");
    expect(await publicMenu("qa-test-n1-b")).toEqual({ status: "redirect", redirect_slug: "qa-test-n1" });
  });

  it("negocio no publicado → not_found, también por su slug antiguo; al publicar vuelve", async () => {
    await patchBusiness({ is_published: false });
    expect(await publicMenu("qa-test-n1")).toEqual({ status: "not_found" });
    expect(await publicMenu("qa-test-n1-b")).toEqual({ status: "not_found" });
    await patchBusiness({ is_published: true });
    expect((await publicMenu("qa-test-n1")).status).toBe("ok");
  });

  it("no necesita sesión pero sí internal key", async () => {
    expect((await call(t, "GET", "/v1/public/menus/qa-test-n1", { internalKey: null })).statusCode).toBe(403);
  });

  it("catálogo de plantillas: 5, por posición, 2 premium", async () => {
    const templates = (await call(t, "GET", "/v1/catalog/templates")).json() as { id: string; is_premium: boolean; position: number }[];
    expect(templates.map((template) => template.id)).toEqual(["clasica", "moderna", "minimal", "pizarra", "terraza"]);
    expect(templates.filter((template) => template.is_premium).map((template) => template.id)).toEqual(["pizarra", "terraza"]);
    expect(templates[0]).toEqual({
      id: "clasica",
      name: "Clásica",
      description: "Sobria y elegante, con tipografía serif y mucho aire.",
      is_premium: false,
      position: 1,
    });
  });

  it("catálogo de alérgenos: los 14 de la UE en orden oficial con los 8 idiomas", async () => {
    const allergens = (await call(t, "GET", "/v1/catalog/allergens")).json() as {
      code: string;
      icon: string;
      position: number;
      texts: Record<string, string>;
    }[];
    expect(allergens.map((allergen) => allergen.code)).toEqual([...ALLERGEN_CODES]);
    for (const allergen of allergens) {
      expect(Object.keys(allergen.texts).sort()).toEqual([...APP_LANGUAGES].sort());
      expect(allergen.icon).toBe(allergen.code);
    }
    expect(allergens.find((allergen) => allergen.code === "molluscs")?.texts).toEqual({
      es: "Moluscos",
      eu: "Moluskuak",
      ca: "Mol·luscs",
      gl: "Moluscos",
      en: "Molluscs",
      fr: "Mollusques",
      de: "Weichtiere",
      it: "Molluschi",
    });
    expect(allergens.find((allergen) => allergen.code === "eggs")?.texts.fr).toBe("Œufs");
  });
});
