/**
 * Resultado estándar de las server actions (serializable). Las acciones devuelven
 * errores en castellano ya mapeados (ver `@/lib/errors`); nunca lanzan al cliente salvo
 * `redirect()`/`notFound()`.
 */
export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { data?: undefined } : { data: T }))
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Estado inicial para `useActionState`. */
export type FormState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Valores para repintar el formulario tras un error (sin contraseñas). */
  values?: Record<string, string>;
};

export const initialFormState: FormState = {};

export function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}
