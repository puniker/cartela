import { expect, test } from "@playwright/test";

/**
 * Control de acceso sin sesión. El proxy (src/proxy.ts) redirige las rutas protegidas a
 * `/login?next=<ruta original>`. No se crea ninguna cuenta ni se inicia sesión.
 */

const PROTECTED_PATHS = [
  "/panel",
  "/panel/carta",
  "/panel/carta/idiomas",
  "/panel/equipo",
  "/panel/mas",
  "/panel/visitas",
  "/panel/qr",
  "/panel/diseno",
  "/panel/ajustes",
  "/onboarding",
];

test.describe("Acceso sin sesión", () => {
  for (const path of PROTECTED_PATHS) {
    test(`${path} redirige a /login conservando next=${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL((url) => url.pathname === "/login" && url.searchParams.get("next") === path);
      await expect(page.getByRole("heading", { level: 1, name: "Entra en tu panel" })).toBeVisible();
    });
  }

  test("/login?next=https://evil.com carga la página y no sale del sitio", async ({ page, baseURL }) => {
    const response = await page.goto("/login?next=https://evil.com");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "Entra en tu panel" })).toBeVisible();

    const current = new URL(page.url());
    expect(current.origin).toBe(new URL(baseURL ?? "http://localhost:3000").origin);
    expect(current.pathname).toBe("/login");
    // El `next` externo se descarta: no debe llegar al formulario.
    await expect(page.locator('input[name="next"]')).toHaveCount(0);
  });

  test("/login?next=//evil.com carga la página y no sale del sitio", async ({ page, baseURL }) => {
    const response = await page.goto("/login?next=//evil.com");
    expect(response?.status()).toBe(200);
    const current = new URL(page.url());
    expect(current.origin).toBe(new URL(baseURL ?? "http://localhost:3000").origin);
    await expect(page.locator('input[name="next"]')).toHaveCount(0);
  });
});
