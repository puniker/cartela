import { NextResponse, type NextRequest } from "next/server";

import { MENU_LANG_COOKIE, SESSION_COOKIE } from "@/lib/cookies";
import { MENU_AUTO_LANG } from "@/lib/i18n/languages";
import { resolveRequestLanguage } from "@/lib/i18n/resolve-language";

/** Rutas que exigen sesión (el resto de la autorización la hacen las páginas y la API). */
function isProtectedPath(pathname: string): boolean {
  return (
    pathname === "/panel" ||
    pathname.startsWith("/panel/") ||
    pathname === "/onboarding" ||
    pathname.startsWith("/onboarding/") ||
    // Vista previa de Diseño (iframe del panel).
    pathname === "/vista-previa" ||
    pathname.startsWith("/vista-previa/")
  );
}

/**
 * Carta pública. NO llama a la API (cero latencia extra).
 * `/c/<slug>` (la URL del QR) → rewrite a `/c/<slug>/<lang>` con
 * cookie `carta_lang` → `Accept-Language` → `auto` (la página aplica `default_language` → `es`).
 */
function handlePublicMenu(request: NextRequest): NextResponse {
  const segments = request.nextUrl.pathname.split("/").filter(Boolean);
  if (segments.length !== 2) return NextResponse.next();

  const lang =
    resolveRequestLanguage(
      request.cookies.get(MENU_LANG_COOKIE)?.value,
      request.headers.get("accept-language"),
    ) ?? MENU_AUTO_LANG;

  const url = request.nextUrl.clone();
  url.pathname = `/c/${segments[1]}/${lang}`;
  const response = NextResponse.rewrite(url);
  response.headers.set("Vary", "Accept-Language, Cookie");
  return response;
}

/**
 * Comprobación OPTIMISTA (plan §2.4): solo mira si existe la cookie de sesión, sin llamar a
 * la API. La validación real la hacen las páginas y acciones con `GET /v1/me`
 * (`@/lib/auth/session`), que mandan a `/login` si la sesión ha caducado.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/c" || pathname.startsWith("/c/")) {
    return handlePublicMenu(request);
  }

  if (isProtectedPath(pathname) && !request.cookies.get(SESSION_COOKIE)?.value) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Todo salvo estáticos, optimizador de imágenes y ficheros con extensión de recurso.
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)",
  ],
};
