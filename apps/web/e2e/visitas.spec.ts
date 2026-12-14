import type { VisitStats } from "@cartela/shared/schemas";
import { expect, test, type Browser, type BrowserContext, type Page, type APIRequestContext } from "@playwright/test";

import { apiOk, createBusiness, createCategory, createDish, patchBusiness } from "./helpers/api";
import { signIn } from "./helpers/session";
import { loadState } from "./helpers/state";

/*
 * Visitas de la carta (specs/visitas/spec.md §3, §7 y §8). Contador en la carta pública
 * (`MenuVisitBeacon` → `POST /api/visitas`), QR (`#qr`) con 307/308, carta oculta y la página
 * `/panel/visitas` (teclado, selector de mes y zoom 200 %).
 *
 * Datos: cada test crea SU propio local con el usuario A (sin registrar usuarios nuevos). La carta
 * pública está cacheada en Next: el local se deja en su estado final ANTES de pedir su carta.
 * Los visitantes van en contextos NUEVOS, sin cookies ni storage. Los positivos esperan con
 * `expect.poll`; los negativos esperan 6 s (el aviso se envía tras `load` + `requestIdleCallback`).
 */

const EN_GB = "en-GB";

/**
 * IP de visitante propia de cada test (rango de documentación, RFC 5737). La API limita a 30 visitas
 * por minuto y IP; sin `x-forwarded-for` (en local) todas las cartas de la suite llegan con la IP del
 * servidor Next y comparten ese único cupo. `extraHTTPHeaders` también cubre el `sendBeacon`.
 */
function visitorIp(n: number): string {
  return `203.0.113.${n}`;
}

/** Estadísticas del local (permiso visits:read: el usuario A es administrador). */
function stats(token: string, businessId: string): Promise<VisitStats> {
  return apiOk<VisitStats>("GET", `/v1/businesses/${businessId}/visits`, { token });
}

/** Total del mes en curso (lo que muestra Inicio). */
async function totalOf(token: string, businessId: string): Promise<number> {
  return (await stats(token, businessId)).current.total;
}

/** Local nuevo del usuario A con idiomas es + en. Si `publish` es false queda oculto. */
async function createLocal(caso: string, publish: boolean, slug = `qa-vis-${caso}-${Date.now().toString(36)}`) {
  const { users } = loadState();
  const business = await createBusiness(users.a.token, { name: `Visitas QA ${caso}`, slug });
  await patchBusiness(users.a.token, business.id, { enabled_languages: ["es", "en"], is_published: publish });
  return business;
}

/** Respuesta del aviso de visita del propio navegador (`sendBeacon` o `fetch`). */
function beaconResponse(page: Page) {
  return page.waitForResponse((r) => new URL(r.url()).pathname === "/api/visitas" && r.request().method() === "POST");
}

/** Fecha «YYYY-MM-DD» de un instante en Europe/Madrid (no el reloj local del runner). */
function madridDate(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/** Contexto de visitante nuevo (sin cookies) en el idioma indicado. */
async function newVisitor(browser: Browser, baseURL: string | undefined, locale: string, ip: string) {
  const context: BrowserContext = await browser.newContext({
    locale,
    baseURL,
    extraHTTPHeaders: { "x-forwarded-for": ip },
  });
  const page = await context.newPage();
  return { context, page };
}

/** Visita registrada desde Node (sin navegador): cuenta como una visita del día. */
async function recordVisitFromNode(request: APIRequestContext, slug: string, ip: string) {
  const response = await request.post("/api/visitas", {
    headers: { "x-forwarded-for": ip },
    data: { slug, source: "link", device_language: "es" },
  });
  expect(response.status()).toBe(204);
}

test.describe("Visitas: contador de la carta pública", () => {
  test("enlace normal cuenta 1 y sale en Inicio; recargar o cambiar de idioma no suman", async ({
    browser,
    baseURL,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Un solo proyecto: evita duplicar visitas");
    const { users } = loadState();
    const ip = visitorIp(1);
    const business = await createLocal("enlace", true);
    const { slug, id } = business;
    // Carta con contenido (sin platos no hay selector de idiomas), antes de pedirla por primera vez.
    const category = await createCategory(users.a.token, id, { es: { name: "Entrantes" }, en: { name: "Starters" } });
    await createDish(users.a.token, id, {
      category_id: category,
      translations: { es: { name: "Croquetas" }, en: { name: "Croquettes" } },
      price: 9,
      allergen_codes: [],
      is_available: true,
    });
    const { context, page } = await newVisitor(browser, baseURL, EN_GB, ip);
    try {
      // El cuerpo se lee de la petición interceptada: `sendBeacon` con Blob no siempre expone postData().
      let body: string | null = null;
      await page.route("**/api/visitas", async (route) => {
        body = route.request().postData();
        await route.continue();
      });
      const beacon = beaconResponse(page);
      await page.goto(`/c/${slug}`);
      const response = await beacon;
      expect(response.status()).toBe(204);
      expect(response.headers()["set-cookie"]).toBeUndefined();
      expect(JSON.parse(body ?? "null")).toEqual({
        slug,
        source: "link",
        device_language: "en",
      });
      await expect.poll(() => totalOf(users.a.token, id), { timeout: 15_000 }).toBe(1);
      const first = await stats(users.a.token, id);
      expect(first.current.sources).toEqual({ qr: 0, link: 1 });
      expect(first.current.languages).toEqual([{ code: "en", visits: 1 }]);

      // Recargar no cuenta.
      await page.reload();
      await page.waitForTimeout(6000);
      expect(await totalOf(users.a.token, id)).toBe(1);

      // Cambiar de idioma desde la propia carta no cuenta (misma carta como referrer).
      const pill = page.locator('a[href="#idiomas"]').first();
      await pill.click({ timeout: 10_000 });
      // La hoja está en el idioma de la carta (en inglés aquí): se localiza por rol, que es único.
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.locator('a[data-menu-lang="es"]').click({ timeout: 10_000 });
      await expect(page).toHaveURL(new RegExp(`/c/${slug}/es$`));
      await page.waitForTimeout(6000);
      expect(await totalOf(users.a.token, id)).toBe(1);

      // Inicio del panel: la tarjeta «Visitas a tu carta» muestra 1 y enlaza a Visitas.
      await signIn(page, "a", id);
      await page.goto("/panel");
      const card = page.getByRole("region", { name: "Visitas a tu carta" });
      await expect(card.locator("p").first()).toHaveText(/^1 visitas$/);
      await expect(card.getByRole("link", { name: "Ver estadísticas" })).toHaveAttribute("href", "/panel/visitas");
    } finally {
      await context.close();
    }
  });

  test("la carta pública no crea cookies ni entradas de localStorage o sessionStorage", async ({
    browser,
    baseURL,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Un solo proyecto: evita duplicar visitas");
    const { users } = loadState();
    const ip = visitorIp(2);
    const business = await createLocal("privacidad", true);
    const { context, page } = await newVisitor(browser, baseURL, "es-ES", ip);
    try {
      const beacon = beaconResponse(page);
      await page.goto(`/c/${business.slug}`);
      // Esperar al aviso: así el contador ya ha corrido cuando se comprueba el almacenamiento.
      expect((await beacon).status()).toBe(204);
      expect(await context.cookies()).toEqual([]);
      const storage = await page.evaluate(() => ({
        local: localStorage.length,
        session: sessionStorage.length,
      }));
      expect(storage).toEqual({ local: 0, session: 0 });
      await expect.poll(() => totalOf(users.a.token, business.id), { timeout: 15_000 }).toBe(1);
    } finally {
      await context.close();
    }
  });

  test("con sesión del panel no cuenta, ni en la carta ni en la vista previa del cliente", async ({
    browser,
    baseURL,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Un solo proyecto: evita duplicar visitas");
    const { users } = loadState();
    const ip = visitorIp(3);
    const business = await createLocal("sesion", true);
    const { context, page } = await newVisitor(browser, baseURL, "es-ES", ip);
    try {
      await signIn(page, "a", business.id);
      const beacon = beaconResponse(page);
      await page.goto(`/c/${business.slug}`);
      // El aviso llega y el route handler lo descarta (204) por la cookie de sesión.
      expect((await beacon).status()).toBe(204);
      await page.waitForTimeout(6000);
      expect(await totalOf(users.a.token, business.id)).toBe(0);

      await page.goto("/vista-previa/cliente");
      await page.waitForTimeout(6000);
      expect(await totalOf(users.a.token, business.id)).toBe(0);
    } finally {
      await context.close();
    }
  });
});

test.describe("Visitas: QR y redirecciones (móvil)", () => {
  test("QR (#qr) con 307 por idioma desactivado cuenta como qr y la URL queda sin #qr", async ({
    browser,
    baseURL,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "movil", "Solo en el proyecto móvil");
    const { users } = loadState();
    const ip = visitorIp(4);
    const business = await createLocal("qr-idioma", true);
    const { slug, id } = business;

    // Variante 1: /c/<slug>#qr con idioma del navegador fr (no activo) → 307 a /es.
    const first = await newVisitor(browser, baseURL, "fr-FR", ip);
    try {
      const statuses: number[] = [];
      first.page.on("response", (r) => {
        if (r.url().includes(`/c/${slug}`)) statuses.push(r.status());
      });
      const beacon = beaconResponse(first.page);
      await first.page.goto(`/c/${slug}#qr`);
      expect(statuses).toContain(307);
      expect((await beacon).status()).toBe(204);
      await expect(first.page).toHaveURL(new RegExp(`/c/${slug}/es`));
      await expect.poll(() => new URL(first.page.url()).hash, { timeout: 15_000 }).toBe("");
      expect(await first.page.evaluate(() => window.location.hash)).toBe("");
      await expect.poll(() => totalOf(users.a.token, id), { timeout: 15_000 }).toBe(1);
      const s1 = await stats(users.a.token, id);
      expect(s1.current.sources.qr).toBe(1);
      expect(s1.current.languages).toEqual([{ code: "fr", visits: 1 }]);
    } finally {
      await first.context.close();
    }

    // Variante 2: /c/<slug>/fr#qr directo → 307 a /es conservando #qr → cuenta como qr.
    const second = await newVisitor(browser, baseURL, "fr-FR", ip);
    try {
      const statuses: number[] = [];
      second.page.on("response", (r) => {
        if (r.url().includes(`/c/${slug}/fr`)) statuses.push(r.status());
      });
      const beacon = beaconResponse(second.page);
      await second.page.goto(`/c/${slug}/fr#qr`);
      expect(statuses).toContain(307);
      expect((await beacon).status()).toBe(204);
      await expect.poll(() => new URL(second.page.url()).hash, { timeout: 15_000 }).toBe("");
      await expect.poll(() => totalOf(users.a.token, id), { timeout: 15_000 }).toBe(2);
      expect((await stats(users.a.token, id)).current.sources.qr).toBe(2);
    } finally {
      await second.context.close();
    }
  });

  test("QR (#qr) con 308 por slug antiguo cuenta para el mismo local", async ({ browser, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== "movil", "Solo en el proyecto móvil");
    const { users } = loadState();
    const ip = visitorIp(5);
    const ts = Date.now().toString(36);
    const oldSlug = `qa-vis-308-${ts}-antiguo`;
    const newSlug = `qa-vis-308-${ts}-nuevo`;
    // Local con el slug antiguo y, antes de abrir ninguna carta, el cambio a su slug nuevo.
    const business = await createLocal("qr-antiguo", true, oldSlug);
    await patchBusiness(users.a.token, business.id, { slug: newSlug });

    const { context, page } = await newVisitor(browser, baseURL, "es-ES", ip);
    try {
      const statuses: number[] = [];
      page.on("response", (r) => {
        if (r.url().includes(`/c/${oldSlug}`)) statuses.push(r.status());
      });
      const beacon = beaconResponse(page);
      await page.goto(`/c/${oldSlug}#qr`);
      expect(statuses).toContain(308);
      expect((await beacon).status()).toBe(204);
      await expect(page).toHaveURL(new RegExp(`/c/${newSlug}/es$`));
      await expect.poll(() => new URL(page.url()).hash, { timeout: 15_000 }).toBe("");
      await expect.poll(() => totalOf(users.a.token, business.id), { timeout: 15_000 }).toBe(1);
      const s = await stats(users.a.token, business.id);
      expect(s.current.sources.qr).toBe(1);
    } finally {
      await context.close();
    }
  });
});

test.describe("Visitas: carta oculta", () => {
  test("carta oculta: 404, no cuenta (ni con el aviso directo) y Visitas lo avisa", async ({
    browser,
    baseURL,
    request,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Un solo proyecto: evita duplicar visitas");
    const { users } = loadState();
    const ip = visitorIp(6);
    const business = await createLocal("oculta", false);
    const { context, page } = await newVisitor(browser, baseURL, "es-ES", ip);
    try {
      const response = await page.goto(`/c/${business.slug}`);
      expect(response?.status()).toBe(404);
      await page.waitForTimeout(6000);
      expect(await totalOf(users.a.token, business.id)).toBe(0);

      // Aviso directo a la API a través de la web: 204 para no dar pistas, pero no cuenta.
      const post = await request.post("/api/visitas", {
        headers: { "x-forwarded-for": ip },
        data: { slug: business.slug, source: "link", device_language: "es" },
      });
      expect(post.status()).toBe(204);
      expect(await totalOf(users.a.token, business.id)).toBe(0);

      await signIn(page, "a", business.id);
      await page.goto("/panel/visitas");
      await expect(
        page.getByText("Tu carta está oculta: no se cuentan visitas mientras esté oculta."),
      ).toBeVisible();
    } finally {
      await context.close();
    }
  });
});

test.describe("Visitas: panel", () => {
  test("gráfico «Visitas por día» con teclado: Tab, flechas, Inicio/Fin, tooltip y foco visible", async ({
    request,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Solo en escritorio");
    const { users } = loadState();
    const ip = visitorIp(7);
    const business = await createLocal("teclado", true);
    await recordVisitFromNode(request, business.slug, ip);
    await expect.poll(() => totalOf(users.a.token, business.id), { timeout: 15_000 }).toBe(1);

    await signIn(page, "a", business.id);
    await page.goto("/panel/visitas");

    // «Hoy» sale de la fecha de generación de las cifras en Madrid (una barra por día pasado, hoy incluido).
    const s = await stats(users.a.token, business.id);
    const today = Number(madridDate(s.generated_at).slice(8));
    test.skip(today === 1, "Hoy es el día 1: no hay día anterior que recorrer");

    const group = page.getByRole("group", { name: /Visitas por día/ });
    const bars = group.locator("[data-bar]");
    await expect(bars).toHaveCount(today);
    const todayBar = bars.nth(today - 1);
    await expect(todayBar).toHaveAttribute("tabindex", "0");

    // Tab desde el selector de mes (el elemento anterior al gráfico) llega a la barra de hoy.
    await page.getByRole("button", { name: /elegir otro mes/ }).focus();
    await page.keyboard.press("Tab");
    await expect(todayBar).toBeFocused();

    // ← enfoca el día anterior: tooltip visible («Vie 11 · 0») y resto de barras fuera del Tab.
    await page.keyboard.press("ArrowLeft");
    const yesterday = bars.nth(today - 2);
    await expect(yesterday).toBeFocused();
    const tooltip = yesterday.locator("span").last();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText(new RegExp(`^[a-záéíóú]+ ${today - 1} · 0$`, "i"));
    await expect(group.locator('[data-bar][tabindex="0"]')).toHaveCount(1);
    await expect(group.locator('[data-bar][tabindex="-1"]')).toHaveCount(today - 1);

    // Inicio → primer día; Fin → hoy.
    await page.keyboard.press("Home");
    await expect(bars.nth(0)).toBeFocused();
    await page.keyboard.press("End");
    await expect(todayBar).toBeFocused();

    // Foco visible: contorno con estilo distinto de none y de 0 px.
    const outline = await todayBar.evaluate((el) => {
      const style = getComputedStyle(el);
      return { style: style.outlineStyle, width: style.outlineWidth };
    });
    expect(outline.style).not.toBe("none");
    expect(outline.width).not.toBe("0px");
  });

  test("selector de mes: Enter abre el menú con el mes en curso, Escape devuelve el foco; sin meses anteriores ni siguientes", async ({
    request,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Solo en escritorio");
    const { users } = loadState();
    const ip = visitorIp(8);
    const business = await createLocal("mes", true);
    await recordVisitFromNode(request, business.slug, ip);
    await expect.poll(() => totalOf(users.a.token, business.id), { timeout: 15_000 }).toBe(1);

    await signIn(page, "a", business.id);
    await page.goto("/panel/visitas");

    const trigger = page.getByRole("button", { name: /elegir otro mes/ });
    await expect(trigger).toBeVisible();
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await expect(menu.locator('[aria-current="page"]')).toHaveCount(1);

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    // Local creado este mes: no hay mes anterior ni siguiente a los que ir.
    await expect(page.getByRole("button", { name: "Mes anterior" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Mes siguiente" })).toBeDisabled();
  });

  test("zoom 200 % (640×400): /panel/visitas no tiene scroll horizontal", async ({ request, page }, testInfo) => {
    test.skip(testInfo.project.name !== "escritorio", "Solo en escritorio");
    const { users } = loadState();
    const ip = visitorIp(9);
    const business = await createLocal("zoom", true);
    await recordVisitFromNode(request, business.slug, ip);
    await expect.poll(() => totalOf(users.a.token, business.id), { timeout: 15_000 }).toBe(1);

    await signIn(page, "a", business.id);
    await page.setViewportSize({ width: 640, height: 400 });
    await page.goto("/panel/visitas");
    await expect(page.getByRole("heading", { name: "Visitas" }).first()).toBeVisible();
    const overflow = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(overflow.scroll).toBeLessThanOrEqual(overflow.client + 1);
  });
});
