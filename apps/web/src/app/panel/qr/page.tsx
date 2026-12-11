import type { QrDesignResponse } from "@cartela/shared/schemas";
import { ExternalLinkIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";

import { CopyButton } from "@/components/common/copy-button";
import { StatusAlert } from "@/components/common/status-alert";
import { QrEditor } from "@/components/qr/qr-editor";
import { QrReloadButton } from "@/components/qr/qr-reload-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLogoUrl } from "@/lib/api/files";
import { isApiError } from "@/lib/api/server";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { getMenuPublicUrl, shortMenuUrl } from "@/lib/qr";
import { getQrDesign } from "@/lib/qr-design/api";

export const metadata: Metadata = { title: "Código QR", robots: { index: false } };

export const instant = false;

/** Editor del QR del local: dirección, diseño, descargas y plantillas. Administrador y personal. */
export default async function QrPage() {
  const { business, isAdmin } = await requireCurrentBusiness("/panel/qr");
  const publicUrl = getMenuPublicUrl(business.slug);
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
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Código QR</h1>
        <p className="text-sm text-muted-foreground">
          Diseña el QR de tu carta, descárgalo o imprime carteles y tarjetas para las mesas. Al escanearlo se abre la
          carta en el idioma del móvil del cliente.
        </p>
      </div>

      {!business.is_published ? (
        <StatusAlert tone="warning" title="Tu carta no está publicada">
          Quien escanee el QR verá un aviso de que la carta no está disponible.
          {isAdmin ? " Puedes publicarla en Ajustes." : " El administrador del local puede publicarla en Ajustes."}
        </StatusAlert>
      ) : null}

      <Card role="region" aria-labelledby="qr-direccion">
        <CardHeader>
          <CardTitle>
            <h2 id="qr-direccion">Dirección de la carta</h2>
          </CardTitle>
          <CardDescription>
            Es la dirección que abre el QR. Si la cambias en Ajustes, el QR cambia y el antiguo sigue funcionando.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="qr-url">Dirección</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input id="qr-url" readOnly value={publicUrl} className="font-mono" />
              <CopyButton value={publicUrl} label="Copiar enlace" className="shrink-0" />
            </div>
          </div>
          <Button asChild variant="outline" className="self-start">
            <Link href={publicUrl} target="_blank" rel="noopener">
              <ExternalLinkIcon aria-hidden="true" />
              Ver carta<span className="sr-only"> (se abre en una pestaña nueva)</span>
            </Link>
          </Button>
        </CardContent>
      </Card>

      {qrDesign ? (
        <QrEditor
          key={business.id}
          businessId={business.id}
          businessName={business.name}
          primaryColor={business.primary_color}
          initial={qrDesign}
          url={publicUrl}
          shortUrl={shortMenuUrl(publicUrl)}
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
