import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { ALLERGEN_CODES } from "@cartela/shared/allergens";
import { MENU_FONTS } from "@cartela/shared/business";
import { APP_LANGUAGES, type AppLanguage } from "@cartela/shared/languages";
import { createElement, lazy, type ComponentType, type ReactNode } from "react";
import { prerender } from "react-dom/static";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildSampleMenu } from "@/lib/design/sample-menu";
import { contrastRatio, deriveMenuColors } from "@/lib/menu-colors";
import { getMenuTexts } from "@/lib/public-menu/menu-i18n";
import { MENU_TEMPLATE_MANIFESTS } from "@/lib/public-menu/template";
import type { AllergenCatalogEntry, PublicMenu, PublicMenuBusiness } from "@/lib/public-menu/types";
import { buildMenuView, type MenuView } from "@/lib/public-menu/view-model";

import { PublicMenu as PublicMenuComponent } from "../public-menu";
import baseManifest from "./_base/manifest";
import { MENU_TEMPLATE_CONTRACT, MENU_TEMPLATE_ID_PATTERN, type MenuTemplateManifest } from "./define-template";
import type { MenuTemplateProps, MenuThumbnailProps } from "./types";

/*
 * Test de conformidad de TODAS las plantillas registradas (manifiestos de catalog.ts) y de la de
 * partida `_base` (no registrada; se pinta aquí para que no se quede desfasada). Una plantilla
 * nueva lo pasa sin tocar este fichero. Qué comprueba: README.md, «Qué valida el test».
 *
 * Se pinta con `prerender` (react-dom/static), que espera a `React.lazy`, `next/dynamic` y
 * Suspense: el registro y las islas son diferidos.
 */

// `next/dynamic` fuera de Next (sin el transform de SWC) es la versión de pages, que en el
// servidor pinta el estado de carga en vez de la isla. Aquí basta su semántica: React.lazy.
vi.mock("next/dynamic", () => ({
  default: (loader: () => Promise<ComponentType | { default: ComponentType }>) =>
    lazy(async () => {
      const loaded = await loader();
      return { default: "default" in loaded ? loaded.default : loaded };
    }),
}));

const TEMPLATES_DIR = dirname(fileURLToPath(import.meta.url));
const SRC_DIR = resolve(TEMPLATES_DIR, "../../..");
const README = "components/public-menu/templates/README.md";

const MANIFESTS: readonly MenuTemplateManifest[] = MENU_TEMPLATE_MANIFESTS;
/** Registradas + `_base`. */
const ALL: readonly MenuTemplateManifest[] = [...MANIFESTS, baseManifest];
const CASES = ALL.map((m) => [m.id === baseManifest.id ? `${m.id} (_base)` : m.id, m] as const);

// ---------- datos ----------

const ALLERGEN_CATALOG: AllergenCatalogEntry[] = ALLERGEN_CODES.map((code, i) => ({
  code,
  position: i + 1,
  texts: Object.fromEntries(APP_LANGUAGES.map((lang) => [lang, `${code}-${lang}`])),
}));

function business(templateId: string, overrides: Partial<PublicMenuBusiness> = {}): PublicMenuBusiness {
  return {
    id: "b1",
    name: "Bar de prueba",
    slug: "bar-prueba",
    logoPath: null,
    location: "Bilbao",
    templateId,
    primaryColor: "#1F4E79",
    accentColor: null,
    backgroundColor: null,
    fontFamily: null,
    defaultLanguage: "es",
    enabledLanguages: ["es", "en"],
    ...overrides,
  };
}

/** Carta propia: un plato con precio y traducción, uno «Según mercado» y uno solo en castellano. */
function ownMenu(templateId: string): PublicMenu {
  return {
    business: business(templateId),
    categories: [
      {
        id: "c1",
        position: 0,
        translations: { es: { name: "Raciones" }, en: { name: "Starters" } },
        dishes: [
          {
            id: "d1",
            position: 0,
            price: 8.5,
            imagePath: null,
            translations: { es: { name: "Croquetas", description: "De jamón" }, en: { name: "Croquettes", description: "Ham" } },
            allergens: ["gluten", "milk"],
          },
          {
            id: "d2",
            position: 1,
            price: null,
            imagePath: null,
            translations: { es: { name: "Pescado del día" }, en: { name: "Catch of the day" } },
            allergens: ["fish"],
          },
          {
            id: "d3",
            position: 2,
            price: 4,
            imagePath: null,
            translations: { es: { name: "Txistorra a la sidra" } },
            allergens: [],
          },
        ],
      },
    ],
  };
}

/** Pone foto a todos los platos (la URL no se descarga: solo se pinta). */
function withPhotos(view: MenuView): MenuView {
  return {
    ...view,
    categories: view.categories.map((c) => ({
      ...c,
      dishes: c.dishes.map((d) => ({ ...d, imageUrl: `https://api.example.test/files/dish-images/b1/${d.id}/a.webp` })),
    })),
  };
}

function props(manifest: MenuTemplateManifest, menu: PublicMenu, lang: AppLanguage, view?: MenuView): MenuTemplateProps {
  return {
    business: menu.business,
    lang,
    view: view ?? buildMenuView(menu, lang, ALLERGEN_CATALOG),
    texts: getMenuTexts(lang),
    colors: deriveMenuColors(menu.business.primaryColor, { ground: manifest.ground }),
    font: manifest.headingFont,
    logoUrl: null,
  };
}

// ---------- render ----------

let consoleError: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  consoleError.mockRestore();
});

async function render(node: ReactNode): Promise<string> {
  const { prelude } = await prerender(node, {
    onError(error) {
      throw error;
    },
  });
  const html = await new Response(prelude).text();
  expect(consoleError.mock.calls, "console.error al pintar").toEqual([]);
  return html;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
}

/** Etiqueta de apertura del primer elemento que cumple `match` (p. ej. `id="carta"`). */
function openingTag(html: string, match: string): string {
  const at = html.indexOf(match);
  expect(at, `no se encuentra ${match}`).toBeGreaterThanOrEqual(0);
  const start = html.lastIndexOf("<", at);
  return html.slice(start, html.indexOf(">", at) + 1);
}

function countOccurrences(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

function expectAllDishes(html: string, view: MenuView) {
  for (const category of view.categories) {
    expect(html).toContain(escapeHtml(category.name.text));
    for (const dish of category.dishes) expect(html, `plato ${dish.id}`).toContain(escapeHtml(dish.name.text));
  }
  expectDishDetails(html, view);
}

/*
 * Lo que lleva cada plato (README.md, «Reglas»): alérgenos con icono y texto siempre; precio en los
 * platos con precio («Según mercado» no tiene); `data-dish` en cada plato, que es la marca que usa
 * MenuEnhancements. Se cuentan apariciones: un plato que lo pinta dos veces no tapa a otro que no lo pinta.
 */
function expectDishDetails(html: string, view: MenuView) {
  const dishes = view.categories.flatMap((c) => c.dishes);

  for (const label of new Set(dishes.flatMap((d) => d.allergens.map((a) => a.label)))) {
    const withAllergen = dishes.filter((d) => d.allergens.some((a) => a.label === label)).length;
    const appearances = countOccurrences(html, escapeHtml(label));
    expect(
      appearances,
      `alérgeno «${label}»: aparece ${appearances} veces y lo llevan ${withAllergen} platos (${README}).`,
    ).toBeGreaterThanOrEqual(withAllergen);
  }

  const priced = dishes.filter((d) => !d.isMarketPrice);
  for (const price of new Set(priced.map((d) => d.price))) {
    const withPrice = priced.filter((d) => d.price === price).length;
    const appearances = countOccurrences(html, escapeHtml(price));
    expect(
      appearances,
      `precio «${price}»: aparece ${appearances} veces y lo llevan ${withPrice} platos (${README}).`,
    ).toBeGreaterThanOrEqual(withPrice);
  }

  const dishMarks = [...html.matchAll(/\bdata-dish=""/g)].length;
  expect(dishMarks, `data-dish: ${dishMarks} marcas para ${dishes.length} platos (${README}).`).toBe(dishes.length);
}

function expectRoot(html: string, manifest: MenuTemplateManifest, lang: AppLanguage) {
  const root = openingTag(html, 'id="carta"');
  expect(root).toContain(`data-template="${manifest.id}"`);
  expect(root).toContain(`data-theme-scope="${manifest.ground.tone}"`);
  expect(root).toContain(`lang="${lang}"`);
}

// ---------- manifiestos ----------

describe("manifiestos", () => {
  it("al menos una plantilla registrada, ids únicos y exactamente una por defecto", () => {
    expect(MANIFESTS.length).toBeGreaterThan(0);
    const ids = ALL.map((m) => m.id);
    expect(new Set(ids).size, "ids repetidos (incluida _base)").toBe(ids.length);
    expect(MANIFESTS.filter((m) => m.isDefault).map((m) => m.id)).toHaveLength(1);
    expect((baseManifest as MenuTemplateManifest).isDefault, "_base no puede ser la de por defecto").toBeUndefined();
  });

  it("_base no está registrada", () => {
    expect(MANIFESTS.map((m) => m.id)).not.toContain(baseManifest.id);
  });

  it.each(CASES)("%s: forma válida", (_label, m) => {
    expect(m.id).toMatch(MENU_TEMPLATE_ID_PATTERN);
    expect(m.name.trim()).not.toBe("");
    expect(m.description.trim()).not.toBe("");
    expect(m.description).not.toContain("\n");
    expect(m.ground.background).toMatch(/^#[0-9A-F]{6}$/);
    expect(["light", "dark"]).toContain(m.ground.tone);
    expect(MENU_FONTS).toContain(m.headingFont);
    expect(m.contract).toBe(MENU_TEMPLATE_CONTRACT);
  });

  it.each(CASES)("%s: la paleta es coherente con su tono y cumple los contrastes", (_label, m) => {
    for (const primary of ["#1F4E79", "#FFD60A", "#E63946"]) {
      const c = deriveMenuColors(primary, { ground: m.ground });
      const s = c.surfaces;
      expect(c.tone, "el tono declarado no corresponde a la luminancia del fondo").toBe(m.ground.tone);
      expect(s.background).toBe(m.ground.background);
      expect(contrastRatio(s.foreground, s.background)).toBeGreaterThanOrEqual(7);
      for (const bg of [s.background, s.card, s.muted]) {
        expect(contrastRatio(s.mutedForeground, bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(c.primaryText, bg)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(c.primary, c.onPrimary)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(CASES)("%s: los loaders devuelven componentes", async (_label, m) => {
    expect(typeof (await m.loadMenu())).toBe("function");
    expect(typeof (await m.loadThumbnail())).toBe("function");
  });
});

// ---------- carta ----------

describe.each(CASES)("carta %s", (_label, manifest) => {
  async function renderMenu(menu: PublicMenu, lang: AppLanguage, view?: MenuView) {
    const Menu = await manifest.loadMenu();
    const p = props(manifest, menu, lang, view);
    return { html: await render(createElement(Menu, p)), view: p.view, texts: p.texts };
  }

  it("carta de ejemplo: todos los platos, aviso de alergias y raíz", async () => {
    const { html, view, texts } = await renderMenu(buildSampleMenu(business(manifest.id)), "es");
    expect(view.categories.length).toBeGreaterThan(0);
    expectAllDishes(html, view);
    expect(html).toContain(escapeHtml(texts.allergyNotice));
    expectRoot(html, manifest, "es");
  });

  it("carta vacía: sale el texto de carta vacía", async () => {
    const menu = { business: business(manifest.id), categories: [] };
    const { html, texts } = await renderMenu(menu, "es");
    expect(html).toContain(escapeHtml(texts.emptyMenu));
    expectRoot(html, manifest, "es");
  });

  it("sin fotos y con fotos (y logo)", async () => {
    const menu = ownMenu(manifest.id);
    const plain = await renderMenu(menu, "es");
    expectAllDishes(plain.html, plain.view);
    expect(plain.html).not.toContain("data-dish-photo");

    const Menu = await manifest.loadMenu();
    const p = props(manifest, menu, "es", withPhotos(buildMenuView(menu, "es", ALLERGEN_CATALOG)));
    const html = await render(createElement(Menu, { ...p, logoUrl: "https://api.example.test/files/logos/b1/logo.png" }));
    expectAllDishes(html, p.view);
    expect(html).toContain("data-dish-photo");
  });

  it("plato «Según mercado»", async () => {
    const { html, texts } = await renderMenu(ownMenu(manifest.id), "es");
    expect(html).toContain(escapeHtml(texts.marketPrice));
  });

  it("otro idioma (en) con fallback: textos en inglés, el sin traducir con lang=\"es\" y aviso", async () => {
    const { html, view, texts } = await renderMenu(ownMenu(manifest.id), "en");
    expectRoot(html, manifest, "en");
    expectAllDishes(html, view);
    expect(html).toContain("Croquettes");
    expect(html).toContain("Catch of the day");
    expect(view.hasFallback).toBe(true);
    expect(openingTag(html, ">Txistorra a la sidra")).toContain('lang="es"');
    expect(html).toContain(escapeHtml(texts.untranslatedNote));
    expect(html).toContain(escapeHtml(texts.allergyNotice));
  });

  it("sin fallback no hay aviso de textos sin traducir", async () => {
    const menu = ownMenu(manifest.id);
    menu.categories[0]!.dishes.pop();
    const { html, texts } = await renderMenu(menu, "en");
    expect(html).not.toContain(escapeHtml(texts.untranslatedNote));
  });
});

// ---------- rediseño v4: pie, agotados, vistas y anclas ----------

/** Ids de la página y anclas `#…` del HTML (sin `#` vacío). */
function idsAndAnchors(html: string) {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
  const anchors = [...html.matchAll(/\shref="#([^"]+)"/g)].map((m) => m[1]!);
  return { ids, anchors };
}

describe.each(CASES)("carta %s: pie, vistas y anclas", (_label, manifest) => {
  async function renderOwn(lang: AppLanguage, photos = false) {
    const Menu = await manifest.loadMenu();
    const menu = ownMenu(manifest.id);
    menu.business.enabledLanguages = ["es", "en", "fr"];
    const base = buildMenuView(menu, lang, ALLERGEN_CATALOG);
    const p = props(manifest, menu, lang, photos ? withPhotos(base) : base);
    return { html: await render(createElement(Menu, p)), texts: p.texts };
  }

  it.each(["es", "eu", "en"] as const)("pie «hecha con Cartela» (%s): texto del idioma, enlace a la landing y al final", async (lang) => {
    const { html, texts } = await renderOwn(lang);
    const [before = "", after = ""] = texts.madeWith.split("{brand}");
    const brandLink = />Cartela<\/a>/;
    expect(html).toMatch(brandLink);
    if (before) expect(html).toContain(escapeHtml(before));
    if (after) expect(html).toContain(escapeHtml(after));
    // Lo último de la página: después del último plato.
    expect(html.lastIndexOf('href="/"')).toBeGreaterThan(html.lastIndexOf('data-dish=""'));
  });

  it("toda ancla `#…` apunta a un elemento de la página y toda vista es un diálogo con título", async () => {
    for (const photos of [false, true]) {
      const { html } = await renderOwn("en", photos);
      const { ids, anchors } = idsAndAnchors(html);
      for (const anchor of anchors) expect(ids, `ancla #${anchor} sin destino`).toContain(anchor);
      for (const view of html.matchAll(/<[^>]*\sdata-pm-view="[^"]*"[^>]*>/g)) {
        const tag = view[0];
        expect(tag).toContain('role="dialog"');
        expect(tag).toContain('aria-modal="true"');
        const labelledBy = /aria-labelledby="([^"]+)"/.exec(tag)?.[1];
        expect(labelledBy, `vista sin aria-labelledby: ${tag.slice(0, 80)}`).toBeDefined();
        expect(ids).toContain(labelledBy);
      }
    }
  });
});

describe.each(MANIFESTS.map((m) => [m.id, m] as const))("carta %s: plato agotado y sin traducir", (_id, manifest) => {
  it("el agotado lleva la etiqueta y el plato sin traducir, su aviso", async () => {
    const Menu = await manifest.loadMenu();
    const menu = ownMenu(manifest.id);
    menu.categories[0]!.dishes[0]!.soldOut = true;
    const p = props(manifest, menu, "en", withPhotos(buildMenuView(menu, "en", ALLERGEN_CATALOG)));
    const html = await render(createElement(Menu, p));
    expect(p.view.categories[0]!.dishes[0]!.soldOut).toBe(true);
    expect(html).toContain(escapeHtml(p.texts.soldOut));
    expect(html).toContain(escapeHtml(p.texts.untranslatedItem));
  });
});

// ---------- registro (PublicMenu, carga diferida) ----------

describe.each(MANIFESTS.map((m) => [m.id, m] as const))("PublicMenu con la plantilla %s", (_id, manifest) => {
  it("pinta esa plantilla", async () => {
    const menu = ownMenu(manifest.id);
    const html = await render(<PublicMenuComponent menu={menu} lang="es" allergenCatalog={ALLERGEN_CATALOG} />);
    expectRoot(html, manifest, "es");
  });
});

describe("PublicMenu con una plantilla sin implementar", () => {
  it("cae a la plantilla por defecto", async () => {
    const fallback = MANIFESTS.find((m) => m.isDefault)!;
    const menu = ownMenu("fila-sin-diseno");
    const html = await render(<PublicMenuComponent menu={menu} lang="es" allergenCatalog={ALLERGEN_CATALOG} />);
    expectRoot(html, fallback, "es");
  });
});

// ---------- miniatura ----------

describe.each(CASES)("miniatura %s", (_label, manifest) => {
  it("pinta sin errores, decorativa y con data-template", async () => {
    const Thumbnail = await manifest.loadThumbnail();
    const p: MenuThumbnailProps = {
      colors: deriveMenuColors("#1F4E79", { ground: manifest.ground }),
      font: manifest.headingFont,
      name: "Bar de prueba",
      logoUrl: null,
    };
    const html = await render(createElement(Thumbnail, p));
    const root = html.slice(0, html.indexOf(">") + 1);
    expect(root).toContain('aria-hidden="true"');
    expect(root).toContain(`data-template="${manifest.id}"`);
    expect(html).toContain("Bar de prueba");
  });
});

// ---------- islas y CSS (comprobación estática) ----------

/*
 * Red para que una plantilla no engorde la carta de las demás (README.md, «Islas y CSS»): en `/c`,
 * Turbopack mete en la página todo módulo "use client" alcanzable desde el servidor y todo CSS
 * importado por un componente de servidor, aunque sea de otra plantilla.
 */

const USE_CLIENT = /^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use client["']/;
/** Imports y re-exports estáticos (no `import()`), con o sin cláusula. */
const STATIC_IMPORT = /^\s*(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/gm;
const DYNAMIC_IMPORT = /\bimport\(\s*([^)]*?)\s*\)/g;

/** Carpetas de plantilla: la de cada manifiesto registrado (por `catalog.ts`) y `_base`. */
function templateFolders(): string[] {
  const catalog = readFileSync(join(TEMPLATES_DIR, "catalog.ts"), "utf8");
  const folders = [...catalog.matchAll(/from\s+["']\.\/([^/"']+)\/manifest["']/g)].map((m) => m[1]!);
  expect(folders.length).toBeGreaterThan(0);
  return [...folders, "_base"];
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Import local: relativo al fichero o con alias `@/` (→ `src/`). Los paquetes externos dan `null`. */
function resolveLocal(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = resolve(SRC_DIR, specifier.slice(2));
  else if (specifier.startsWith(".")) base = resolve(dirname(from), specifier);
  else return null;
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    try {
      readFileSync(candidate);
      return candidate;
    } catch {
      // siguiente
    }
  }
  return null;
}

function isClientModule(path: string): boolean {
  return USE_CLIENT.test(readFileSync(path, "utf8"));
}

describe.each(templateFolders().map((f) => [f]))("islas y CSS de templates/%s", (folder) => {
  const files = sourceFiles(join(TEMPLATES_DIR, folder));
  const cases = files.map((f) => [relative(SRC_DIR, f), f] as const);

  it.each(cases)("%s", (_rel, file) => {
    const source = readFileSync(file, "utf8");
    const client = USE_CLIENT.test(source);
    const isIslands = /\/islands\.tsx?$/.test(file);
    // Los `import type` / `export type` se borran al compilar: no cuentan.
    const imports = [...source.matchAll(STATIC_IMPORT)]
      .filter((m) => !/^\s*(?:import|export)\s+type\b/.test(m[0]))
      .map((m) => m[1]!);

    for (const specifier of imports) {
      if (specifier.endsWith(".css")) {
        expect(
          client && !isIslands,
          `${relative(SRC_DIR, file)} importa ${specifier}: el CSS propio solo se importa desde una isla "use client" cargada con dynamic() en islands.tsx (${README}).`,
        ).toBe(true);
        continue;
      }
      const target = resolveLocal(file, specifier);
      if (!target) continue;
      if (isIslands) {
        expect.fail(
          `${relative(SRC_DIR, file)} importa estáticamente ${specifier}: islands.tsx solo carga islas con dynamic(() => import("./isla")) (${README}).`,
        );
      }
      if (!client && isClientModule(target)) {
        expect(
          /^\.\/islands(\.tsx?)?$/.test(specifier),
          `${relative(SRC_DIR, file)} importa la isla ${specifier} directamente: pásala por ./islands con dynamic() (${README}).`,
        ).toBe(true);
      }
    }

    // Un import() en un módulo de servidor también mete la isla en la carta (Turbopack lo sigue).
    if (!client && !isIslands) {
      for (const [, arg] of source.matchAll(DYNAMIC_IMPORT)) {
        const literal = /^["'](\.{1,2}\/[^"']+|@\/[^"']+)["']$/.exec(arg!.trim());
        if (!literal) continue;
        const target = resolveLocal(file, literal[1]!);
        if (target && isClientModule(target)) {
          expect.fail(
            `${relative(SRC_DIR, file)} importa la isla ${literal[1]} con import(): pásala por ./islands con dynamic() (${README}).`,
          );
        }
      }
    }

    if (isIslands) {
      expect(client, `${relative(SRC_DIR, file)} tiene que empezar por "use client" (${README}).`).toBe(true);
      for (const [, arg] of source.matchAll(DYNAMIC_IMPORT)) {
        expect(arg, `${relative(SRC_DIR, file)}: import() con ruta literal (${README}).`).toMatch(/^["']\.\/[^"']+["']$/);
      }
      // Sin comentarios: el de cabecera de islands.tsx cita la prohibición.
      const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
      expect(
        /\bssr\s*:\s*false\b/.test(code),
        `${relative(SRC_DIR, file)}: sin ssr: false en las islas, que el servidor las pinta (${README}).`,
      ).toBe(false);
    }
  });
});

// ---------- miniatura estática (comprobación estática) ----------

/*
 * README.md, «Añadir una plantilla» (4): la miniatura es estática, «sin islas ni CSS propio». El
 * selector la carga: si alcanza una isla, un módulo "use client" o un .css, engorda el selector.
 */

const LOAD_THUMBNAIL = /loadThumbnail\s*:\s*\(\)\s*=>\s*import\(\s*["'](\.\/[^"']+)["']\s*\)/g;

describe.each(templateFolders().map((f) => [f]))("miniatura estática de templates/%s", (folder) => {
  const dir = join(TEMPLATES_DIR, folder);
  const manifest = join(dir, "manifest.ts");

  it("no alcanza islas, módulos de cliente ni CSS, siguiendo sus imports dentro de la carpeta", () => {
    const roots = [...readFileSync(manifest, "utf8").matchAll(LOAD_THUMBNAIL)].map((m) => resolveLocal(manifest, m[1]!));
    expect(roots, `${folder}/manifest.ts: loadThumbnail tiene que ser import() literal (${README}).`).not.toContain(null);
    expect(roots.length, `${folder}/manifest.ts: sin loadThumbnail (${README}).`).toBeGreaterThan(0);

    const problems: string[] = [];
    const seen = new Set<string>();
    const queue = roots as string[];
    while (queue.length > 0) {
      const file = queue.shift()!;
      if (seen.has(file)) continue;
      seen.add(file);
      const rel = relative(SRC_DIR, file);
      if (isClientModule(file)) {
        problems.push(`${rel} es un módulo "use client"`);
        continue;
      }
      for (const m of readFileSync(file, "utf8").matchAll(STATIC_IMPORT)) {
        if (/^\s*(?:import|export)\s+type\b/.test(m[0])) continue;
        const specifier = m[1]!;
        if (specifier.endsWith(".css")) {
          problems.push(`${rel} importa ${specifier} (CSS)`);
          continue;
        }
        const target = resolveLocal(file, specifier);
        if (!target) continue;
        if (isClientModule(target)) {
          problems.push(`${rel} importa ${specifier}, que es "use client" (isla o cliente)`);
          continue;
        }
        if (target.startsWith(dir + sep)) queue.push(target);
      }
    }

    expect(
      problems,
      `la miniatura de templates/${folder} es estática: sin islas, "use client" ni CSS propio (${README}).`,
    ).toEqual([]);
  });
});
