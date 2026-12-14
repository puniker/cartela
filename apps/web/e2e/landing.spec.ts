import { expect, test } from "@playwright/test";

/**
 * Landing pública (`/`). Solo navegación y contenido: no hay llamadas a la API ni datos.
 * Criterio 7 del contrato: en ningún punto del producto se genera un ticket, una factura ni un cobro.
 */

test.describe("Landing", () => {
  test("responde 200 y tiene un único h1 visible", async ({ page }) => {
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("el CTA 'Crear mi carta gratis' lleva a /registro", async ({ page }) => {
    await page.goto("/");
    // En móvil el CTA de la cabecera está oculto: se pulsa el primero visible (cabecera o hero).
    await page.getByRole("link", { name: "Crear mi carta gratis" }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/registro$/);
    await expect(page.getByRole("heading", { level: 1, name: "Crea tu carta gratis" })).toBeVisible();
  });

  test("el enlace 'Entrar' de la cabecera lleva a /login", async ({ page }) => {
    await page.goto("/");
    // En cabecera «Entrar» es visible en todos los anchos (el CTA «Crear mi carta gratis» no en móvil).
    await page.getByRole("link", { name: "Entrar", exact: true }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1, name: "Entra en tu panel" })).toBeVisible();
  });

  test("el pie enlaza aviso legal, privacidad y cookies", async ({ page }) => {
    await page.goto("/");
    // Se comprueba por href (el texto del enlace puede variar con el copy).
    const footer = page.getByRole("contentinfo");
    for (const href of ["/aviso-legal", "/privacidad", "/cookies"]) {
      await expect(footer.locator(`a[href="${href}"]`), href).toHaveCount(1);
    }
  });

  test("las páginas legales enlazadas responden 200", async ({ page }) => {
    for (const path of ["/aviso-legal", "/privacidad", "/cookies"]) {
      const response = await page.request.get(path);
      expect(response.status(), path).toBe(200);
    }
  });

  test("el copy no presenta tickets, facturas ni cobros como funciones del producto (criterio 7)", async ({ page }) => {
    await page.goto("/");
    const text = await page.locator("body").innerText();
    // Solo se permiten frases que lo NIEGUEN (p. ej. "No toca tu caja ni tu facturación"),
    // preguntas (FAQ: "¿Tengo que cambiar de TPV o de forma de facturar?") y frases que lo
    // atribuyen al TPV del propio local ("Sigues cobrando y facturando con tu caja de siempre").
    const sensitive = /\b(factura\w*|tickets?|cobr\w*|pagos?|pagar)\b/i;
    const negation = /\b(no|sin|ni)\b/i;
    const ownPos = /\b(tu|su)s? (caja|tpv)\b/i;
    const sentences = text.split(/[.!?:;\n]+/).map((s) => s.trim()).filter(Boolean);
    const offending = sentences.filter(
      (s) => sensitive.test(s) && !negation.test(s) && !s.startsWith("¿") && !ownPos.test(s),
    );
    expect(offending, `frases que afirman tickets/facturas/cobros: ${offending.join(" | ")}`).toEqual([]);
  });
});
