import { MENU_REVALIDATION_MAX_IDS, type MenuRevalidationRequest } from "@cartela/shared";

import type { PublicMenuCache } from "../../application/ports";

const DEFAULT_TIMEOUT_MS = 5000;

export type WebhookPublicMenuCacheOptions = {
  /** `POST` de la web (`${WEB_BASE_URL}/api/revalidate` por defecto, `WEB_REVALIDATE_URL`). */
  url: string;
  /** `API_INTERNAL_SECRET`: el mismo secreto compartido, en `X-Internal-Key`. */
  internalSecret: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
};

/**
 * Revalida la carta pública llamando al webhook de la web: `POST` con `X-Internal-Key` y
 * `{ business_ids }` (en lotes de `MENU_REVALIDATION_MAX_IDS`). Cualquier respuesta que no sea
 * 2xx, un timeout o un fallo de red lanza un error (el llamante lo registra y reintenta).
 */
export class WebhookPublicMenuCache implements PublicMenuCache {
  private readonly fetch: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly options: WebhookPublicMenuCacheOptions) {
    this.fetch = options.fetch ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async revalidate(businessIds: readonly string[]): Promise<void> {
    for (let start = 0; start < businessIds.length; start += MENU_REVALIDATION_MAX_IDS) {
      const body: MenuRevalidationRequest = {
        business_ids: businessIds.slice(start, start + MENU_REVALIDATION_MAX_IDS),
      };
      const response = await this.fetch(this.options.url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-internal-key": this.options.internalSecret },
        body: JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      // Se descarta el cuerpo para liberar la conexión.
      await response.body?.cancel();
      if (!response.ok) throw new Error(`El webhook de revalidación respondió ${response.status}`);
    }
  }
}
