import { expect, test } from "@playwright/test";

import { undersizedTouchTargets } from "./helpers/touch";

/**
 * Solo tema claro (spec rediseno-v4 D1), sin sesión: landing y login.
 * - Con `prefers-color-scheme: dark`, o con `theme=dark` en localStorage, la página sigue en claro:
 *   sin clase `dark` en `<html>`, `color-scheme: light`, fondo claro y sin selector de tema.
 * - En móvil, los controles principales miden al menos 44 px (CLAUDE.md regla 11).
 */

const PATHS = ["/", "/login"] as const;

/** Luminancia relativa (WCAG) de un color `rgb(r, g, b)` o `rgba(r, g, b, a)`. */
function luminance(rgb: string): number {
  const [r = 0, g = 0, b = 0] = (rgb.match(/[\d.]+/g) ?? []).map(Number);
  const [R, G, B] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

for (const path of PATHS) {
  test.describe(`Solo tema claro en ${path}`, () => {
    test.use({ colorScheme: "dark" });

    test("con prefers-color-scheme: dark sigue en claro: sin clase dark, color-scheme light y fondo claro", async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("html")).not.toHaveClass(/(^|\s)dark(\s|$)/);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("light");
      const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(luminance(background), `fondo ${background}`).toBeGreaterThan(0.8);
    });

    test("con theme=dark guardado en localStorage sigue en claro", async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem("theme", "dark"));
      await page.goto(path);
      await expect(page.locator("html")).not.toHaveClass(/(^|\s)dark(\s|$)/);
      const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(luminance(background), `fondo ${background}`).toBeGreaterThan(0.8);
    });

    test("no hay selector de tema (ni «Cambiar tema» ni «Modo oscuro»)", async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("button", { name: /cambiar tema|modo (oscuro|claro)/i })).toHaveCount(0);
      await expect(page.getByRole("link", { name: /cambiar tema|modo (oscuro|claro)/i })).toHaveCount(0);
    });
  });
}

test.describe("Objetivos táctiles en móvil (≥ 44 px)", () => {
  for (const path of PATHS) {
    test(`botones, enlaces-botón, campos y casillas de ${path} miden ≥ 44 px`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "movil", "Solo en móvil: en escritorio se permite h-9");
      await page.goto(path);
      await page.waitForLoadState("networkidle");

      const { undersized, checked } = await undersizedTouchTargets(page, 44);
      expect(checked, "debería haber controles visibles").toBeGreaterThan(0);
      expect(undersized, `controles por debajo de 44 px:\n${undersized.join("\n")}`).toEqual([]);
    });
  }
});
