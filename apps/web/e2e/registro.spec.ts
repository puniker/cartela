import { expect, test } from "@playwright/test";

/**
 * Validaciones del formulario de registro SIN enviar credenciales válidas.
 *
 * La server action `signupAction` valida email, longitud de contraseña y aceptación de la
 * privacidad ANTES de llamar a la API (`POST /v1/auth/signup`). Por eso cada caso de aquí
 * devuelve errores de campo sin llamar a la API: ningún test crea usuarios reales.
 * NO escribir aquí un caso totalmente válido.
 */

const VALID_PASSWORD = "contraseña-segura-123";
const VALID_EMAIL = "qa-test@example.test";

test.describe("Registro: validaciones de formulario", () => {
  test("enviar vacío muestra los errores de email, contraseña y privacidad", async ({ page }) => {
    await page.goto("/registro");
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();

    await expect(page.getByText("Escribe un email válido.")).toBeVisible();
    await expect(page.getByText("La contraseña debe tener al menos 8 caracteres.")).toBeVisible();
    await expect(
      page.getByText("Debes aceptar la política de privacidad para crear la cuenta."),
    ).toBeVisible();

    await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Contraseña", { exact: true })).toHaveAttribute("aria-invalid", "true");
  });

  for (const email of ["sin-arroba.example.test", "qa@", "@example.test", "qa@dominio", "qa test@example.test"]) {
    test(`email inválido (${email}) muestra error de email y no el de contraseña`, async ({ page }) => {
      await page.goto("/registro");
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByLabel("Contraseña", { exact: true }).fill(VALID_PASSWORD);
      await page.getByLabel(/acepto la/i).check();
      await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();

      await expect(page.getByText("Escribe un email válido.")).toBeVisible();
      await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByText(/La contraseña debe tener/)).toHaveCount(0);
    });
  }

  test("contraseña de 7 caracteres muestra el error y la ayuda de mínimo 8", async ({ page }) => {
    await page.goto("/registro");
    await expect(page.getByText("Mínimo 8 caracteres.")).toBeVisible();

    await page.getByLabel("Email", { exact: true }).fill(VALID_EMAIL);
    await page.getByLabel("Contraseña", { exact: true }).fill("1234567");
    await page.getByLabel(/acepto la/i).check();
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();

    await expect(page.getByText("La contraseña debe tener al menos 8 caracteres.")).toBeVisible();
    await expect(page.getByText("Escribe un email válido.")).toHaveCount(0);
  });

  test("sin aceptar la política de privacidad muestra el error del checkbox", async ({ page }) => {
    await page.goto("/registro");
    await page.getByLabel("Email", { exact: true }).fill(VALID_EMAIL);
    await page.getByLabel("Contraseña", { exact: true }).fill(VALID_PASSWORD);
    await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();

    await expect(
      page.getByText("Debes aceptar la política de privacidad para crear la cuenta."),
    ).toBeVisible();
    await expect(page.getByLabel(/acepto la/i)).toHaveAttribute("aria-invalid", "true");
  });

  test("el enlace de la política de privacidad del formulario lleva a /privacidad", async ({ page }) => {
    await page.goto("/registro");
    await page.locator("form").getByRole("link", { name: "política de privacidad" }).click();
    await expect(page).toHaveURL(/\/privacidad$/);
  });

  test("el enlace 'Entra' lleva a /login", async ({ page }) => {
    await page.goto("/registro");
    await page.getByRole("link", { name: "Entra", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});
