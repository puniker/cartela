/**
 * Imágenes (plan §7). Las claves de almacenamiento las genera SIEMPRE la API:
 *   - logo:        `logos/{business_id}/logo-<timestamp>-<rand>.<ext>`             (2 MB)
 *   - foto plato:  `dish-images/{business_id}/{dish_id}/foto-<timestamp>-<rand>.<ext>` (5 MB)
 * Solo PNG, JPEG y WebP (nada de SVG).
 */
export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export function isAllowedImageType(value: unknown): value is AllowedImageType {
  return typeof value === "string" && (ALLOWED_IMAGE_TYPES as readonly string[]).includes(value);
}

/** Extensión con la que la API guarda cada tipo. */
export const IMAGE_EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const satisfies Record<AllowedImageType, string>;

/** Extensiones que se sirven en `/files/*` y su `Content-Type`. */
export const IMAGE_CONTENT_TYPES_BY_EXTENSION = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
} as const satisfies Record<string, AllowedImageType>;

export const UPLOAD_KINDS = ["logo", "dish_image"] as const;

export type UploadKind = (typeof UPLOAD_KINDS)[number];

export const MAX_IMAGE_BYTES = {
  logo: 2 * 1024 * 1024,
  dish_image: 5 * 1024 * 1024,
} as const satisfies Record<UploadKind, number>;

/** Carpeta raíz de cada tipo de subida. */
export const STORAGE_PREFIXES = {
  logo: "logos",
  dish_image: "dish-images",
} as const satisfies Record<UploadKind, string>;

/** `Content-Type` de una clave según su extensión (`null` si no es una imagen permitida). */
export function imageContentTypeForKey(key: string): AllowedImageType | null {
  const dot = key.lastIndexOf(".");
  if (dot === -1 || dot < key.lastIndexOf("/")) return null;
  const extension = key.slice(dot + 1).toLowerCase();
  return Object.hasOwn(IMAGE_CONTENT_TYPES_BY_EXTENSION, extension)
    ? IMAGE_CONTENT_TYPES_BY_EXTENSION[extension as keyof typeof IMAGE_CONTENT_TYPES_BY_EXTENSION]
    : null;
}

/**
 * Comprueba que una clave está DENTRO de la carpeta indicada (no es la carpeta misma) y
 * que no tiene segmentos vacíos, `.`/`..`, barras invertidas ni caracteres de control.
 * Ejemplo: `isKeyInFolder(key, "dish-images", businessId, dishId)`.
 */
export function isKeyInFolder(key: string, ...folders: string[]): boolean {
  if (folders.length === 0 || folders.some((folder) => folder === "" || folder.includes("/"))) return false;
  if (/[\\\u0000-\u001f\u007f]/.test(key)) return false;
  const segments = key.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) return false;
  if (segments.length <= folders.length) return false;
  return folders.every((folder, index) => segments[index] === folder);
}

/**
 * URL pública de un fichero: `${baseUrl}/files/<clave>` con cada segmento codificado.
 * `baseUrl` es la URL pública de la API (`NEXT_PUBLIC_API_PUBLIC_URL`), con o sin barra final.
 * Devuelve `null` si no hay clave.
 */
export function publicFileUrl(baseUrl: string, key: string | null | undefined): string | null {
  if (!key) return null;
  const base = baseUrl.replace(/\/+$/, "");
  const encoded = key.split("/").map(encodeURIComponent).join("/");
  return `${base}/files/${encoded}`;
}
