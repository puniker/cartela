/**
 * Esquemas zod (requests) y tipos de respuesta del contrato HTTP. ESTE subpath importa zod:
 * desde el JS de cliente úsalo solo con `import type`. Las constantes y helpers puros están en
 * los demás subpaths (`languages`, `allergens`, `slug`, `translations`, `business`, `common`,
 * `roles`, `images`, `errors`, `auth`, `api-routes`, `qr`, `visits`), que no importan zod.
 */
export * from "./auth";
export * from "./businesses";
export * from "./catalog";
export * from "./common";
export * from "./fields";
export * from "./menu";
export * from "./menu-import";
export * from "./public-menu";
export * from "./qr";
export * from "./uploads";
export * from "./visits";
export * from "./webhooks";

// Compatibilidad: constantes que antes se exportaban desde este subpath.
export * from "../business";
export { MAX_PRICE, MAX_REORDER_IDS, STORAGE_KEY_MAX_LENGTH, UUID_PATTERN, isUuid } from "../common";
