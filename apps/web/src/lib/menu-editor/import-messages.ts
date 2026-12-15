import { messageForCode } from "@/lib/errors";

/*
 * Textos de «Importar desde foto» (diseño importar-carta-foto-ia). Módulo puro: válido en
 * cliente y servidor.
 */

export const IMPORT_PRIVACY_TITLE = "Tus fotos se envían a un servicio de IA";
export const IMPORT_PRIVACY_TEXT =
  "Las fotos se envían a un proveedor de inteligencia artificial para leer el texto de la carta. No las guardamos: se descartan en cuanto termina la lectura.";

export const IMPORT_PHOTOS_TOO_BIG = "Las fotos pesan demasiado. Quita alguna e inténtalo de nuevo.";
export const IMPORT_NO_PHOTOS = "Elige al menos una foto de tu carta.";
export const IMPORT_MAX_PHOTOS_NOTICE = "Solo caben 6 fotos. Hemos dejado las primeras.";
export const IMPORT_CANCELLED = "Lectura cancelada.";

export const ALLERGEN_REVIEW_TITLE = "Revisa los alérgenos antes de importar";
export const ALLERGEN_REVIEW_TEXT =
  "La IA puede equivocarse o dejarse alérgenos. Comprueba cada plato: es información de seguridad para tus clientes.";
export const TRUNCATED_NOTICE =
  "La carta tenía más de 40 categorías o 400 platos: hemos conservado solo los primeros. Puedes importar el resto con otra foto más adelante.";
export const MULTIPLE_PRICES_NOTE =
  "Si había varios precios, el primero es el precio y el resto está al final de la descripción.";
export const SUGGESTED_BADGE = "Sugerido por la IA";

/** Nombre accesible de un alérgeno sugerido: «Gluten, sugerido por la IA». */
export function suggestedLabel(allergen: string): string {
  return `${allergen}, sugerido por la IA`;
}

export const REPLACE_TITLE = "¿Sustituir tu carta actual?";
export const REPLACE_CONFIRM_LABEL = "Borrar mi carta e importar";
export const REPLACE_KEEP_NOTE = "No se tocan tu logo, tus ajustes, tu diseño ni tu QR.";

export const DISCARD_TITLE = "¿Descartar la importación?";
export const DISCARD_TEXT = "Perderás lo que has revisado y no se guardará nada.";

/** «1 categoría» / «3 categorías». */
export function categoriesLabel(count: number): string {
  return count === 1 ? "1 categoría" : `${count} categorías`;
}

/** «1 plato» / «14 platos». */
export function dishesLabel(count: number): string {
  return count === 1 ? "1 plato" : `${count} platos`;
}

export type MenuCounts = { categories: number; dishes: number };

/**
 * Aviso de la confirmación destructiva. SIEMPRE avisa del borrado, también con la carta vacía.
 * Sin recuentos (no disponibles en la página) se omite el paréntesis.
 */
export function replaceWarning(current: MenuCounts | null): string {
  const counts = current ? ` (${categoriesLabel(current.categories)} y ${dishesLabel(current.dishes)})` : "";
  return `Se borrará toda tu carta actual${counts} y se sustituirá por la importada. No se puede deshacer.`;
}

export function importingLine(counts: MenuCounts): string {
  return `Se importarán ${categoriesLabel(counts.categories)} y ${dishesLabel(counts.dishes)}.`;
}

export function reviewDescription(counts: MenuCounts): string {
  return `Hemos encontrado ${categoriesLabel(counts.categories)} y ${dishesLabel(counts.dishes)}. Corrige lo que haga falta; no se guarda nada hasta que lo confirmes.`;
}

export function importButtonLabel(dishes: number): string {
  return `Importar ${dishesLabel(dishes)}`;
}

export function rowErrorsSummary(count: number): string {
  return `Hay ${count} ${count === 1 ? "fila" : "filas"} con errores. Corrígelas o quítalas para poder importar.`;
}

export type ImportResultCounts = {
  categories_created: number;
  dishes_created: number;
  categories_deleted: number;
  dishes_deleted: number;
};

export function resultToast(result: ImportResultCounts): { title: string; description: string } {
  const title = `Carta importada: ${categoriesLabel(result.categories_created)} y ${dishesLabel(result.dishes_created)}.`;
  const review = "Revisa los alérgenos y las descripciones.";
  const replaced = result.categories_deleted > 0 || result.dishes_deleted > 0;
  return {
    title,
    description: replaced
      ? `Hemos sustituido tu carta anterior (${categoriesLabel(result.categories_deleted)} y ${dishesLabel(result.dishes_deleted)} borrados). ${review}`
      : review,
  };
}

/**
 * Mensaje de un código de error dentro del diálogo de importar: los de imagen y permiso tienen
 * texto propio; el resto, el de `lib/errors.ts`.
 */
export function importErrorMessage(code: string | null | undefined): string {
  switch (code) {
    case "invalid_image_type":
      return "Alguna foto no es válida. Usa imágenes PNG, JPG o WebP.";
    case "image_too_large":
      return "Alguna foto pesa demasiado. Quita alguna e inténtalo de nuevo.";
    case "not_owner":
      return "No tienes permiso para importar la carta.";
    default:
      return messageForCode(code);
  }
}
