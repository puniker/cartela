import { mkdirSync, writeFileSync } from "node:fs";

import {
  createBusiness,
  createCategory,
  createDish,
  patchBusiness,
  signup,
  type BusinessSummary,
} from "./helpers/api";
import { API_URL } from "./helpers/env";
import {
  AUTH_DIR,
  CURRENT_BUSINESS_COOKIE,
  SESSION_COOKIE,
  STATE_FILE,
  type BusinessState,
  type E2EState,
} from "./helpers/state";

/*
 * Datos de prueba de la suite. Se crean UNA vez por ejecución (el registro de la API admite
 * ~5 registros por minuto y IP, así que como mucho se registran 3 usuarios):
 *   A → negocio «rico» (carta con 2 idiomas, 2 categorías, 4 platos, uno sin traducir).
 *   B → varios negocios (vacío, ocultar en escritorio, ocultar en móvil, oculto, 3 plantillas).
 *       Un usuario puede tener varios locales; cada proyecto (escritorio/móvil) usa el suyo
 *       para que los tests que mutan no se pisen.
 *   C → sin negocio (para /onboarding).
 * Escribe `e2e/.auth/state.json` (tokens: ignorado por git) y un `storageState` por sesión.
 */

const PASSWORD = "contrasena-e2e-2026-segura";
const LANGS = ["es", "en"] as const;

function storageFor(token: string, businessId?: string) {
  const base = { domain: "localhost", path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" as const };
  const cookies = [{ ...base, name: SESSION_COOKIE, value: token }];
  if (businessId) cookies.push({ ...base, name: CURRENT_BUSINESS_COOKIE, value: businessId });
  return { cookies, origins: [] };
}

export default async function globalSetup(): Promise<void> {
  mkdirSync(AUTH_DIR, { recursive: true });

  const run = Date.now().toString(36);
  const stamp = Date.now();
  const signupUser = (n: number) => signup(`qa-e2e-${stamp}-${n}@example.com`, PASSWORD);

  // Registros en serie (el límite de la API es por minuto).
  const userA = await signupUser(1);
  const userB = await signupUser(2);
  const userC = await signupUser(3);

  const slugOf = (key: string) => `qa-${key}-${run}`;

  async function publish(token: string, business: BusinessSummary, template?: string) {
    await patchBusiness(token, business.id, {
      enabled_languages: [...LANGS],
      is_published: true,
      ...(template ? { template_id: template } : {}),
    });
  }

  // ---- Usuario A: negocio rico -------------------------------------------------------------
  const rico = await createBusiness(userA.token, {
    name: "Casa Lucía QA",
    slug: slugOf("rico"),
    location: "Calle Mayor 1, Madrid",
  });
  await publish(userA.token, rico, "mantel");
  const catEntrantes = await createCategory(userA.token, rico.id, {
    es: { name: "Entrantes" },
    en: { name: "Starters" },
  });
  const catPostres = await createCategory(userA.token, rico.id, {
    es: { name: "Postres" },
    en: { name: "Desserts" },
  });
  const dishes: Record<string, string> = {
    croquetas: await createDish(userA.token, rico.id, {
      category_id: catEntrantes,
      translations: {
        es: { name: "Croquetas de jamón", description: "Caseras, con jamón ibérico" },
        en: { name: "Ham croquettes", description: "Homemade with Iberian ham" },
      },
      price: 9.5,
      allergen_codes: ["gluten", "milk", "eggs"],
      is_available: true,
    }),
    ensalada: await createDish(userA.token, rico.id, {
      category_id: catEntrantes,
      translations: { es: { name: "Ensalada mixta" }, en: { name: "Mixed salad" } },
      price: 8,
      allergen_codes: [],
      is_available: true,
    }),
    // Sin traducción en inglés a propósito («Sin traducir» en el panel y en la carta).
    pulpo: await createDish(userA.token, rico.id, {
      category_id: catEntrantes,
      translations: { es: { name: "Pulpo a la gallega" } },
      price: 18.5,
      allergen_codes: ["molluscs"],
      is_available: true,
    }),
    tarta: await createDish(userA.token, rico.id, {
      category_id: catPostres,
      translations: { es: { name: "Tarta de queso" }, en: { name: "Cheesecake" } },
      price: 6,
      allergen_codes: ["milk", "eggs", "gluten"],
      is_available: true,
    }),
  };

  // ---- Usuario B: varios negocios -------------------------------------------------------------
  const vacio = await createBusiness(userB.token, { name: "Bar QA vacío", slug: slugOf("vacio") });
  await publish(userB.token, vacio);

  const escritorio = await createBusiness(userB.token, { name: "Bar QA escritorio", slug: slugOf("escritorio") });
  await publish(userB.token, escritorio);

  const movil = await createBusiness(userB.token, { name: "Bar QA móvil", slug: slugOf("movil") });
  await publish(userB.token, movil);

  const oculto = await createBusiness(userB.token, { name: "Bar QA oculto", slug: slugOf("oculto") });
  await patchBusiness(userB.token, oculto.id, { enabled_languages: [...LANGS], is_published: false });

  const plantillas: Record<"mantel" | "noche" | "manana", BusinessSummary> = {
    mantel: await createBusiness(userB.token, { name: "Mantel QA", slug: slugOf("mantel") }),
    noche: await createBusiness(userB.token, { name: "Noche QA", slug: slugOf("noche") }),
    manana: await createBusiness(userB.token, { name: "Mañana QA", slug: slugOf("manana") }),
  };
  for (const template of ["mantel", "noche", "manana"] as const) {
    const business = plantillas[template];
    await publish(userB.token, business, template);
    const category = await createCategory(userB.token, business.id, { es: { name: "Bebidas" }, en: { name: "Drinks" } });
    await createDish(userB.token, business.id, {
      category_id: category,
      translations: { es: { name: "Plato de prueba" }, en: { name: "Test dish" } },
      price: 3,
      allergen_codes: [],
      is_available: true,
    });
  }

  const toState = (b: BusinessSummary, owner: "a" | "b", extra: Partial<BusinessState> = {}): BusinessState => ({
    id: b.id,
    slug: b.slug,
    name: b.name,
    owner,
    categories: {},
    dishes: {},
    ...extra,
  });

  const state: E2EState = {
    createdAt: new Date().toISOString(),
    apiUrl: API_URL,
    users: {
      a: { email: userA.email, token: userA.token, userId: userA.userId },
      b: { email: userB.email, token: userB.token, userId: userB.userId },
      c: { email: userC.email, token: userC.token, userId: userC.userId },
    },
    businesses: {
      rico: toState(rico, "a", { categories: { entrantes: catEntrantes, postres: catPostres }, dishes }),
      vacio: toState(vacio, "b"),
      ocultarEscritorio: toState(escritorio, "b"),
      ocultarMovil: toState(movil, "b"),
      oculto: toState(oculto, "b"),
      plantillaMantel: toState(plantillas.mantel, "b"),
      plantillaNoche: toState(plantillas.noche, "b"),
      plantillaManana: toState(plantillas.manana, "b"),
    },
    storage: {
      a: `${AUTH_DIR}/storage-a.json`,
      "b-escritorio": `${AUTH_DIR}/storage-b-escritorio.json`,
      "b-movil": `${AUTH_DIR}/storage-b-movil.json`,
      c: `${AUTH_DIR}/storage-c.json`,
    },
  };

  const file = (p: string, data: unknown) => writeFileSync(p, JSON.stringify(data, null, 2), { mode: 0o600 });
  file(state.storage.a, storageFor(userA.token, rico.id));
  file(state.storage["b-escritorio"], storageFor(userB.token, escritorio.id));
  file(state.storage["b-movil"], storageFor(userB.token, movil.id));
  file(state.storage.c, storageFor(userC.token));
  file(STATE_FILE, state);
}
