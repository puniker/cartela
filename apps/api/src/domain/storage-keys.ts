import {
  IMAGE_EXTENSIONS,
  STORAGE_PREFIXES,
  imageContentTypeForKey,
  isKeyInFolder,
  isUuid,
  type AllowedImageType,
} from "@cartela/shared";

/**
 * Claves de almacenamiento (plan §7). Las genera SIEMPRE la API:
 *   - `logos/{business_id}/logo-<timestamp>-<rand>.<ext>`
 *   - `dish-images/{business_id}/{dish_id}/foto-<timestamp>-<rand>.<ext>`
 * Nombre único por subida para que la CDN y el optimizador no sirvan la anterior.
 */
const FILE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;
const RANDOM_PART_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;

function isLowerUuid(value: string | undefined): value is string {
  return value !== undefined && isUuid(value) && value === value.toLowerCase();
}

export type StorageTarget = { kind: "logo"; businessId: string } | { kind: "dish_image"; businessId: string; dishId: string };

export function buildStorageKey(
  target: StorageTarget,
  contentType: AllowedImageType,
  now: Date,
  random: string,
): string {
  if (!RANDOM_PART_PATTERN.test(random)) throw new Error("Parte aleatoria de la clave no válida");
  const extension = IMAGE_EXTENSIONS[contentType];
  const stamp = now.getTime();
  if (target.kind === "logo") {
    return `${STORAGE_PREFIXES.logo}/${target.businessId}/logo-${stamp}-${random}.${extension}`;
  }
  return `${STORAGE_PREFIXES.dish_image}/${target.businessId}/${target.dishId}/foto-${stamp}-${random}.${extension}`;
}

/**
 * Clave servible en `/files/*`: solo bajo `logos/{uuid}/` o `dish-images/{uuid}/{uuid}/`,
 * con un nombre de fichero sencillo, extensión de imagen permitida y sin `..`, barras
 * invertidas ni caracteres de control.
 */
export function isPublicFileKey(key: string): boolean {
  if (imageContentTypeForKey(key) === null) return false;
  const segments = key.split("/");
  const [root, first, second, third] = segments;

  if (root === STORAGE_PREFIXES.logo) {
    return (
      segments.length === 3 &&
      isLowerUuid(first) &&
      FILE_NAME_PATTERN.test(second ?? "") &&
      isKeyInFolder(key, STORAGE_PREFIXES.logo, first)
    );
  }

  if (root === STORAGE_PREFIXES.dish_image) {
    return (
      segments.length === 4 &&
      isLowerUuid(first) &&
      isLowerUuid(second) &&
      FILE_NAME_PATTERN.test(third ?? "") &&
      isKeyInFolder(key, STORAGE_PREFIXES.dish_image, first, second)
    );
  }

  return false;
}

/** La clave es un logo de ESTE negocio (`logos/{businessId}/<fichero>`). */
export function isLogoKeyOf(key: string, businessId: string): boolean {
  return isPublicFileKey(key) && isKeyInFolder(key, STORAGE_PREFIXES.logo, businessId);
}

/** La clave es una foto de ESTE plato de ESTE negocio (`dish-images/{businessId}/{dishId}/<fichero>`). */
export function isDishImageKeyOf(key: string, businessId: string, dishId: string): boolean {
  return isPublicFileKey(key) && isKeyInFolder(key, STORAGE_PREFIXES.dish_image, businessId, dishId);
}
