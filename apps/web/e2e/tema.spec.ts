import { expect, test, type Page } from "@playwright/test";

/**
 * Tema claro/oscuro (spec rediseño shadcn, criterios 3 y 4) sin sesión: landing y login.
 * - Sin flash: la clase `dark` de <html> ya está puesta cuando se inserta el primer contenido
 *   del <body> (antes de pintar y de hidratar), tanto por `prefers-color-scheme` como por el
 *   tema guardado en `localStorage`.
 * - El toggle cambia el tema.
 * - En móvil, los controles principales miden al menos 44 px de alto.
 */

/**
 * Registra, antes de que se ejecute nada de la página, si <html> tenía la clase `dark` en el
 * momento en que se insertó el primer elemento de contenido VISIBLE del <body> (el script
 * inline de next-themes va justo antes). Queda en `window.__darkAtFirstContent`.
 */
async function recordThemeAtFirstContent(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __darkAtFirstContent?: boolean };
    const skip = new Set(["BODY", "SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE"]);
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of Array.from(m.addedNodes)) {
          if (!(node instanceof Element) || skip.has(node.tagName)) continue;
          // Next inserta un `<div hidden>` vacío al principio del <body>: no es contenido visible.
          if (node.closest("[hidden]")) continue;
          if (!document.body || !document.body.contains(node)) continue;
          w.__darkAtFirstContent = document.documentElement.classList.contains("dark");
          observer.disconnect();
          return;
        }
      }
    });
    observer.observe(document, { childList: true, subtree: true });
  });
}

const darkAtFirstContent = (page: Page) =>
  page.evaluate(() => (window as unknown as { __darkAtFirstContent?: boolean }).__darkAtFirstContent);

const html = (page: Page) => page.locator("html");

for (const path of ["/", "/login"]) {
  test.describe(`Tema en ${path}`, () => {
    test.describe("con prefers-color-scheme: dark", () => {
      test.use({ colorScheme: "dark" });

      test("<html> lleva la clase dark desde el primer contenido (sin flash)", async ({ page }) => {
        await recordThemeAtFirstContent(page);
        await page.goto(path);
        expect(await darkAtFirstContent(page)).toBe(true);
        await expect(html(page)).toHaveClass(/(^|\s)dark(\s|$)/);
      });
    });

    test.describe("con prefers-color-scheme: light", () => {
      test.use({ colorScheme: "light" });

      test("sin tema guardado, <html> no lleva la clase dark", async ({ page }) => {
        await recordThemeAtFirstContent(page);
        await page.goto(path);
        expect(await darkAtFirstContent(page)).toBe(false);
        await expect(html(page)).not.toHaveClass(/(^|\s)dark(\s|$)/);
      });

      test("con theme=dark guardado, al recargar <html> lleva dark desde el principio", async ({ page }) => {
        await page.goto(path);
        await page.evaluate(() => localStorage.setItem("theme", "dark"));
        await recordThemeAtFirstContent(page);
        await page.reload();
        expect(await darkAtFirstContent(page)).toBe(true);
        await expect(html(page)).toHaveClass(/(^|\s)dark(\s|$)/);
      });
    });
  });
}

test.describe("Toggle de tema", () => {
  test.use({ colorScheme: "light" });

  test("landing: el menú Claro/Oscuro/Sistema cambia el tema", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Cambiar tema" });
    await expect(html(page)).not.toHaveClass(/(^|\s)dark(\s|$)/);

    await trigger.click();
    await page.getByRole("menuitemradio", { name: "Oscuro" }).click();
    await expect(html(page)).toHaveClass(/(^|\s)dark(\s|$)/);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");

    await trigger.click();
    await page.getByRole("menuitemradio", { name: "Claro" }).click();
    await expect(html(page)).not.toHaveClass(/(^|\s)dark(\s|$)/);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("light");

    await trigger.click();
    await page.getByRole("menuitemradio", { name: "Sistema" }).click();
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("system");
  });

  test("login: el botón rota sistema → claro → oscuro → sistema", async ({ page }) => {
    await page.goto("/login");
    const button = page.getByRole("button", { name: /^Cambiar tema/ });

    await expect(button).toHaveAccessibleName("Cambiar tema (sistema)");
    await button.click();
    await expect(button).toHaveAccessibleName("Cambiar tema (claro)");
    await expect(html(page)).not.toHaveClass(/(^|\s)dark(\s|$)/);

    await button.click();
    await expect(button).toHaveAccessibleName("Cambiar tema (oscuro)");
    await expect(html(page)).toHaveClass(/(^|\s)dark(\s|$)/);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");

    await button.click();
    await expect(button).toHaveAccessibleName("Cambiar tema (sistema)");
    await expect(html(page)).not.toHaveClass(/(^|\s)dark(\s|$)/);
  });
});

test.describe("Zonas táctiles en móvil (≥ 44 px)", () => {
  for (const path of ["/", "/login"]) {
    test(`botones, enlaces-botón y campos de ${path}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "movil", "Solo en móvil: en escritorio se permite h-9");
      await page.goto(path);
      // Esperar a la hidratación (el toggle de /login cambia su aria-label al montar).
      if (path === "/login") await expect(page.getByRole("button", { name: /^Cambiar tema \(/ })).toBeVisible();

      const controls = page
        .locator('button, [data-slot="button"], input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])')
        .filter({ visible: true });
      const count = await controls.count();
      expect(count, "debería haber controles visibles").toBeGreaterThan(0);

      const small: string[] = [];
      for (let i = 0; i < count; i++) {
        const el = controls.nth(i);
        const box = await el.boundingBox();
        if (!box) continue;
        if (box.height < 44 - 0.5) {
          const label = (await el.getAttribute("aria-label")) ?? (await el.innerText()).trim().slice(0, 40);
          small.push(`${label || (await el.evaluate((n) => n.outerHTML.slice(0, 80)))} (${Math.round(box.height)} px)`);
        }
      }
      expect(small, `controles por debajo de 44 px: ${small.join(" | ")}`).toEqual([]);
    });
  }
});
