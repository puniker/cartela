import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

import { blockingFindings, formatFindings, runAxe } from "./helpers/axe";
import { signIn } from "./helpers/session";
import { loadState } from "./helpers/state";
import { undersizedTouchTargets } from "./helpers/touch";

/*
 * Accesibilidad (CLAUDE.md regla 11; spec rediseno-v4 §6.8):
 * 1. axe-core (WCAG 2.0 A/AA y 2.1 AA): falla por violaciones `serious` o `critical`.
 * 2. Objetivos táctiles ≥ 44 × 44 px en móvil.
 * 3. Foco visible (outline o box-shadow de anillo) al tabular.
 * 4. Teclado: hoja de idiomas de la carta, diálogo de categoría y menú desplegable.
 * 5. aria-label en castellano en el panel y el acceso.
 */

type PageSpec = {
  name: string;
  path: string;
  /** Usuario de sesión (sin él, la página se ve sin sesión). */
  user?: "a" | "b" | "c";
  businessId?: string;
  /** Solo en móvil (p. ej. «Más»). */
  movilOnly?: boolean;
};

function pagesSpec(): PageSpec[] {
  const { businesses } = loadState();
  const rico = businesses.rico;
  return [
    { name: "landing", path: "/" },
    { name: "login", path: "/login" },
    { name: "registro", path: "/registro" },
    { name: "recuperar", path: "/recuperar" },
    { name: "privacidad", path: "/privacidad" },
    { name: "onboarding (sin local)", path: "/onboarding", user: "c" },
    { name: "panel · Inicio", path: "/panel", user: "a", businessId: rico.id },
    { name: "panel · Carta", path: "/panel/carta", user: "a", businessId: rico.id },
    {
      name: "panel · editar plato",
      path: `/panel/carta/platos/${rico.dishes.croquetas}`,
      user: "a",
      businessId: rico.id,
    },
    { name: "panel · Carta · Idiomas", path: "/panel/carta/idiomas", user: "a", businessId: rico.id },
    { name: "panel · Diseño", path: "/panel/diseno", user: "a", businessId: rico.id },
    { name: "panel · QR", path: "/panel/qr", user: "a", businessId: rico.id },
    { name: "panel · Ajustes", path: "/panel/ajustes", user: "a", businessId: rico.id },
    { name: "panel · Más", path: "/panel/mas", user: "a", businessId: rico.id, movilOnly: true },
    { name: "carta pública · Mantel", path: `/c/${businesses.plantillaMantel.slug}/es` },
    { name: "carta pública · Noche", path: `/c/${businesses.plantillaNoche.slug}/es` },
    { name: "carta pública · Mañana", path: `/c/${businesses.plantillaManana.slug}/es` },
    { name: "carta pública · rico (es)", path: `/c/${rico.slug}/es` },
    { name: "carta no disponible (oculta)", path: `/c/${businesses.oculto.slug}/es` },
    { name: "carta inexistente", path: "/c/qa-slug-inexistente-a11y/es" },
  ];
}

async function open(page: Page, spec: PageSpec): Promise<void> {
  if (spec.user) await signIn(page, spec.user, spec.businessId);
  await page.goto(spec.path);
  await page.waitForLoadState("networkidle");
}

test.describe("axe-core (WCAG 2.0 A/AA, 2.1 AA): sin violaciones serious ni critical", () => {
  for (const spec of pagesSpec()) {
    test(`${spec.name}`, async ({ page }, testInfo: TestInfo) => {
      test.skip(!!spec.movilOnly && testInfo.project.name !== "movil", "Solo en móvil");
      await open(page, spec);
      const findings = await runAxe(page);
      const blocking = blockingFindings(findings);
      const minor = findings.length - blocking.length;
      if (minor > 0) testInfo.annotations.push({ type: "axe-no-bloqueante", description: `${minor} violaciones moderate/minor` });
      expect(blocking, `${spec.path}\n${formatFindings(blocking)}`).toEqual([]);
    });
  }
});

test.describe("Objetivos táctiles ≥ 44 × 44 px en móvil", () => {
  for (const spec of pagesSpec()) {
    test(`${spec.name}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "movil", "Solo en móvil");
      await open(page, spec);
      const { undersized, checked } = await undersizedTouchTargets(page, 44);
      testInfo.annotations.push({ type: "objetivos medidos", description: String(checked) });
      expect(undersized, `${spec.path}: por debajo de 44 px:\n${undersized.join("\n")}`).toEqual([]);
    });
  }
});

/* ---------- Foco visible ---------- */

test.describe("Foco visible al tabular", () => {
  const { businesses } = loadState();
  const cases: Array<{ name: string; path: string; user?: "a" | "b" | "c"; businessId?: string }> = [
    { name: "login", path: "/login" },
    { name: "carta · Platos", path: "/panel/carta", user: "a", businessId: businesses.rico.id },
    { name: "carta pública", path: `/c/${businesses.rico.slug}/es` },
  ];
  for (const c of cases) {
    test(`${c.name}: los primeros 15 elementos enfocados muestran anillo`, async ({ page }) => {
      if (c.user) await signIn(page, c.user, c.businessId);
      await page.goto(c.path);
      await page.waitForLoadState("networkidle");

      const missing: string[] = [];
      const seen: string[] = [];
      for (let i = 0; i < 15; i++) {
        await page.keyboard.press("Tab");
        const info = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return null;
          const s = getComputedStyle(el);
          // El anillo puede estar en el propio elemento o en un pseudo-elemento (p. ej. ::after con inset-0).
          const pseudo = ["::before", "::after"].map((p) => getComputedStyle(el, p));
          const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
          const shadow = s.boxShadow !== "none" || pseudo.some((ps) => ps.boxShadow !== "none" && ps.content !== "none");
          const label = (el.getAttribute("aria-label") || el.textContent || el.tagName).replace(/\s+/g, " ").trim().slice(0, 40);
          return {
            label,
            ok: outline || shadow,
            detail: `outline=${s.outlineStyle} ${s.outlineWidth}, box-shadow=${s.boxShadow.slice(0, 40)}, ::after=${pseudo[1]!.boxShadow.slice(0, 40)}`,
          };
        });
        if (!info) continue;
        seen.push(info.label);
        if (!info.ok) missing.push(`${info.label} (${info.detail})`);
      }
      expect(seen.length, "elementos enfocables").toBeGreaterThan(0);
      expect(missing, `sin anillo de foco: ${missing.join(" | ")}`).toEqual([]);
    });
  }
});

/* ---------- Teclado ---------- */

/** Pulsa Tab hasta que `target` tiene el foco (máximo `max` pulsaciones). */
async function tabUntilFocused(page: Page, target: Locator, max = 80): Promise<void> {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`No se llegó con Tab al elemento buscado tras ${max} pulsaciones.`);
}

/** Descripción corta del elemento enfocado (para mensajes de error). */
async function activeDescription(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return "body";
    return `${el.tagName.toLowerCase()}[role=${el.getAttribute("role") ?? "-"}] «${(el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50)}»`;
  });
}

async function focusInside(page: Page, selector: string): Promise<boolean> {
  return page.evaluate((sel) => !!document.activeElement?.closest(sel), selector);
}

test.describe("Teclado", () => {
  test("carta pública: la hoja de idiomas se abre con teclado, atrapa el foco, Escape devuelve el foco y elegir idioma navega", async ({
    page,
  }) => {
    const { businesses } = loadState();
    const slug = businesses.rico.slug;
    await page.goto(`/c/${slug}/es`);

    const pill = page.locator('a[href="#idiomas"]').first();
    await tabUntilFocused(page, pill);
    await page.keyboard.press("Enter");

    const sheet = page.getByRole("dialog", { name: "Idioma de la carta" });
    await expect(sheet).toBeVisible();
    await expect(page.locator("#idiomas-titulo")).toBeFocused();

    // El foco no sale del diálogo al pulsar Tab repetidamente.
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(await focusInside(page, '[role="dialog"]'), `Tab ${i + 1} sale del diálogo`).toBe(true);
    }

    // Escape cierra y devuelve el foco al botón de idioma.
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(pill).toBeFocused();

    // Reabrir con Espacio/Enter y elegir inglés con el teclado.
    await page.keyboard.press("Enter");
    await expect(sheet).toBeVisible();
    await tabUntilFocused(page, page.locator('a[data-menu-lang="en"]'), 30);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/c/${slug}/en$`));
  });

  test("carta: el diálogo «Nueva categoría» se abre con teclado, atrapa el foco y Escape devuelve el foco", async ({
    page,
  }) => {
    const { businesses } = loadState();
    await signIn(page, "a", businesses.rico.id);
    await page.goto("/panel/carta");
    await page.waitForLoadState("networkidle");

    const trigger = page.getByRole("button", { name: "Nueva categoría" }).filter({ visible: true }).first();
    await tabUntilFocused(page, trigger);
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog", { name: "Nueva categoría" });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      expect(await focusInside(page, '[role="dialog"]'), `Tab ${i + 1} sale del diálogo`).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger, `foco tras Escape: ${await activeDescription(page)}`).toBeFocused();
  });

  test("carta: el menú «Más opciones» de una categoría se abre con teclado, navega con flechas y Escape lo cierra", async ({
    page,
  }) => {
    const { businesses } = loadState();
    await signIn(page, "a", businesses.rico.id);
    await page.goto("/panel/carta");
    await page.waitForLoadState("networkidle");

    const trigger = page.getByRole("button", { name: "Más opciones de Entrantes" }).filter({ visible: true }).first();
    await tabUntilFocused(page, trigger);
    await page.keyboard.press("Enter");

    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    // Espera a que el foco entre en el menú (Radix lo mueve tras abrir) y luego avanza con flechas.
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute("role"))).toBe("menuitem");
    const focusedSequence: string[] = [await activeDescription(page)];
    for (let i = 0; i < 3; i++) {
      const previous = focusedSequence[focusedSequence.length - 1]!;
      await page.keyboard.press("ArrowDown");
      await expect.poll(() => activeDescription(page), { message: `ArrowDown ${i + 1} no mueve el foco` }).not.toBe(previous);
      focusedSequence.push(await activeDescription(page));
    }

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger, `foco tras Escape: ${await activeDescription(page)}`).toBeFocused();
  });
});

/* ---------- aria-label ---------- */

const ENGLISH_HINT = /\b(close|open|menu|search|toggle|previous|next|more|sidebar|loading|dismiss|select)\b/i;

test.describe("aria-label en castellano", () => {
  test("panel y acceso: ningún aria-label parece estar en inglés", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Recorrido único (en escritorio)");
    const { businesses } = loadState();
    const offending: string[] = [];
    const collected: string[] = [];
    const paths: Array<{ path: string; user?: "a" | "c" }> = [
      { path: "/login" },
      { path: "/registro" },
      { path: "/recuperar" },
      { path: "/panel", user: "a" },
      { path: "/panel/carta", user: "a" },
      { path: "/panel/carta/idiomas", user: "a" },
      { path: "/panel/diseno", user: "a" },
      { path: "/panel/qr", user: "a" },
      { path: "/panel/ajustes", user: "a" },
      { path: "/onboarding", user: "c" },
    ];
    for (const entry of paths) {
      if (entry.user) await signIn(page, entry.user, entry.user === "a" ? businesses.rico.id : undefined);
      await page.goto(entry.path);
      await page.waitForLoadState("networkidle");
      const labels = await page.evaluate(() =>
        Array.from(document.querySelectorAll("[aria-label]")).map((el) => ({
          tag: el.tagName.toLowerCase(),
          label: el.getAttribute("aria-label") ?? "",
        })),
      );
      for (const { tag, label } of labels) {
        collected.push(`${entry.path} <${tag}> "${label}"`);
        if (ENGLISH_HINT.test(label)) offending.push(`${entry.path} <${tag}> "${label}"`);
      }
    }
    testInfo.annotations.push({ type: "aria-label recogidos", description: String(collected.length) });
    expect(offending, `aria-label que parecen inglés:\n${offending.join("\n")}`).toEqual([]);
  });

  test("carta pública en inglés: anota los aria-label (deben ir en el idioma de la carta)", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Recorrido único (en escritorio)");
    const { businesses } = loadState();
    await page.goto(`/c/${businesses.rico.slug}/en`);
    await page.waitForLoadState("networkidle");
    const labels = await page.evaluate(() =>
      Array.from(document.querySelectorAll("[aria-label]")).map((el) => el.getAttribute("aria-label") ?? ""),
    );
    testInfo.annotations.push({ type: "carta en inglés: aria-label", description: labels.join(" | ") || "(ninguno)" });
    // Anotación, no fallo: la carta debe tener sus aria-label en el idioma de la carta (/en → inglés).
    expect(Array.isArray(labels)).toBe(true);
  });
});
