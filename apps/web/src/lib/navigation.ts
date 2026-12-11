/**
 * Saneado del parámetro `next` (redirecciones tras login, confirmación de email, etc.).
 * Solo se aceptan rutas internas: nada de `//host`, `\\`, esquemas ni otros orígenes.
 */
export function safeNextPath(
  value: string | null | undefined,
  options: { siteUrl?: string } = {},
): string | null {
  if (!value) return null;
  let candidate = value.trim();
  if (candidate === "") return null;

  // Admite URL absolutas SOLO si son del propio sitio (p. ej. `{{ .RedirectTo }}` en los emails).
  if (/^[a-z][a-z0-9+.-]*:/i.test(candidate)) {
    if (!options.siteUrl) return null;
    try {
      const url = new URL(candidate);
      const site = new URL(options.siteUrl);
      if (url.origin !== site.origin) return null;
      candidate = `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return null;
    }
  }

  if (!candidate.startsWith("/")) return null;
  if (candidate.startsWith("//") || candidate.startsWith("/\\")) return null;
  if (/[\u0000-\u001f\\]/.test(candidate)) return null;

  try {
    // Re-parsear contra un origen ficticio detecta trucos como "/\t/evil.com".
    const parsed = new URL(candidate, "http://interno.invalid");
    if (parsed.origin !== "http://interno.invalid") return null;
    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    // "/" no aporta destino: que decida la lógica post-login.
    if (path === "/") return null;
    // Si `next` apunta a /auth/callback?next=X (emails con la plantilla por defecto), se desenvuelve.
    if (parsed.pathname === "/auth/callback" || parsed.pathname === "/auth/confirm") {
      return safeNextPath(parsed.searchParams.get("next"), options);
    }
    return path;
  } catch {
    return null;
  }
}

/** Añade `?next=` a una ruta interna (si `next` es válido). */
export function withNext(path: string, next: string | null | undefined): string {
  const safe = safeNextPath(next);
  if (!safe) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}next=${encodeURIComponent(safe)}`;
}

/** Primer valor de un search param de Next (`string | string[] | undefined`). */
export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
