import { getSiteUrl } from "@/lib/env";
import { safeNextPath } from "@/lib/navigation";

/**
 * Destino tras autenticarse (login, Google, verificación de email, nueva contraseña):
 * `next` interno si existe (se sanea aquí también: defensa en profundidad); si no, `/panel`
 * con negocios o `/onboarding` sin ellos. Si no se puede saber, `/panel` (que decide el resto).
 *
 * `countMemberships` consulta la API con la sesión recién emitida
 * (`countMembershipsWithToken` de `@/lib/auth/session`).
 */
export async function resolvePostLoginPath(
  next: string | null,
  countMemberships: () => Promise<number>,
): Promise<string> {
  const safeNext = safeNextPath(next, { siteUrl: getSiteUrl() });
  if (safeNext) return safeNext;
  try {
    return (await countMemberships()) > 0 ? "/panel" : "/onboarding";
  } catch {
    return "/panel";
  }
}
