import {
  CURRENT_BUSINESS_COOKIE,
  MENU_LANG_COOKIE,
  OAUTH_STATE_COOKIE,
  RESET_COOKIE,
  SESSION_COOKIE,
} from "@/lib/cookies";

/**
 * Datos del titular y de las páginas legales.
 * `null` = dato pendiente: se muestra como marcador visible "[PENDIENTE: ...]".
 * Rellenar aquí cuando el usuario los facilite (plan técnico §6, paso 6).
 */
export const LEGAL_HOLDER = {
  razonSocial: null as string | null,
  nif: null as string | null,
  domicilio: null as string | null,
  email: null as string | null,
};

/** Fecha de última actualización de los textos legales (formato legible). */
export const LEGAL_LAST_UPDATED = "12 de diciembre de 2026";
/** La misma fecha en ISO para `<time dateTime>`. */
export const LEGAL_LAST_UPDATED_ISO = "2026-12-12";

export type CookieInfo = {
  name: string;
  owner: string;
  purpose: string;
  duration: string;
};

/**
 * Inventario de cookies. Debe coincidir con lo que fija el código (src/lib/cookies.ts y
 * src/lib/api/session-cookie.ts). Si cambia una duración, cambiarla aquí.
 */
export const COOKIES: readonly CookieInfo[] = [
  {
    name: SESSION_COOKIE,
    owner: "Propia (no accesible desde JavaScript)",
    purpose:
      "Mantener abierta la sesión del administrador o del personal en el panel. Solo se crea al iniciar sesión y se borra al cerrarla.",
    duration: "30 días o hasta que cierres la sesión",
  },
  {
    name: OAUTH_STATE_COOKIE,
    owner: "Propia (no accesible desde JavaScript)",
    purpose:
      "Verificar de forma segura el regreso desde Google cuando eliges «Continuar con Google». Solo se crea en ese caso.",
    duration: "10 minutos",
  },
  {
    name: RESET_COOKIE,
    owner: "Propia (no accesible desde JavaScript)",
    purpose:
      "Guardar de forma segura el enlace de recuperación de contraseña mientras eliges la nueva. Solo se crea al abrir ese enlace.",
    duration: "15 minutos o hasta que guardes la contraseña",
  },
  {
    name: MENU_LANG_COOKIE,
    owner: "Propia (la escribe tu navegador al elegir idioma; solo se envía en las páginas de carta, /c)",
    purpose: "Recordar el idioma que has elegido al consultar la carta de un local.",
    duration: "1 año",
  },
  {
    name: CURRENT_BUSINESS_COOKIE,
    owner: "Propia (no accesible desde JavaScript)",
    purpose:
      "Recordar con qué negocio estás trabajando en el panel cuando tienes acceso a varios. Se borra al cerrar sesión.",
    duration: "1 año",
  },
];
