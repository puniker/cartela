import { expect, test, type Page } from "@playwright/test";

import { api, createDish, getDish, getMenu } from "./helpers/api";
import { signIn } from "./helpers/session";
import { loadState } from "./helpers/state";

/**
 * Duplicar plato (spec rediseno-v4 D11, §4 y §5.6): desde «Editar plato» (botón «Duplicar» en
 * escritorio; en móvil, «Más opciones del plato» → «Duplicar plato»). La copia va justo debajo
 * del original, con «(copia)» en el nombre, el mismo precio y los mismos alérgenos. Y un usuario
 * de otro local no puede duplicar platos ajenos (business_id en la API).
 */

/** Textos de los enlaces «Editar <plato>» de una categoría, en orden (la lista es role=list «Platos de <cat>»). */
async function dishLinksInCategory(page: Page, categoryName: string): Promise<string[]> {
  return page
    .getByRole("list", { name: `Platos de ${categoryName}` })
    .locator(":scope > li")
    .evaluateAll((items) => items.map((li) => (li.querySelector("a")?.textContent ?? "").replace(/\s+/g, " ").trim()));
}

test.describe("Duplicar plato", () => {
  test("la copia va justo debajo del original, con «(copia)», mismo precio y alérgenos", async ({ page }, testInfo) => {
    const { businesses, users } = loadState();
    const rico = businesses.rico;
    await signIn(page, "a", rico.id);

    const name = `Tarta QA ${testInfo.project.name} ${Date.now().toString(36)}`;
    const originalId = await createDish(users.a.token, rico.id, {
      category_id: rico.categories.postres!,
      translations: { es: { name }, en: { name: "QA tart" } },
      price: 5.5,
      allergen_codes: ["gluten", "eggs"],
      is_available: true,
    });

    await page.goto(`/panel/carta/platos/${originalId}`);
    if (testInfo.project.name === "movil") {
      await page.getByRole("button", { name: "Más opciones del plato" }).click();
      await page.getByRole("menuitem", { name: "Duplicar plato" }).click();
    } else {
      await page.getByRole("button", { name: "Duplicar", exact: true }).click();
    }

    // Tras duplicar, el panel abre la copia.
    await expect(page).not.toHaveURL(new RegExp(`/platos/${originalId}$`));
    await expect(page).toHaveURL(/\/panel\/carta\/platos\/[0-9a-f-]{36}$/);
    const copyId = new URL(page.url()).pathname.split("/").pop()!;
    expect(copyId).not.toBe(originalId);

    // Datos de la copia en la API: nombre con «(copia)», mismo precio y alérgenos.
    const copy = await getDish(users.a.token, rico.id, copyId);
    const original = await getDish(users.a.token, rico.id, originalId);
    expect(copy.translations.es?.name).toBe(`${name} (copia)`);
    expect(copy.price).toBe(original.price);
    expect([...copy.allergen_codes].sort()).toEqual([...original.allergen_codes].sort());
    expect(copy.category_id).toBe(original.category_id);

    // En la carta, la copia aparece justo debajo del original.
    await page.goto(`/panel/carta?categoria=${rico.categories.postres}`);
    await expect(page.getByRole("list", { name: "Platos de Postres" })).toBeVisible();
    const links = await dishLinksInCategory(page, "Postres");
    const originalIndex = links.findIndex((t) => t.includes(name) && !t.includes("(copia)"));
    const copyIndex = links.findIndex((t) => t.includes(`${name} (copia)`));
    expect(originalIndex, `original en la lista: ${links.join(" | ")}`).toBeGreaterThanOrEqual(0);
    expect(copyIndex, `copia en la lista: ${links.join(" | ")}`).toBe(originalIndex + 1);
  });
});

test.describe("Aislamiento de duplicar entre locales", () => {
  test("un usuario de otro local no puede duplicar un plato de A y no se crea nada", async ({}, testInfo) => {
    // Prueba solo de API: se ejecuta una vez (en escritorio).
    test.skip(testInfo.project.name !== "escritorio", "Solo API: se ejecuta en un único proyecto");
    const { businesses, users } = loadState();
    const rico = businesses.rico;
    const otherBusiness = businesses.ocultarEscritorio;

    // Plato propio de este test (nombre único): así la comprobación «no se creó nada» es exacta.
    const name = `Aislamiento QA ${Date.now().toString(36)}`;
    const dishId = await createDish(users.a.token, rico.id, {
      category_id: rico.categories.entrantes!,
      translations: { es: { name } },
      price: 4,
      allergen_codes: [],
      is_available: true,
    });

    // Usuario B (dueño de OTRO local) intenta duplicar el plato de A, con su propio local y con el de A.
    const viaOwnBusiness = await api("POST", `/v1/businesses/${otherBusiness.id}/dishes/${dishId}/duplicate`, {
      token: users.b.token,
    });
    const viaVictimBusiness = await api("POST", `/v1/businesses/${rico.id}/dishes/${dishId}/duplicate`, {
      token: users.b.token,
    });

    // Código real anotado en el informe: 403 o 404 según la API.
    expect([403, 404], `duplicar con local propio: ${viaOwnBusiness.status}`).toContain(viaOwnBusiness.status);
    expect([403, 404], `duplicar en el local de A: ${viaVictimBusiness.status}`).toContain(viaVictimBusiness.status);
    const codeOf = (body: unknown) => (body as { error?: { code?: string } } | null)?.error?.code ?? "sin código";
    test.info().annotations.push({
      type: "codigo-api",
      description: `POST .../duplicate con local propio de B → ${viaOwnBusiness.status} (${codeOf(viaOwnBusiness.body)}); con el local de A → ${viaVictimBusiness.status} (${codeOf(viaVictimBusiness.body)})`,
    });

    // Nada creado en A: ninguna copia del plato aislado.
    const menu = await getMenu(users.a.token, rico.id);
    const copies = (menu.categories ?? [])
      .flatMap((c) => c.dishes ?? [])
      .filter((d) => d.translations?.es?.name === `${name} (copia)`);
    expect(copies, "copias creadas en el local de A").toHaveLength(0);
  });
});
