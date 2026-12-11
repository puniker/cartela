import { DEFAULT_QR_DESIGN, qrDesignSchema, type QrDesign, type QrDesignResponse } from "@cartela/shared";

import { AuthorizationPolicy } from "../../../domain/authorization";
import type { AppContext, TenantContext } from "../../context";

function defaultResponse(): QrDesignResponse {
  return { design: { ...DEFAULT_QR_DESIGN }, updated_at: null };
}

/**
 * `GET /v1/businesses/:businessId/qr-design`. Sin diseño guardado → `DEFAULT_QR_DESIGN` con
 * `updated_at: null`. Si el JSON guardado no pasa `qrDesignSchema` (no debería: solo se
 * guarda validado) se avisa en el log y se devuelve también el por defecto, no un 500.
 */
export async function getQrDesign(ctx: AppContext, tenant: TenantContext): Promise<QrDesignResponse> {
  AuthorizationPolicy.assert(tenant.role, "business:read");
  const stored = await ctx.uow.run((repos) => repos.qrDesigns.find(tenant.businessId));
  if (!stored) return defaultResponse();

  const parsed = qrDesignSchema.safeParse(stored.design);
  if (!parsed.success) {
    ctx.logger.warn(
      { businessId: tenant.businessId, issues: parsed.error.issues },
      "Diseño de QR guardado no válido: se devuelve el diseño por defecto",
    );
    return defaultResponse();
  }
  return { design: parsed.data, updated_at: stored.updatedAt };
}

/**
 * `PUT /v1/businesses/:businessId/qr-design`: guarda el diseño completo (ya validado con
 * `qrDesignSchema` en la ruta: formato, título y contraste mínimo). Crea la fila o la sustituye.
 */
export async function saveQrDesign(
  ctx: AppContext,
  tenant: TenantContext,
  design: QrDesign,
): Promise<QrDesignResponse> {
  AuthorizationPolicy.assert(tenant.role, "qr:write");
  const now = ctx.clock.now().toISOString();
  await ctx.uow.run((repos) =>
    repos.qrDesigns.upsert(tenant.businessId, { design, updatedBy: tenant.userId, now }),
  );
  return { design, updated_at: now };
}
