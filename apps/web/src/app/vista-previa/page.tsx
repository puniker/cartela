import type { Metadata } from "next";

import { PreviewHost } from "@/components/design/preview-host";
import { requireAdmin, requireCurrentBusiness } from "@/lib/auth/session";
import { CUSTOMER_PREVIEW_MODE, CUSTOMER_PREVIEW_PATH } from "@/lib/design/customer-preview";
import { previewMenuOrSample } from "@/lib/design/sample-menu";
import { getApiPublicUrl } from "@/lib/env";
import { getBusinessMenu } from "@/lib/menu/queries";
import { getAllergenCatalog } from "@/lib/public-menu/data";
import { toPreviewPublicMenu } from "@/lib/public-menu/from-business-menu";

export const metadata: Metadata = { title: "Vista previa", robots: { index: false, follow: false } };

// Siempre por petición (sesión en cookies). Ruta bloqueante a propósito, como el panel.
export const instant = false;

/**
 * Vista previa realista de la carta (specs/plantillas-carta-v2/spec.md §8): la carta REAL del
 * negocio, publicada o no, para un iframe del panel. Fuera de `/panel` para no heredar su
 * layout (D9); protegida en proxy.ts y aquí. Solo esta ruta se puede incrustar en un iframe del
 * mismo origen (next.config.ts).
 *
 * Dos usos:
 * - Diseño (por defecto): solo el administrador (el personal vuelve a `/panel`). Si la carta no
 *   tiene nada que mostrar, una carta de ejemplo con el negocio real (lib/design/sample-menu.ts).
 * - «Ver como cliente» (`?modo=cliente`, iframe de `/vista-previa/cliente`): cualquier miembro
 *   (el personal también lleva la carta) y siempre la carta tal cual, también vacía: es lo que
 *   verá el cliente.
 *
 * Pasa los datos crudos a `PreviewHost` (cliente), que pinta el diseño guardado y, dentro del
 * iframe, el borrador (o el idioma) que le envía el panel por `postMessage`.
 */
export default async function DesignPreviewPage({ searchParams }: PageProps<"/vista-previa">) {
  const customer = (await searchParams).modo === CUSTOMER_PREVIEW_MODE;
  const { business } = customer ? await requireCurrentBusiness(CUSTOMER_PREVIEW_PATH) : await requireAdmin("/panel/diseno");
  const [businessMenu, allergenCatalog] = await Promise.all([getBusinessMenu(business.id), getAllergenCatalog()]);
  const realMenu = toPreviewPublicMenu(business, businessMenu);
  const { menu, sample } = customer ? { menu: realMenu, sample: false } : previewMenuOrSample(realMenu);

  return (
    <PreviewHost
      menu={menu}
      allergenCatalog={allergenCatalog}
      initialLang={menu.business.defaultLanguage}
      apiPublicUrl={getApiPublicUrl()}
      sample={sample}
    />
  );
}
