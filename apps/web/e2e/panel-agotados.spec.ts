import { expect, test, type Locator, type Page } from "@playwright/test";

import { createDish, getBusiness, getDish, setDailyReset } from "./helpers/api";
import { signIn } from "./helpers/session";
import { loadState } from "./helpers/state";

/** Patrón del nombre accesible de «Se ha acabado: X» / «Ya hay: X» (el sr-only deja un espacio antes de «:»). */
const actionName = (verb: string, dish: string) => new RegExp(`^${verb}\\s*:\\s*${dish.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);

/**
 * «¿Se ha acabado algo?» en Inicio (spec rediseno-v4 D4 y §5.5): marcar un plato como agotado
 * guarda la hora («desde las HH:MM»), se ve en Inicio y en la carta pública, y «Ya hay» lo
 * devuelve. Y el interruptor de reinicio diario se guarda.
 *
 * Datos: cada test crea SU plato (nombre único por proyecto) en el negocio «rico» (usuario A),
 * así los dos proyectos no se pisan. El reinicio diario se prueba en un negocio propio de B por
 * proyecto (`ocultarEscritorio` / `ocultarMovil`).
 */

test.use({ timezoneId: "Europe/Madrid" });

const MADRID = "Europe/Madrid";

/** Minutos del día en Madrid para un instante. */
function madridMinuteOfDay(ms: number): number {
  const parts = new Intl.DateTimeFormat("es-ES", {
    timeZone: MADRID,
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ms));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

/** Hora «HH:MM» del texto «desde las HH:MM» / «desde la 1:MM» (en minutos del día). */
function parseSoldOutMinute(text: string): number | null {
  const match = text.match(/desde (?:las|la) (\d{1,2}):(\d{2})/i);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Minutos admitidos entre `before` y `after`, con ±1 min de tolerancia. */
function allowedMinutes(before: number, after: number): Set<number> {
  const allowed = new Set<number>();
  for (let t = before - 60_000; t <= after + 60_000; t += 60_000) allowed.add(madridMinuteOfDay(t));
  return allowed;
}

/** Tarjeta (li/article) que contiene el texto exacto del plato. */
function dishCard(page: Page, name: string): Locator {
  return page.locator("li, article").filter({ has: page.getByText(name, { exact: true }) }).last();
}

test.describe("Agotados desde Inicio", () => {
  test("marcar agotado guarda la hora; aparece en Inicio y en la carta pública; «Ya hay» lo devuelve", async ({
    page,
  }, testInfo) => {
    const { businesses, users } = loadState();
    const rico = businesses.rico;
    await signIn(page, "a", rico.id);

    const name = `Plato agotable ${testInfo.project.name} ${Date.now().toString(36)}`;
    const dishId = await createDish(users.a.token, rico.id, {
      category_id: rico.categories.entrantes!,
      translations: { es: { name } },
      price: 7,
      allergen_codes: [],
      is_available: true,
    });

    // 1. Buscar el plato en Inicio y marcarlo como agotado.
    await page.goto("/panel");
    await page.getByLabel("Buscar un plato para marcarlo como agotado").fill(name);
    const before = Date.now();
    await page.getByRole("button", { name: actionName("Se ha acabado", name) }).click();
    const after = Date.now();

    // 2. La hora (Madrid, ±1 min) se ve en la fila del plato.
    const row = page.locator("li").filter({ hasText: name }).first();
    await expect(row).toContainText(/desde (las|la) \d{1,2}:\d{2}/i);
    const shown = parseSoldOutMinute((await row.innerText()).replace(/\s+/g, " "));
    expect(shown, "hora «desde las HH:MM» en la fila").not.toBeNull();
    expect(allowedMinutes(before, after).has(shown!), `hora mostrada ${shown} fuera de la ventana`).toBe(true);

    // 3. Persistido: API y recarga de Inicio (sección «Agotados ahora»).
    const apiDish = await getDish(users.a.token, rico.id, dishId);
    expect(apiDish.is_available).toBe(false);
    expect(apiDish.sold_out_at, "sold_out_at en la API").not.toBeNull();

    await page.goto("/panel");
    await expect(page.getByRole("heading", { name: "Agotados ahora" })).toBeVisible();
    const soldOutRow = page.locator("li").filter({ hasText: name }).first();
    await expect(soldOutRow).toContainText(/desde (las|la) \d{1,2}:\d{2}/i);

    // 4. En la carta pública aparece como «Agotado».
    const response = await page.goto(`/c/${rico.slug}/es`);
    expect(response?.status()).toBe(200);
    await expect(dishCard(page, name)).toContainText("Agotado");

    // 5. «Ya hay» lo devuelve: sale de Inicio, la API lo ve disponible y la carta ya no dice «Agotado».
    await page.goto("/panel");
    await page.getByRole("button", { name: actionName("Ya hay", name) }).click();
    await expect(page.locator("li").filter({ hasText: name })).toHaveCount(0);
    await expect.poll(async () => (await getDish(users.a.token, rico.id, dishId)).is_available).toBe(true);
    expect((await getDish(users.a.token, rico.id, dishId)).sold_out_at).toBeNull();

    await page.goto("/panel");
    await expect(page.getByRole("heading", { name: "Agotados ahora" })).toBeVisible();
    await expect(page.locator("li").filter({ hasText: name })).toHaveCount(0);

    await page.goto(`/c/${rico.slug}/es`);
    await expect(dishCard(page, name)).toBeVisible();
    await expect(dishCard(page, name)).not.toContainText("Agotado");
  });
});

test.describe("Reinicio diario de agotados", () => {
  test("el interruptor «Volver a poner todo disponible cada mañana a las 6:00» se guarda y persiste", async ({
    page,
  }, testInfo) => {
    const { businesses, users } = loadState();
    const biz = testInfo.project.name === "movil" ? businesses.ocultarMovil : businesses.ocultarEscritorio;
    await signIn(page, "b", biz.id);
    await setDailyReset(users.b.token, biz.id, false);

    try {
      await page.goto("/panel");
      const toggle = page.getByRole("switch", { name: "Volver a poner todo disponible cada mañana a las 6:00" });
      await expect(toggle).not.toBeChecked();

      await toggle.click();
      await expect(toggle).toBeChecked();
      await expect(page.getByText("Hecho: cada mañana a las 6:00 se vuelve a poner todo disponible.")).toBeVisible();

      // Persistido: recarga y API.
      await page.reload();
      await expect(page.getByRole("switch", { name: "Volver a poner todo disponible cada mañana a las 6:00" })).toBeChecked();
      expect((await getBusiness(users.b.token, biz.id)).daily_reset_enabled).toBe(true);
    } finally {
      await setDailyReset(users.b.token, biz.id, false);
    }
  });
});
