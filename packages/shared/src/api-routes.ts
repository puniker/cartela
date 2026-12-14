/**
 * Rutas de la API (plan §6.2). Los patrones (`:param`) los usa Fastify para registrar las
 * rutas y las funciones de `apiRoutes` los usa la web para llamarlas: así ninguno de los
 * dos lados escribe las URLs a mano.
 */
export const API_ROUTE_PATTERNS = {
  health: "/health",
  files: "/files/*",

  authProviders: "/v1/auth/providers",
  authSignup: "/v1/auth/signup",
  authResendVerification: "/v1/auth/resend-verification",
  authVerifyEmail: "/v1/auth/verify-email",
  authLogin: "/v1/auth/login",
  authLogout: "/v1/auth/logout",
  authPasswordResetRequest: "/v1/auth/password-reset/request",
  authPasswordResetComplete: "/v1/auth/password-reset/complete",
  authGoogleStart: "/v1/auth/oauth/google/start",
  authGoogleCallback: "/v1/auth/oauth/google/callback",
  me: "/v1/me",

  catalogTemplates: "/v1/catalog/templates",
  catalogAllergens: "/v1/catalog/allergens",

  slugAvailability: "/v1/slugs/availability",
  businesses: "/v1/businesses",
  business: "/v1/businesses/:businessId",
  businessLogo: "/v1/businesses/:businessId/logo",
  businessDailyReset: "/v1/businesses/:businessId/daily-reset",
  businessVisits: "/v1/businesses/:businessId/visits",

  businessMenu: "/v1/businesses/:businessId/menu",
  menuImportProposal: "/v1/businesses/:businessId/menu/import/proposal",
  menuImport: "/v1/businesses/:businessId/menu/import",
  categories: "/v1/businesses/:businessId/categories",
  categoriesOrder: "/v1/businesses/:businessId/categories/order",
  category: "/v1/businesses/:businessId/categories/:categoryId",
  categoryDishesOrder: "/v1/businesses/:businessId/categories/:categoryId/dishes/order",
  dishes: "/v1/businesses/:businessId/dishes",
  dish: "/v1/businesses/:businessId/dishes/:dishId",
  dishImage: "/v1/businesses/:businessId/dishes/:dishId/image",
  dishDuplicate: "/v1/businesses/:businessId/dishes/:dishId/duplicate",

  qrDesign: "/v1/businesses/:businessId/qr-design",

  uploads: "/v1/businesses/:businessId/uploads",
  upload: "/v1/uploads/:ticket",

  publicMenu: "/v1/public/menus/:slug",
  publicMenuVisits: "/v1/public/menus/:slug/visits",
} as const;

export type ApiRouteName = keyof typeof API_ROUTE_PATTERNS;

/**
 * Rutas de la WEB que llama la API (webhooks). Mismo secreto que en sentido contrario:
 * cabecera `X-Internal-Key` con `API_INTERNAL_SECRET`.
 * - `menuRevalidation`: `POST` con `MenuRevalidationRequest` (`schemas/webhooks.ts`); la web
 *   revalida la etiqueta `menu:<business_id>` de cada negocio y responde 2xx.
 */
export const WEB_WEBHOOK_PATHS = {
  menuRevalidation: "/api/revalidate",
} as const;

type ParamNames<P extends string> = P extends `${string}:${infer Param}/${infer Rest}`
  ? Param | ParamNames<Rest>
  : P extends `${string}:${infer Param}`
    ? Param
    : never;

export type RouteParams<P extends string> = { [K in ParamNames<P>]: string };

/** Sustituye cada `:param` del patrón por su valor codificado. */
export function buildPath<P extends string>(pattern: P, params: RouteParams<P>): string {
  return pattern.replace(/:([A-Za-z]+)/g, (_, name: string) => {
    const value = (params as Record<string, string | undefined>)[name];
    if (value === undefined) throw new Error(`Falta el parámetro "${name}" para la ruta ${pattern}`);
    return encodeURIComponent(value);
  });
}

const p = API_ROUTE_PATTERNS;

export const apiRoutes = {
  health: () => p.health,

  authProviders: () => p.authProviders,
  authSignup: () => p.authSignup,
  authResendVerification: () => p.authResendVerification,
  authVerifyEmail: () => p.authVerifyEmail,
  authLogin: () => p.authLogin,
  authLogout: () => p.authLogout,
  authPasswordResetRequest: () => p.authPasswordResetRequest,
  authPasswordResetComplete: () => p.authPasswordResetComplete,
  authGoogleStart: () => p.authGoogleStart,
  authGoogleCallback: () => p.authGoogleCallback,
  me: () => p.me,

  catalogTemplates: () => p.catalogTemplates,
  catalogAllergens: () => p.catalogAllergens,

  slugAvailability: (query: { slug: string; business_id?: string }) => {
    const search = [`slug=${encodeURIComponent(query.slug)}`];
    if (query.business_id) search.push(`business_id=${encodeURIComponent(query.business_id)}`);
    return `${p.slugAvailability}?${search.join("&")}`;
  },
  businesses: () => p.businesses,
  business: (businessId: string) => buildPath(p.business, { businessId }),
  businessLogo: (businessId: string) => buildPath(p.businessLogo, { businessId }),
  businessDailyReset: (businessId: string) => buildPath(p.businessDailyReset, { businessId }),
  /** Sin `month`, el mes en curso (Madrid). */
  businessVisits: (businessId: string, query: { month?: string } = {}) => {
    const path = buildPath(p.businessVisits, { businessId });
    return query.month ? `${path}?month=${encodeURIComponent(query.month)}` : path;
  },

  businessMenu: (businessId: string) => buildPath(p.businessMenu, { businessId }),
  menuImportProposal: (businessId: string) => buildPath(p.menuImportProposal, { businessId }),
  menuImport: (businessId: string) => buildPath(p.menuImport, { businessId }),
  categories: (businessId: string) => buildPath(p.categories, { businessId }),
  categoriesOrder: (businessId: string) => buildPath(p.categoriesOrder, { businessId }),
  category: (businessId: string, categoryId: string) => buildPath(p.category, { businessId, categoryId }),
  categoryDishesOrder: (businessId: string, categoryId: string) =>
    buildPath(p.categoryDishesOrder, { businessId, categoryId }),
  dishes: (businessId: string) => buildPath(p.dishes, { businessId }),
  dish: (businessId: string, dishId: string) => buildPath(p.dish, { businessId, dishId }),
  dishImage: (businessId: string, dishId: string) => buildPath(p.dishImage, { businessId, dishId }),
  dishDuplicate: (businessId: string, dishId: string) => buildPath(p.dishDuplicate, { businessId, dishId }),

  qrDesign: (businessId: string) => buildPath(p.qrDesign, { businessId }),

  uploads: (businessId: string) => buildPath(p.uploads, { businessId }),
  upload: (ticket: string) => buildPath(p.upload, { ticket }),

  publicMenu: (slug: string) => buildPath(p.publicMenu, { slug }),
  publicMenuVisits: (slug: string) => buildPath(p.publicMenuVisits, { slug }),
} as const;
