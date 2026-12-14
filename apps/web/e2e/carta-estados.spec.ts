import { expect, test, type Page, type TestInfo } from "@playwright/test";

import { patchBusiness } from "./helpers/api";
import { WEB_URL } from "./helpers/env";
import { signIn } from "./helpers/session";
import { loadState, type BusinessState } from "./helpers/state";

/**
 * Estados de la carta pública y ocultar/publicar desde Ajustes (spec rediseno-v4 §5.7, D9):
 * - Ocultar la carta: 404 con noindex, «no está disponible» y el nombre del local; publicar de
 *   nuevo → 200. Slug inexistente → 404 «no existe».
 * - Carta publicada sin platos → estado vacío.
 * - Pie «Carta digital hecha con Cartela» al final, enlazando a la landing.
 * - `<html lang>` = idioma de la URL.
 * - Plantillas Mantel, Noche y Mañana renderizan; Noche tiene el fondo oscuro.
 *
 * Los tests que ocultan usan un negocio propio de B por proyecto (`ocultarEscritorio` /
 * `ocultarMovil`) y siempre lo dejan publicado al terminar.
 */

/** Luminancia relativa (WCAG) de un color CSS `rgb()`/`rgba()`. */
function luminance(rgb: string): number {
  const [r = 0, g = 0, b = 0] = (rgb.match(/[\d.]+/g) ?? []).map(Number);
  const [R, G, B] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function hiddenBusinessFor(testInfo: TestInfo): BusinessState {
  const { businesses } = loadState();
  return testInfo.project.name === "movil" ? businesses.ocultarMovil : businesses.ocultarEscritorio;
}

/** Interruptor «Carta publicada» de Ajustes. */
function publishSwitch(page: Page) {
  return page.getByRole("switch", { name: "Carta publicada" });
}

test.describe("Ocultar y publicar la carta", () => {
  test("ocultar: la carta responde 404 noindex con «no está disponible» y el nombre; publicar: vuelve a verse", async ({
    page,
  }, testInfo) => {
    const { users } = loadState();
    const biz = hiddenBusinessFor(testInfo);
    await signIn(page, "b", biz.id);

    try {
      // 1. Ocultar desde Ajustes.
      await page.goto("/panel/ajustes");
      await expect(publishSwitch(page)).toHaveAttribute("aria-checked", "true");
      await publishSwitch(page).click();
      await expect(publishSwitch(page)).toHaveAttribute("aria-checked", "false");
      await expect(page.getByText("Carta oculta. Nadie puede verla hasta que la vuelvas a publicar.")).toBeVisible();

      // 2. La carta pública responde 404 con noindex, el aviso y el nombre del local.
      const hidden = await page.request.get(`${WEB_URL}/c/${biz.slug}/es`);
      expect(hidden.status(), "carta oculta").toBe(404);
      const html = await hidden.text();
      expect(html, "meta robots noindex").toMatch(/<meta name="robots" content="[^"]*noindex/);
      expect(html).toContain(biz.name);
      expect(html).toMatch(/no est[aá] disponible/);

      await page.goto(`/c/${biz.slug}/es`);
      await expect(page.getByText(/no est[aá] disponible/)).toBeVisible();
      await expect(page.getByText(biz.name, { exact: false }).first()).toBeVisible();

      // 3. Publicar de nuevo: 200 y la carta se ve.
      await page.goto("/panel/ajustes");
      await publishSwitch(page).click();
      await expect(publishSwitch(page)).toHaveAttribute("aria-checked", "true");
      await expect(page.getByText("Carta publicada.")).toBeVisible();

      const shown = await page.request.get(`${WEB_URL}/c/${biz.slug}/es`);
      expect(shown.status(), "carta publicada otra vez").toBe(200);
      await page.goto(`/c/${biz.slug}/es`);
      await expect(page.getByText(/no est[aá] disponible/)).toHaveCount(0);
    } finally {
      // Siempre publicado al terminar, pase lo que pase.
      await patchBusiness(users.b.token, biz.id, { is_published: true });
    }
  });

  test("un slug inexistente responde 404 «no existe» (con noindex)", async ({ page }) => {
    const response = await page.request.get(`${WEB_URL}/c/qa-slug-inexistente-${Date.now().toString(36)}/es`);
    expect(response.status()).toBe(404);
    const html = await response.text();
    expect(html).toMatch(/no existe/);
    expect(html).toMatch(/<meta name="robots" content="[^"]*noindex/);
  });

  test("la carta oculta de un local creado oculto también responde 404 «no está disponible»", async ({ page }) => {
    const { businesses } = loadState();
    const response = await page.request.get(`${WEB_URL}/c/${businesses.oculto.slug}/es`);
    expect(response.status()).toBe(404);
    expect(await response.text()).toMatch(/no est[aá] disponible/);
  });
});

test.describe("Estados de la carta pública", () => {
  test("carta publicada sin platos muestra el estado vacío", async ({ page }) => {
    const { businesses } = loadState();
    const response = await page.goto(`/c/${businesses.vacio.slug}/es`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 2, name: /aún está preparando su carta/ })).toBeVisible();
    await expect(page.getByText("Vuelve a escanear el QR en unos minutos.")).toBeVisible();
  });

  test("el pie «Carta digital hecha con Cartela» está al final y enlaza a la landing", async ({ page }) => {
    const { businesses } = loadState();
    await page.goto(`/c/${businesses.rico.slug}/es`);
    // El pie visible de la página (la hoja de idiomas y las vistas de Noche llevan copias ocultas).
    const footer = page.locator("p").filter({ hasText: "Carta digital hecha con Cartela" }).filter({ visible: true }).first();
    await expect(footer).toBeVisible();
    const link = page.getByRole("link", { name: "Cartela", exact: true });
    await expect(link).toHaveAttribute("href", "/");
    // Último elemento de la página: ningún contenido visible después del pie.
    const after = await page.evaluate(() => {
      const target = Array.from(document.querySelectorAll("p")).find((p) => p.textContent?.includes("hecha con"));
      if (!target) return "no-encontrado";
      const rest = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      let seenTarget = false;
      let trailing = "";
      while ((node = rest.nextNode())) {
        if (target.contains(node)) {
          seenTarget = true;
          continue;
        }
        const parent = node.parentElement;
        if (parent && ["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(parent.tagName)) continue;
        if (seenTarget && (node.textContent ?? "").trim()) trailing += node.textContent!.trim();
      }
      return trailing;
    });
    expect(after, "texto visible tras el pie").toBe("");
  });

  test("<html lang> coincide con el idioma de la URL (en → en)", async ({ page }) => {
    const { businesses } = loadState();
    await page.goto(`/c/${businesses.rico.slug}/en`);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test.describe("Plantillas Mantel, Noche y Mañana", () => {
  for (const [key, template] of [
    ["plantillaMantel", "Mantel"],
    ["plantillaNoche", "Noche"],
    ["plantillaManana", "Mañana"],
  ] as const) {
    test(`la plantilla ${template} responde 200 y renderiza el plato${template === "Noche" ? " con fondo oscuro" : ""}`, async ({
      page,
    }) => {
      const { businesses } = loadState();
      const biz = businesses[key];
      const response = await page.goto(`/c/${biz.slug}/es`);
      expect(response?.status(), `${template} responde 200`).toBe(200);
      const dish = page.getByText("Plato de prueba", { exact: true }).first();
      // Noche es portada → categoría → ficha (vistas por :target): el plato solo se ve dentro de su categoría.
      if (template === "Noche") {
        await page.getByRole("link", { name: /Bebidas/ }).filter({ visible: true }).first().click();
      }
      await expect(dish).toBeVisible();
      // Hay un pie por vista (Noche tiene portada, categoría y ficha): basta con que uno sea visible.
      await expect(page.locator("p").filter({ hasText: "Carta digital hecha con Cartela" }).filter({ visible: true }).first()).toBeVisible();

      // Fondo efectivo de la raíz de la carta: el primer ancestro del plato con color de fondo.
      const background = await dish.evaluate((el) => {
        let node: HTMLElement | null = el as HTMLElement;
        while (node) {
          const color = getComputedStyle(node).backgroundColor;
          if (color !== "rgba(0, 0, 0, 0)" && color !== "transparent") return color;
          node = node.parentElement;
        }
        return "rgba(0, 0, 0, 0)";
      });
      const lum = luminance(background);
      if (template === "Noche") {
        expect(lum, `fondo de Noche ${background} (luminancia ${lum.toFixed(3)})`).toBeLessThan(0.1);
      } else {
        test.info().annotations.push({ type: "fondo", description: `${template}: ${background} (luminancia ${lum.toFixed(3)})` });
      }
    });
  }
});
