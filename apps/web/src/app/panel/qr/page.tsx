import type { QrDesignResponse } from "@cartela/shared/schemas";
import { Link2Icon, PencilIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";

import { PageHeader } from "@/app/panel/_components/page-header";
import { CopyButton } from "@/components/common/copy-button";
import { StatusAlert } from "@/components/common/status-alert";
import { QrEditor } from "@/components/qr/qr-editor";
import { QrReloadButton } from "@/components/qr/qr-reload-button";
import { Button } from "@/components/ui/button";
import { getLogoUrl } from "@/lib/api/files";
import { isApiError } from "@/lib/api/server";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { getMenuPublicUrl, getMenuQrUrl, shortMenuUrl } from "@/lib/qr";
import { getQrDesign } from "@/lib/qr-design/api";

export const metadata: Metadata = { title: "QR y carteles", robots: { index: false } };

export const instant = false;

/** Clases de los botones de texto de la barra de la dirección («Copiar», «Cambiar dirección»). */
const LINK_BUTTON = "h-11 border-0 bg-transparent px-3 text-primary hover:bg-primary-soft hover:text-on-primary-soft md:h-10";

/**
 * QR y carteles (Pencil Dl3YS): a dónde lleva el QR, el editor (personalizar y vista previa),
 * las descargas y los carteles para imprimir. Administrador y personal.
 */
export default async function QrPage() {
  const { business, isAdmin } = await requireCurrentBusiness("/panel/qr");
  const publicUrl = getMenuPublicUrl(business.slug);
  const shortUrl = shortMenuUrl(publicUrl);
  const logoUrl = getLogoUrl(business.logo_path);

  // Si falla, NO se pinta el editor con el diseño por defecto: guardar sobrescribiría el real.
  let qrDesign: QrDesignResponse | null = null;
  try {
    qrDesign = await getQrDesign(business.id);
  } catch (error) {
    unstable_rethrow(error);
    console.error("[panel/qr] no se ha podido cargar el diseño del QR:", isApiError(error) ? error.code : "error");
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="QR y carteles"
        description="Personaliza el código, descárgalo o imprime carteles para las mesas."
      />

      {!business.is_published ? (
        <StatusAlert tone="warning" title="Tu carta no está publicada">
          Quien escanee el QR verá un aviso de que la carta no está disponible.
          {isAdmin ? " Puedes publicarla en Ajustes del local." : " El administrador del local puede publicarla en Ajustes."}
        </StatusAlert>
      ) : null}

      <section
        aria-label="Dirección del QR"
        className="flex flex-col gap-2 rounded-lg border bg-card px-5 py-3 sm:flex-row sm:items-center sm:gap-4"
      >
        <p className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
          <Link2Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          <span className="min-w-0 break-all">
            <span className="text-muted-foreground">El QR lleva a </span>
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener"
              className="rounded-xs font-bold underline-offset-4 hover:underline"
            >
              {shortUrl}
              <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          </span>
        </p>
        <div className="flex flex-wrap gap-1">
          <CopyButton value={publicUrl} label="Copiar" className={LINK_BUTTON} />
          {isAdmin ? (
            <Button asChild variant="ghost" className={LINK_BUTTON}>
              <Link href="/panel/ajustes#ajustes-direccion-titulo">
                <PencilIcon aria-hidden="true" />
                Cambiar dirección
              </Link>
            </Button>
          ) : null}
        </div>
      </section>

      {qrDesign ? (
        <QrEditor
          key={business.id}
          businessId={business.id}
          businessName={business.name}
          primaryColor={business.primary_color}
          logoPath={business.logo_path}
          initial={qrDesign}
          url={getMenuQrUrl(business.slug)}
          shortUrl={shortUrl}
          logoUrl={logoUrl}
          isAdmin={isAdmin}
        />
      ) : (
        <StatusAlert tone="error" title="No hemos podido cargar el diseño del QR">
          <p>Recarga la página para intentarlo de nuevo.</p>
          <QrReloadButton />
        </StatusAlert>
      )}
    </div>
  );
}
