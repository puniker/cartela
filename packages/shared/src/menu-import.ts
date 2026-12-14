/**
 * Importar la carta desde fotos con IA. Constantes sin dependencias (válidas en el JS de
 * cliente). Los esquemas zod están en `./schemas/menu-import`.
 */

/** Fotos por propuesta. */
export const IMPORT_MAX_IMAGES = 6;

/** Tamaño máximo de cada foto enviada a la propuesta (5 MB). */
export const IMPORT_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Máximos de lo que se propone o se importa de una vez. */
export const IMPORT_MAX_CATEGORIES = 40;
export const IMPORT_MAX_DISHES = 400;

/** Tiempo máximo de espera al proveedor de IA. */
export const IMPORT_AI_TIMEOUT_MS = 60_000;

/** Lado mayor al que el navegador reduce cada foto antes de enviarla. */
export const IMPORT_IMAGE_MAX_SIDE = 1600;

/** Total de bytes de las fotos reducidas a partir del cual el cliente baja la calidad JPEG (~4 MB). */
export const IMPORT_CLIENT_TOTAL_BYTES = 4 * 1000 * 1000;
