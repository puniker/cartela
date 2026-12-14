import { expect, test } from "@playwright/test";

import { signIn } from "./helpers/session";
import { loadState } from "./helpers/state";

/**
 * Navegación del panel (spec rediseno-v4 D3, D10, D13):
 * - Escritorio: barra lateral con Inicio, Carta, Visitas, Diseño, QR, Ajustes y Equipo.
 *   Solo «Equipo» lleva «Próximamente»; Visitas ya tiene su página (specs/visitas §7.1).
 *   `/panel/mas` → `/panel`.
 * - Móvil: tab bar con Inicio, Carta, Diseño, QR y Más; «Más» lista Visitas, Ajustes y Equipo
 *   (próximamente).
 * - `/panel/idiomas` redirige a la pestaña «Idiomas» de Carta (`/panel/carta/idiomas`).
 */

test.describe("Navegación del panel", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, "a", loadState().businesses.rico.id);
  });

  test("/panel/idiomas redirige a /panel/carta/idiomas", async ({ page }) => {
    await page.goto("/panel/idiomas");
    await expect(page).toHaveURL(/\/panel\/carta\/idiomas$/);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  });
});

test.describe("Navegación del panel · escritorio", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Barra lateral: solo en escritorio");
    await signIn(page, "a", loadState().businesses.rico.id);
  });

  test("la barra lateral muestra Visitas sin «Próximamente» (Equipo sí) y Visitas lleva a sus cifras", async ({ page }) => {
    await page.goto("/panel");
    const sidebar = page.getByRole("navigation").filter({ has: page.getByRole("link", { name: /Visitas/ }) });
    const visits = sidebar.getByRole("link", { name: /Visitas/ });
    const team = sidebar.getByRole("link", { name: /Equipo/ });
    await expect(visits).not.toContainText("Próximamente");
    await expect(team).toContainText("Próximamente");

    await visits.click();
    await expect(page).toHaveURL(/\/panel\/visitas$/);
    await expect(page.getByRole("heading", { level: 1, name: "Visitas" })).toBeVisible();
    await expect(page.getByText("Próximamente").filter({ visible: true })).toHaveCount(1); // solo Equipo
  });

  test("Equipo muestra «Próximamente» y su página no tiene formularios funcionales", async ({ page }) => {
    await page.goto("/panel/equipo");
    await expect(page.getByRole("heading", { level: 1, name: "Equipo" })).toBeVisible();
    await expect(page.getByText("Próximamente").filter({ visible: true }).first()).toBeVisible();
    await expect(page.locator("form")).toHaveCount(0);
  });

  test("/panel/mas redirige a /panel en escritorio", async ({ page }) => {
    await page.goto("/panel/mas");
    await expect(page).toHaveURL(/\/panel$/);
  });
});

test.describe("Navegación del panel · móvil", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "movil", "Tab bar y «Más»: solo en móvil");
    await signIn(page, "a", loadState().businesses.rico.id);
  });

  test("la tab bar tiene Inicio, Carta, Diseño, QR y Más", async ({ page }) => {
    await page.goto("/panel");
    const tabBar = page.getByRole("navigation").filter({ has: page.getByRole("link", { name: "Más", exact: true }) });
    const names = (await tabBar.getByRole("link").allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    expect(names).toEqual(["Inicio", "Carta", "Diseño", "QR", "Más"]);
  });

  test("«Más» lista Visitas, Ajustes del local y Equipo (próximamente)", async ({ page }) => {
    await page.goto("/panel/mas");
    await expect(page.getByRole("heading", { level: 1, name: "Más" })).toBeVisible();
    const visits = page.getByRole("link", { name: /Visitas/ });
    await expect(visits).not.toContainText("Próximamente");
    await expect(page.getByRole("link", { name: /Ajustes del local/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Equipo/ })).toContainText("Próximamente");
    // Sin fila «Tema» (D1).
    await expect(page.getByText(/^Tema$/)).toHaveCount(0);

    await visits.click();
    await expect(page).toHaveURL(/\/panel\/visitas$/);
    await expect(page.getByRole("heading", { level: 1, name: "Visitas" })).toBeVisible();
    await expect(page.getByText("Próximamente").filter({ visible: true })).toHaveCount(0);
  });
});
