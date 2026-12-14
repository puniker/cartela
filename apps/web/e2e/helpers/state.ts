import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * Estado de los datos de prueba creados por `global-setup.ts` (`e2e/.auth/state.json`, ignorado
 * por git) y los `storageState` de cada sesión. Los tests leen de aquí; no crean usuarios.
 */

export const AUTH_DIR = path.resolve(__dirname, "..", ".auth");
export const STATE_FILE = path.join(AUTH_DIR, "state.json");

/** Cookies de la app (`src/lib/cookies.ts`). */
export const SESSION_COOKIE = "cartela_sesion";
export const CURRENT_BUSINESS_COOKIE = "negocio_actual";

export type BusinessState = {
  id: string;
  slug: string;
  name: string;
  /** Usuario dueño: `a` o `b`. */
  owner: "a" | "b";
  /** Categorías sembradas (solo en el negocio «rico»). */
  categories: Record<string, string>;
  /** Platos sembrados (solo en el negocio «rico»). */
  dishes: Record<string, string>;
};

export type E2EState = {
  createdAt: string;
  apiUrl: string;
  users: Record<"a" | "b" | "c", { email: string; token: string; userId: string }>;
  businesses: {
    /** Usuario A: carta rica (es + en, 2 categorías, 4 platos, uno sin traducir). Publicada. */
    rico: BusinessState;
    /** Usuario B: sin platos, publicada (estado «carta vacía»). */
    vacio: BusinessState;
    /** Usuario B: publicada, destino del flujo ocultar/publicar en escritorio. */
    ocultarEscritorio: BusinessState;
    /** Usuario B: publicada, destino del flujo ocultar/publicar en móvil. */
    ocultarMovil: BusinessState;
    /** Usuario B: creada oculta («carta no disponible»). */
    oculto: BusinessState;
    /** Usuario B: publicadas con cada plantilla (una categoría y un plato). */
    plantillaMantel: BusinessState;
    plantillaNoche: BusinessState;
    plantillaManana: BusinessState;
  };
  /** Sesiones precreadas (`storageState`): A, B (una por proyecto, con su local actual) y C sin local. */
  storage: Record<"a" | "b-escritorio" | "b-movil" | "c", string>;
};

export function loadState(): E2EState {
  if (!existsSync(STATE_FILE)) {
    throw new Error("No hay datos de prueba (e2e/.auth/state.json). Ejecuta Playwright con su globalSetup.");
  }
  return JSON.parse(readFileSync(STATE_FILE, "utf8")) as E2EState;
}

/** Ruta absoluta del `storageState` de una sesión. */
export function storagePath(name: keyof E2EState["storage"]): string {
  return loadState().storage[name];
}
