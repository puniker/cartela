import { CircleCheckIcon, EyeOffIcon, ExternalLinkIcon, PrinterIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { shortMenuUrl } from "@/lib/qr";
import type { QrRenderResult } from "@/lib/qr-design/render-svg";

import { CopyLinkButton, ShareLinkButton } from "./home-link-actions";
import { PanelQrImage } from "./panel-qr";

/**
 * «Tu carta» de Inicio (columna derecha en escritorio, diseño dipJ4): estado de publicación, QR
 * con el diseño guardado, dirección pública con «Copiar enlace», «Ver carta» y «Carteles QR».
 * En móvil (diseño CsGdd) solo la dirección con copiar y compartir.
 */
export function HomeMenuCard({
  businessName,
  publicUrl,
  isPublished,
  qr,
}: {
  businessName: string;
  publicUrl: string;
  isPublished: boolean;
  qr: QrRenderResult;
}) {
  const shortUrl = shortMenuUrl(publicUrl);
  const cut = shortUrl.lastIndexOf("/") + 1;
  const prefix = shortUrl.slice(0, cut);
  const slug = shortUrl.slice(cut);
  return (
    <>
      {/* Móvil */}
      <section aria-label="Tu carta pública" className="flex items-center gap-3 rounded-lg border bg-card p-4 md:hidden">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[13px] text-muted-foreground">
            Tu carta pública{isPublished ? null : " · oculta"}
          </span>
          <span className="truncate text-base font-bold">{shortUrl}</span>
        </div>
        <CopyLinkButton value={publicUrl} iconOnly />
        <ShareLinkButton value={publicUrl} title={businessName} />
      </section>

      {/* Tablet y escritorio */}
      <section aria-labelledby="inicio-tu-carta" className="flex flex-col gap-[18px] rounded-lg border bg-card p-6 max-md:hidden">
        <div className="flex items-center justify-between gap-3">
          <h2 id="inicio-tu-carta" className="font-display text-2xl leading-tight font-bold">
            Tu carta
          </h2>
          {isPublished ? (
            <Badge variant="success">
              <CircleCheckIcon aria-hidden="true" />
              Publicada
            </Badge>
          ) : (
            <Badge variant="neutral">
              <EyeOffIcon aria-hidden="true" />
              Oculta
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-[18px]">
          <PanelQrImage qr={qr} businessName={businessName} className="w-30 rounded-sm" />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-[13px] text-muted-foreground">Dirección pública</span>
            {/* Se parte por la última «/» (nunca a mitad de la dirección del local); si aun así no
                cabe, cada parte se recorta con elipsis y la dirección completa queda en `title`. */}
            <span title={shortUrl} className="flex min-w-0 flex-wrap text-base font-bold">
              <span className="max-w-full truncate">{prefix}</span>
              <span className="max-w-full truncate">{slug}</span>
            </span>
            <CopyLinkButton value={publicUrl} className="-ml-2 self-start" />
          </div>
        </div>
        {isPublished ? null : (
          <p className="text-[13px] text-muted-foreground">
            Está oculta: nadie puede verla hasta que se vuelva a publicar en Ajustes del local.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Button asChild variant="secondary" className="px-3">
            <a href={publicUrl} target="_blank" rel="noopener">
              <ExternalLinkIcon aria-hidden="true" />
              Ver carta<span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          </Button>
          <Button asChild variant="secondary" className="px-3">
            <Link href="/panel/qr">
              <PrinterIcon aria-hidden="true" />
              Carteles QR
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
