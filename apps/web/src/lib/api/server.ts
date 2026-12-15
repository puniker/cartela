import "server-only";

import { cookies, headers } from "next/headers";

import { SESSION_COOKIE } from "@/lib/cookies";
import { getApiEnv } from "@/lib/env";

import { ApiError, apiErrorFromBody, readJson } from "./api-error";
import { clientIpFrom } from "./client-ip";

export { ApiError, isApiError, type ApiErrorCode } from "./api-error";

/*
 * Cliente HTTP de la API (solo servidor). Next es el único que habla con la API de negocio y
 * de auth (plan §2): cada petición lleva `X-Internal-Key` y, si hay sesión, `Authorization:
 * Bearer <token>` con el valor de la cookie httpOnly `cartela_sesion`.
 *
 * - `apiFetch`: para Server Components, Server Actions y Route Handlers. Lee la cookie de
 *   sesión y la IP del visitante (`X-Client-IP`, la usa el rate limit de la API).
 * - `apiFetchAnonymous`: sin cookies ni cabeceras de la petición. El ÚNICO permitido dentro
 *   de `'use cache'` (carta pública y catálogos), cuyo resultado se comparte entre visitantes.
 */

type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export type ApiFetchOptions = {
  method?: HttpMethod;
  /** Se envía como JSON, salvo `FormData` (multipart). */
  body?: unknown;
  /**
   * Token de sesión. `undefined` = el de la cookie `cartela_sesion` (si existe);
   * `null` = sin sesión; string = ese token (p. ej. el recién emitido por el login).
   */
  token?: string | null;
  /** Milisegundos antes de abortar (por defecto 10 s). */
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 10_000;

type RequestOptions = {
  method: HttpMethod;
  body?: unknown;
  token: string | null;
  clientIp: string | null;
  timeoutMs: number;
  cacheable: boolean;
};

async function request<T>(path: string, options: RequestOptions): Promise<T> {
  const env = getApiEnv();
  if (!env) throw new ApiError(0, "not_configured", {}, "Faltan API_URL y/o API_INTERNAL_SECRET (ver .env.example).");

  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    "X-Internal-Key": env.internalSecret,
  };
  // `FormData` (fotos de «Importar desde foto»): fetch pone el `Content-Type` con su frontera.
  const isForm = options.body instanceof FormData;
  if (options.body !== undefined && !isForm) requestHeaders["Content-Type"] = "application/json";
  if (options.token) requestHeaders.Authorization = `Bearer ${options.token}`;
  if (options.clientIp) requestHeaders["X-Client-IP"] = options.clientIp;

  let response: Response;
  try {
    response = await fetch(`${env.url}${path}`, {
      method: options.method,
      headers: requestHeaders,
      body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
      signal: AbortSignal.timeout(options.timeoutMs),
      // Dentro de `'use cache'` decide la caché de la función; fuera, nunca se cachea.
      ...(options.cacheable ? {} : { cache: "no-store" as const }),
    });
  } catch (error) {
    // Sin detalles sensibles en el log: ni cabeceras ni cuerpo.
    console.error(`[api] ${options.method} ${path}: sin respuesta`, error instanceof Error ? error.name : "");
    throw new ApiError(0, "network_error");
  }

  if (response.status === 204) return undefined as T;
  const body = await readJson(response);
  if (!response.ok) {
    const error = apiErrorFromBody(response.status, body);
    if (response.status >= 500 || error.code === "forbidden_client" || error.code === "unexpected_response") {
      console.error(`[api] ${options.method} ${path}: ${response.status} ${error.code}`);
    }
    throw error;
  }
  if (body === null) throw new ApiError(response.status, "unexpected_response");
  return body as T;
}

/** Llamada con el contexto de la petición (cookie de sesión e IP del visitante). */
export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const token = options.token === undefined ? ((await cookies()).get(SESSION_COOKIE)?.value ?? null) : options.token;
  const clientIp = clientIpFrom(await headers());
  return request<T>(path, {
    method: options.method ?? "GET",
    body: options.body,
    token,
    clientIp,
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    cacheable: false,
  });
}

/**
 * Llamada anónima sin leer la petición: válida dentro de `'use cache'`. Solo para endpoints
 * públicos con `X-Internal-Key` (carta pública, catálogos).
 */
export async function apiFetchAnonymous<T>(path: string, options: { timeoutMs?: number } = {}): Promise<T> {
  return request<T>(path, {
    method: "GET",
    token: null,
    clientIp: null,
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    cacheable: true,
  });
}
