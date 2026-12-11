import type { EmailMessage } from "../ports";
import type { AppSettings } from "../context";

/**
 * Emails de autenticación (en castellano). Enlaces a la web:
 *   - verificación: `${WEB_BASE_URL}/auth/confirm?type=signup&token=…`
 *   - recuperación: `${WEB_BASE_URL}/auth/confirm?type=recovery&token=…`
 */
const PRODUCT_NAME = "Cartela";

export function confirmLink(settings: AppSettings, type: "signup" | "recovery", token: string): string {
  const url = new URL("/auth/confirm", settings.webBaseUrl);
  url.searchParams.set("type", type);
  url.searchParams.set("token", token);
  return url.toString();
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(paragraphs: string[], link: string, action: string, footer: string): string {
  const body = paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("\n    ");
  const href = escapeHtml(link);
  return `<!doctype html>
<html lang="es">
  <body style="font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; line-height: 1.5;">
    ${body}
    <p><a href="${href}">${escapeHtml(action)}</a></p>
    <p>Si el botón no funciona, copia y pega este enlace en el navegador:<br>${href}</p>
    <p>${escapeHtml(footer)}</p>
  </body>
</html>`;
}

export function verificationEmail(settings: AppSettings, to: string, token: string): EmailMessage {
  const link = confirmLink(settings, "signup", token);
  const intro = `Hola. Para terminar de crear tu cuenta en ${PRODUCT_NAME}, confirma tu email.`;
  const expiry = "El enlace caduca en 24 horas.";
  const footer = "Si no has creado ninguna cuenta, ignora este mensaje.";
  return {
    to,
    subject: `Confirma tu email en ${PRODUCT_NAME}`,
    text: `${intro}\n\n${link}\n\n${expiry}\n${footer}\n`,
    html: layout([intro, expiry], link, "Confirmar mi email", footer),
  };
}

export function recoveryEmail(settings: AppSettings, to: string, token: string): EmailMessage {
  const link = confirmLink(settings, "recovery", token);
  const intro = `Hola. Hemos recibido una solicitud para restablecer la contraseña de tu cuenta en ${PRODUCT_NAME}.`;
  const expiry = "El enlace caduca en 1 hora y solo se puede usar una vez.";
  const footer = "Si no lo has pedido tú, ignora este mensaje: tu contraseña no cambiará.";
  return {
    to,
    subject: `Restablece tu contraseña de ${PRODUCT_NAME}`,
    text: `${intro}\n\n${link}\n\n${expiry}\n${footer}\n`,
    html: layout([intro, expiry], link, "Restablecer la contraseña", footer),
  };
}
