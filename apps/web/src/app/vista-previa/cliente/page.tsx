import { BASE_LANGUAGE, isAppLanguage } from "@cartela/shared/languages";
import type { Metadata } from "next";
import Link from "next/link";

import { loadPanelQr, PanelQrImage } from "@/app/panel/_components/panel-qr";
import { CustomerPreview } from "@/components/design/customer-preview";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { CUSTOMER_PREVIEW_PATH } from "@/lib/design/customer-preview";
import { savedDesignDraft } from "@/lib/design/draft";
import { sortLanguages } from "@/lib/i18n/resolve-language";
import { getMenuQrUrl } from "@/lib/qr";

export const metadata: Metadata = { title: "Ver como cliente", robots: { index: false, follow: false } };

// Siempre por petición (sesión en cookies). Ruta bloqueante a propósito, como el panel.
export const instant = false;

/**
 * «Ver como cliente» (diseño X8rrzK): la carta real a pantalla completa, sin el shell del panel
 * (por eso vive fuera de `/panel`, bajo `/vista-previa`, protegida en proxy.ts). Para cualquier
 * miembro del local: el personal también lleva la carta. La carta va en un iframe de
 * `/vista-previa?modo=cliente` (lib/design/customer-preview.ts); aquí solo los datos de la barra,
 * el diseño guardado y el QR.
 */
export default async function CustomerPreviewPage() {
  const current = await requireCurrentBusiness(CUSTOMER_PREVIEW_PATH);
  const { business } = current;
  const qr = await loadPanelQr(business, getMenuQrUrl(business.slug));
  const languages = sortLanguages([BASE_LANGUAGE, ...business.enabled_languages.filter(isAppLanguage)]);
  const defaultLanguage = languages.includes(business.default_language) ? business.default_language : BASE_LANGUAGE;

  const unpublishedNotice = (
    <p className="text-sm leading-5 text-warning-foreground">
      Tu carta está oculta: ahora mismo, quien escanee el QR verá un aviso de que no está disponible.
      {current.isAdmin ? (
        <>
          {" "}
          <Link href="/panel/ajustes" className="font-bold underline underline-offset-2 hover:decoration-2">
            Publicarla en Ajustes
          </Link>
        </>
      ) : null}
    </p>
  );

  return (
    <CustomerPreview
      businessName={business.name}
      slug={business.slug}
      languages={languages}
      defaultLanguage={defaultLanguage}
      draft={savedDesignDraft(business)}
      isPublished={business.is_published}
      qr={<PanelQrImage qr={qr} businessName={business.name} className="w-[180px] rounded-none border-0" />}
      unpublishedNotice={unpublishedNotice}
    />
  );
}
