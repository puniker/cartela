import { expect, test, type Locator } from "@playwright/test";

import { loadState } from "./helpers/state";

/**
 * Carta pública (`/c/[slug]`, contrato §3.4 y §4). La carta publicada con es + en es la del
 * negocio «rico» que siembra `global-setup.ts` (no hace falta configurar nada).
 */

const ALL_LANGUAGES = ["es", "eu", "ca", "gl", "en", "fr", "de", "it"] as const;

/** Slug del negocio sembrado con 2 idiomas activos (es, en), publicado. Se lee al ejecutar el test. */
const richSlug = () => loadState().businesses.rico.slug;

test.describe("Carta pública", () => {
  test("un slug inexistente responde 404 con texto de 'no existe'", async ({ page }) => {
    const response = await page.goto("/c/qa-slug-que-no-existe-123");
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/no existe/i)).toBeVisible();
  });
});

/**
 * Selector de idiomas: píldora «ES ⌄» que abre la hoja «Idioma de la carta» (spec rediseno-v4,
 * diseño gl1GR; shared/language-sheet.tsx). Usa la carta publicada con es + en.
 */
test.describe("Carta pública: selector de idiomas", () => {
  let slug = "";
  test.beforeEach(() => {
    slug = richSlug();
  });

  /** Texto VISIBLE de un enlace (excluye `sr-only` y lo oculto por CSS). */
  async function visibleText(link: Locator): Promise<string> {
    return link.evaluate((a) => {
      const parts: string[] = [];
      const walk = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const parent = node.parentElement;
          if (!parent) return;
          const rect = parent.getBoundingClientRect();
          const style = getComputedStyle(parent);
          const hidden =
            style.display === "none" ||
            style.visibility === "hidden" ||
            rect.width <= 1 ||
            rect.height <= 1 ||
            style.clipPath.includes("inset(50%)") ||
            style.clip === "rect(0px, 0px, 0px, 0px)";
          if (!hidden) parts.push(node.textContent ?? "");
          return;
        }
        node.childNodes.forEach(walk);
      };
      walk(a);
      return parts.join(" ").replace(/\s+/g, " ").trim();
    });
  }

  test("hoja de idiomas: se abre con la píldora, aria-current, 44 px, nombre accesible, Escape y navegación", async ({ page }) => {
    const response = await page.goto(`/c/${slug}/es`);
    expect(response?.status(), `/c/${slug}/es debe ser una carta publicada`).toBe(200);
    await expect(page).toHaveURL(new RegExp(`/c/${slug}/es$`));

    const links = page.locator("a[data-menu-lang]");
    const count = await links.count();
    test.skip(count < 2, "La carta solo tiene un idioma activo: no hay selector");

    // La píldora abre la hoja (diálogo modal) y el foco va a su título; Escape la cierra.
    const pill = page.locator('a[href="#idiomas"]').first();
    const sheet = page.getByRole("dialog", { name: "Idioma de la carta" });
    await pill.click();
    await expect(sheet).toBeVisible();
    await expect(page.locator("#idiomas-titulo")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(pill).toBeFocused();
    await pill.click();
    await expect(sheet).toBeVisible();

    // aria-current solo en el idioma actual.
    await expect(page.locator('a[data-menu-lang][aria-current="true"]')).toHaveCount(1);
    await expect(page.locator('a[data-menu-lang="es"]')).toHaveAttribute("aria-current", "true");

    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const link = links.nth(i);
      const code = (await link.getAttribute("data-menu-lang")) ?? "";
      codes.push(code);

      await expect(link).toHaveAttribute("href", `/c/${slug}/${code}`);
      await expect(link).toHaveAttribute("hreflang", code);

      // Zona táctil ≥ 44 px (en móvil y en escritorio: la carta no baja de 44).
      const box = await link.boundingBox();
      expect(box, `bandera ${code} sin caja`).not.toBeNull();
      expect(box!.height, `alto de ${code}`).toBeGreaterThanOrEqual(44 - 0.5);
      expect(box!.width, `ancho de ${code}`).toBeGreaterThanOrEqual(44 - 0.5);

      // WCAG 2.5.3: el nombre accesible contiene el texto visible.
      const visible = await visibleText(link);
      expect(visible, `texto visible de ${code}`).not.toBe("");
      const escaped = visible.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      await expect(link).toHaveAccessibleName(new RegExp(escaped, "i"));
    }

    // Pulsar otro idioma navega a /c/<slug>/<code> y mueve aria-current.
    const other = codes.find((c) => c !== "es")!;
    await page.locator(`a[data-menu-lang="${other}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/c/${slug}/${other}$`));
    await expect(page.locator(`a[data-menu-lang="${other}"]`)).toHaveAttribute("aria-current", "true");
    await expect(page.locator('a[data-menu-lang][aria-current="true"]')).toHaveCount(1);
  });

  test("un idioma no activo en la URL redirige a un idioma activo", async ({ page }) => {
    const response = await page.goto(`/c/${slug}/es`);
    expect(response?.status(), `/c/${slug}/es debe ser una carta publicada`).toBe(200);
    const active = await page.locator("a[data-menu-lang]").evaluateAll((as) =>
      as.map((a) => a.getAttribute("data-menu-lang") ?? ""),
    );
    const enabled = active.length > 0 ? active : ["es"];
    const inactive = ALL_LANGUAGES.find((c) => !enabled.includes(c));
    test.skip(!inactive, "La carta tiene los 8 idiomas activos: no hay idioma inactivo que probar");

    await page.goto(`/c/${slug}/${inactive}`);
    await expect(page).not.toHaveURL(new RegExp(`/c/${slug}/${inactive}$`));
    const match = new URL(page.url()).pathname.match(new RegExp(`^/c/${slug}/([a-z]+)$`));
    expect(match, `URL tras redirigir: ${page.url()}`).not.toBeNull();
    expect(enabled).toContain(match![1]);
  });
});
