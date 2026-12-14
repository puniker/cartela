import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ALLERGEN_CODES, APP_LANGUAGES, DEFAULT_TEMPLATE_ID } from "@cartela/shared";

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
    ids.escondidoAgotado = await dish(ids.oculta, "Escondido agotado", { is_available: false });

    // Ensalada antes que Croquetas.
    await call(t, "PUT", `/v1/businesses/${business.id}/categories/${ids.entrantes}/dishes/order`, {
      token,
      body: { ids: [ids.ensalada, ids.croquetas, ids.agotado] },
    });
  });

  afterAll(async () => {
    await t.close();
  });

  it("devuelve la forma exacta: categorías visibles con agotados (is_available), ordenado y sin datos internos", async () => {
    expect(await publicMenu("qa-test-n1")).toEqual({
      status: "ok",
      business: {
        id: business.id,
        name: "Bar Público",
        slug: "qa-test-n1",
        logo_path: null,
        location: null,
        template_id: "mantel",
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
              is_available: true,
            },
            {
              id: ids.croquetas,
              position: 1,
              price: 8.5,
              image_path: null,
              translations: { es: { name: "Croquetas", description: "De jamón" }, en: { name: "Croquettes", description: "Ham" } },
              allergens: ["gluten", "eggs", "milk"],
              is_available: true,
            },
            {
              id: ids.agotado,
              position: 2,
              price: 5,
              image_path: null,
              translations: { es: { name: "Agotado" } },
              allergens: [],
              is_available: false,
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
              is_available: true,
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

  it("agotados: siguen en la carta con is_available false y sin sold_out_at; al reponer vuelven a true", async () => {
    type Menu = { categories: { id: string; dishes: Record<string, unknown>[] }[] };
    const flan = async () => ((await publicMenu("qa-test-n1")) as Menu).categories.find((c) => c.id === ids.postres)?.dishes;

    await call(t, "PATCH", `/v1/businesses/${business.id}/dishes/${ids.flan}`, { token, body: { is_available: false } });
    const soldOut = await flan();
    expect(soldOut).toEqual([expect.objectContaining({ id: ids.flan, is_available: false })]);
    expect(soldOut?.[0]).not.toHaveProperty("sold_out_at");

    await call(t, "PATCH", `/v1/businesses/${business.id}/dishes/${ids.flan}`, { token, body: { is_available: true } });
    expect(await flan()).toEqual([expect.objectContaining({ id: ids.flan, is_available: true })]);
  });

  it("los platos de categorías ocultas no salen, tampoco los agotados", async () => {
    const menu = (await publicMenu("qa-test-n1")) as { categories: { id: string; dishes: { id: string }[] }[] };
    expect(menu.categories.map((category) => category.id)).not.toContain(ids.oculta);
    const dishIds = menu.categories.flatMap((category) => category.dishes.map((d) => d.id));
    expect(dishIds).not.toContain(ids.escondido);
    expect(dishIds).not.toContain(ids.escondidoAgotado);
  });

  it("cambio de slug: el antiguo redirige, el nuevo sirve la carta, la vuelta atrás encadena bien", async () => {
    await patchBusiness({ slug: "qa-test-n1-b" });
    expect(await publicMenu("qa-test-n1")).toEqual({ status: "redirect", redirect_slug: "qa-test-n1-b" });
    expect((await publicMenu("qa-test-n1-b")).status).toBe("ok");

    await patchBusiness({ slug: "qa-test-n1" });
    expect((await publicMenu("qa-test-n1")).status).toBe("ok");
    expect(await publicMenu("qa-test-n1-b")).toEqual({ status: "redirect", redirect_slug: "qa-test-n1" });
  });

  it("carta oculta → unpublished solo con los datos mínimos del local; al publicar vuelve", async () => {
    await patchBusiness({ is_published: false, primary_color: "#B5651D", enabled_languages: ["es", "eu"], default_language: "eu" });
    const expected = {
      status: "unpublished",
      business: { id: business.id, name: "Bar Público", logo_path: null, primary_color: "#B5651D", default_language: "eu" },
    };
    expect(await publicMenu("qa-test-n1")).toEqual(expected);
    expect(await publicMenu("QA-Test-N1")).toEqual(expected);

    await patchBusiness({ is_published: true, primary_color: "#1F4E79", enabled_languages: ["es", "en"], default_language: "es" });
    expect((await publicMenu("qa-test-n1")).status).toBe("ok");
  });

  it("carta oculta: su slug antiguo sigue siendo not_found (solo redirigen los publicados)", async () => {
    await patchBusiness({ is_published: false });
    expect(await publicMenu("qa-test-n1-b")).toEqual({ status: "not_found" });
    await patchBusiness({ is_published: true });
    expect(await publicMenu("qa-test-n1-b")).toEqual({ status: "redirect", redirect_slug: "qa-test-n1" });
  });

  it("un negocio inexistente sigue siendo not_found aunque haya cartas ocultas", async () => {
    const other = await createBusiness(t, token, "qa-test-oculto", "Bar Oculto");
    await call(t, "PATCH", `/v1/businesses/${other.id}`, { token, body: { is_published: false } });
    expect((await publicMenu("qa-test-oculto")).status).toBe("unpublished");
    expect(await publicMenu("qa-test-no-existe")).toEqual({ status: "not_found" });
  });

  it("no necesita sesión pero sí internal key", async () => {
    expect((await call(t, "GET", "/v1/public/menus/qa-test-n1", { internalKey: null })).statusCode).toBe(403);
  });

  it("catálogo de plantillas (V5): mantel, noche y manana gratuitas; 4 premium; por posición", async () => {
    const templates = (await call(t, "GET", "/v1/catalog/templates")).json() as {
      id: string;
      name: string;
      description: string | null;
      is_premium: boolean;
      position: number;
    }[];

    const positions = templates.map((template) => template.position);
    for (let i = 1; i < positions.length; i++) expect(positions[i]).toBeGreaterThan(positions[i - 1]!);

    expect(templates).toEqual([
      { id: "mantel", name: "Mantel", description: "Restaurante", is_premium: false, position: 1 },
      { id: "noche", name: "Noche", description: "Bar de copas", is_premium: false, position: 2 },
      { id: "manana", name: "Mañana", description: "Cafetería y zumos", is_premium: false, position: 3 },
      { id: "pizarra", name: "Pizarra", description: "Taberna", is_premium: true, position: 4 },
      { id: "terraza", name: "Terraza", description: "Chiringuito", is_premium: true, position: 5 },
      { id: "vermut", name: "Vermut", description: "Bar de barrio", is_premium: true, position: 6 },
      { id: "mercado", name: "Mercado", description: "Casa de comidas", is_premium: true, position: 7 },
    ]);
    expect(templates.find((template) => template.id === DEFAULT_TEMPLATE_ID)?.is_premium).toBe(false);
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
