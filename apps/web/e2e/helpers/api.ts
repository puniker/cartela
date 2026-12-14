import { API_URL, internalSecret } from "./env";

/**
 * Cliente mínimo de la API para preparar datos (globalSetup y tests). Cabecera `X-Internal-Key`
 * (secreto de `.env.local`) y `Authorization: Bearer` con el token de sesión. Si la API responde
 * 429 (límite de ~5 signup/login por minuto y IP) espera `Retry-After` y reintenta.
 */

export type ApiResponse<T = unknown> = { status: number; body: T };

export async function api<T = unknown>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<ApiResponse<T>> {
  for (let attempt = 1; ; attempt++) {
    const headers: Record<string, string> = {
      "X-Internal-Key": internalSecret(),
      Accept: "application/json",
    };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";

    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });

    if (res.status === 429 && attempt <= 8) {
      const retryAfter = Number(res.headers.get("retry-after")) || 15;
      await new Promise((resolve) => setTimeout(resolve, Math.min(retryAfter, 60) * 1000));
      continue;
    }

    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    return { status: res.status, body: body as T };
  }
}

/** Como `api`, pero lanza si la respuesta no es 2xx (para datos de preparación). */
export async function apiOk<T = unknown>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<T> {
  const res = await api<T>(method, path, opts);
  if (res.status < 200 || res.status >= 300) {
    const code = (res.body as unknown as { error?: { code?: string } } | null)?.error?.code ?? "sin_codigo";
    throw new Error(`${method} ${path} → ${res.status} (${code})`);
  }
  return res.body;
}

/* ---------- Dominio: operaciones que usan los E2E ---------- */

export type SignupResult = { token: string; userId: string; email: string };

/** Registro con email (abre sesión en el acto; la verificación es opcional). */
export async function signup(email: string, password: string): Promise<SignupResult> {
  const body = await apiOk<{ session: { token: string }; user: { id: string } }>("POST", "/v1/auth/signup", {
    body: { email, password, accepted_privacy: true },
  });
  return { token: body.session.token, userId: body.user.id, email };
}

export type BusinessSummary = {
  id: string;
  name: string;
  slug: string;
  template_id: string;
  is_published: boolean;
  enabled_languages: string[];
  default_language: string;
  daily_reset_enabled: boolean;
  [key: string]: unknown;
};

export function getBusiness(token: string, businessId: string) {
  return apiOk<BusinessSummary>("GET", `/v1/businesses/${businessId}`, { token });
}

export function createBusiness(token: string, input: { name: string; slug: string; location?: string }) {
  return apiOk<BusinessSummary>("POST", "/v1/businesses", { token, body: input });
}

export function patchBusiness(token: string, businessId: string, body: Record<string, unknown>) {
  return apiOk<{ business: BusinessSummary; previous_slug: string | null }>("PATCH", `/v1/businesses/${businessId}`, {
    token,
    body,
  });
}

export function setDailyReset(token: string, businessId: string, enabled: boolean) {
  return apiOk<BusinessSummary>("PUT", `/v1/businesses/${businessId}/daily-reset`, {
    token,
    body: { daily_reset_enabled: enabled },
  });
}

export async function createCategory(
  token: string,
  businessId: string,
  translations: Record<string, { name: string }>,
): Promise<string> {
  const body = await apiOk<{ id: string }>("POST", `/v1/businesses/${businessId}/categories`, {
    token,
    body: { translations },
  });
  return body.id;
}

export type DishInput = {
  category_id: string;
  translations: Record<string, { name: string; description?: string | null }>;
  price: number | null;
  allergen_codes: string[];
  is_available?: boolean;
};

export type Dish = {
  id: string;
  category_id: string;
  position: number;
  price: number | null;
  is_available: boolean;
  sold_out_at: string | null;
  allergen_codes: string[];
  translations: Record<string, { name?: string | null; description?: string | null }>;
  [key: string]: unknown;
};

export async function createDish(token: string, businessId: string, input: DishInput): Promise<string> {
  const body = await apiOk<{ id: string }>("POST", `/v1/businesses/${businessId}/dishes`, { token, body: input });
  return body.id;
}

export function getDish(token: string, businessId: string, dishId: string) {
  return apiOk<Dish>("GET", `/v1/businesses/${businessId}/dishes/${dishId}`, { token });
}

export function patchDish(token: string, businessId: string, dishId: string, body: Record<string, unknown>) {
  return apiOk<Dish>("PATCH", `/v1/businesses/${businessId}/dishes/${dishId}`, { token, body });
}

export function duplicateDishApi(token: string, businessId: string, dishId: string) {
  return api<Dish | { error?: { code?: string } }>("POST", `/v1/businesses/${businessId}/dishes/${dishId}/duplicate`, { token });
}

/** Carta completa: categorías con sus platos (solo lo que usan los E2E). */
export type MenuBody = {
  categories: Array<{ id: string; dishes?: Array<{ id: string; translations: Record<string, { name?: string | null }> }> }>;
};

export function getMenu(token: string, businessId: string) {
  return apiOk<MenuBody>("GET", `/v1/businesses/${businessId}/menu`, { token });
}
