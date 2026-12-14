import { expect, test } from "@playwright/test";

import { internalSecret } from "./helpers/env";
import { loadState } from "./helpers/state";

/**
 * Webhook `POST /api/revalidate` (apps/web/src/app/api/revalidate/route.ts; decisión B1 del spec
 * rediseno-v4 §4). Lo llama la API para revalidar la carta pública (reinicio diario de agotados).
 * - Sin cabecera o con clave errónea → 401.
 * - Clave correcta y cuerpo inválido (`{}`, `business_ids` vacío, JSON roto) → 400.
 * - Clave correcta y `business_ids` válido → 204.
 * La clave se lee de `.env.local` en tiempo de ejecución (no se imprime).
 */

const ENDPOINT = "/api/revalidate";

test.describe("Webhook de revalidación de la carta", () => {
  test("sin cabecera X-Internal-Key responde 401", async ({ request }) => {
    const { businesses } = loadState();
    const response = await request.post(ENDPOINT, { data: { business_ids: [businesses.rico.id] } });
    expect(response.status()).toBe(401);
  });

  test("con una clave errónea responde 401", async ({ request }) => {
    const { businesses } = loadState();
    const response = await request.post(ENDPOINT, {
      headers: { "X-Internal-Key": "clave-incorrecta-qa-0000000000000000" },
      data: { business_ids: [businesses.rico.id] },
    });
    expect(response.status()).toBe(401);
  });

  test("con la clave correcta y cuerpo vacío {} responde 400", async ({ request }) => {
    const response = await request.post(ENDPOINT, {
      headers: { "X-Internal-Key": internalSecret() },
      data: {},
    });
    expect(response.status()).toBe(400);
  });

  test("con la clave correcta y business_ids vacío responde 400", async ({ request }) => {
    const response = await request.post(ENDPOINT, {
      headers: { "X-Internal-Key": internalSecret() },
      data: { business_ids: [] },
    });
    expect(response.status()).toBe(400);
  });

  test("con la clave correcta y JSON roto responde 400", async ({ request }) => {
    const response = await request.post(ENDPOINT, {
      headers: { "X-Internal-Key": internalSecret(), "Content-Type": "application/json" },
      data: '{"business_ids": [',
    });
    expect(response.status()).toBe(400);
  });

  test("con la clave correcta y un business_id válido responde 204", async ({ request }) => {
    const { businesses } = loadState();
    const response = await request.post(ENDPOINT, {
      headers: { "X-Internal-Key": internalSecret() },
      data: { business_ids: [businesses.rico.id] },
    });
    expect(response.status()).toBe(204);
  });
});
