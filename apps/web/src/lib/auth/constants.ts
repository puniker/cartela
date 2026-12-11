import { ERROR_MESSAGES } from "@/lib/errors";

/** Errores de `/login?error=` (vuelta de Google y enlaces de email) → mensaje en castellano. */
export const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  enlace: "El enlace ha caducado o ya se ha usado. Vuelve a intentarlo o solicita uno nuevo.",
  google: "No se ha podido iniciar sesión con Google. Inténtalo de nuevo o entra con tu email.",
  "google-no-disponible":
    "El acceso con Google todavía no está disponible. Entra con tu email y contraseña.",
  servidor: "No hemos podido conectar con el servidor. Inténtalo de nuevo en unos minutos.",
  // Google con un email que ya tiene contraseña sin verificar (`account_exists_unverified`).
  "cuenta-sin-verificar": ERROR_MESSAGES.account_exists_unverified,
  config: "La aplicación no está configurada (falta la conexión con el servidor).",
};

/** Avisos de `?aviso=` → mensaje en castellano. */
export const NOTICE_MESSAGES: Record<string, string> = {
  "sesion-cerrada": "Has cerrado sesión.",
  "contrasena-actualizada": "Tu contraseña se ha actualizado.",
  "email-confirmado": "Tu email está confirmado. ¡Bienvenido!",
};

/** Marca en `FormState.message` de `signupAction`: el formulario enlaza a login y recuperación. */
export const EMAIL_EXISTS_MESSAGE = "email_exists";
