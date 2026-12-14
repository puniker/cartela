import { MIN_PASSWORD_LENGTH } from "@cartela/shared/auth";

/*
 * Indicador de fuerza de la contraseña nueva («Acceso · Nueva contraseña»). Solo mira la
 * longitud, que es la única regla que comprueba la API (`weak_password`): el texto dice
 * cuántos caracteres lleva, sin prometer nada más.
 */

export type PasswordStrength = {
  /** Tramos llenos de 4 (0 = campo vacío). */
  level: 0 | 1 | 2 | 3 | 4;
  /** `false` si no llega al mínimo. */
  ok: boolean;
  /** Texto de ayuda bajo el campo. */
  label: string;
};

export function passwordStrength(password: string): PasswordStrength {
  const n = [...password].length;
  if (n === 0) return { level: 0, ok: false, label: `Mínimo ${MIN_PASSWORD_LENGTH} caracteres.` };
  if (n < MIN_PASSWORD_LENGTH) {
    return { level: 1, ok: false, label: `Necesita al menos ${MIN_PASSWORD_LENGTH} caracteres. Llevas ${n}.` };
  }
  const chars = `${n} caracteres.`;
  if (n < 12) return { level: 2, ok: true, label: `Aceptable: ${chars}` };
  if (n < 16) return { level: 3, ok: true, label: `Bien: ${chars}` };
  return { level: 4, ok: true, label: `Muy bien: ${chars}` };
}
