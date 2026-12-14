/**
 * Constantes del negocio (local) sin dependencias: válidas en el JS de cliente.
 * Los esquemas zod que las usan están en `./schemas`.
 */
export const BUSINESS_PLANS = ["free", "pro"] as const;
export type BusinessPlan = (typeof BUSINESS_PLANS)[number];

export const BUSINESS_NAME_MAX_LENGTH = 80;
export const LOCATION_MAX_LENGTH = 200;
/** Plantilla con la que la API crea los negocios (V5: `mantel`, `noche` y `manana` son las gratuitas). */
export const DEFAULT_TEMPLATE_ID = "mantel";
export const DEFAULT_PRIMARY_COLOR = "#1F4E79";
export const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;
export const TEMPLATE_ID_MAX_LENGTH = 64;

/** Tipografías de los títulos de la carta. `null` en el negocio = la de la plantilla. */
export const MENU_FONTS = ["serif", "sans", "rounded"] as const;
export type MenuFont = (typeof MENU_FONTS)[number];

/**
 * Reinicio diario de agotados (`daily_reset_enabled`): a partir de esta hora local de Madrid
 * la API vuelve a poner disponibles los platos agotados, una vez al día.
 */
export const DAILY_RESET_TIME_ZONE = "Europe/Madrid";
export const DAILY_RESET_HOUR = 6;
