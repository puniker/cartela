/**
 * Nombres y duraciones de las cookies técnicas de la app (documentadas en la política de
 * cookies: `src/components/marketing/legal.ts`). Si cambia una duración, cámbiala también allí.
 */

/** Token de sesión opaco emitido por la API (httpOnly). Se reenvía a la API como `Bearer`. */
export const SESSION_COOKIE = "cartela_sesion";

/** `state` del inicio de sesión con Google, para validar la vuelta (httpOnly, 10 min). */
export const OAUTH_STATE_COOKIE = "cartela_oauth_state";

/** Token del enlace de recuperación de contraseña hasta que se elige la nueva (httpOnly, 15 min). */
export const RESET_COOKIE = "cartela_reset";

/** business_id del negocio seleccionado en el panel (httpOnly). */
export const CURRENT_BUSINESS_COOKIE = "negocio_actual";

/** Idioma elegido por el cliente en la carta pública (no httpOnly: la escribe el selector). */
export const MENU_LANG_COOKIE = "carta_lang";

/** Un año, en segundos. */
export const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Duración máxima de la sesión (la API la caduca a los 30 días, sin renovación). */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export const OAUTH_STATE_MAX_AGE_SECONDS = 60 * 10;

export const RESET_MAX_AGE_SECONDS = 60 * 15;
