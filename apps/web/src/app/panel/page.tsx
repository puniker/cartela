import { BASE_LANGUAGE } from "@cartela/shared/languages";
import { ChevronRightIcon, ExternalLinkIcon, QrCodeIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import QRCode from "qrcode";

import { CopyButton } from "@/components/common/copy-button";
import { StatusAlert } from "@/components/common/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { NOTICE_MESSAGES } from "@/lib/auth/constants";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { LANGUAGES } from "@/lib/i18n/languages";
import { firstParam } from "@/lib/navigation";
import { getMenuPublicUrl } from "@/lib/qr";
import { QR_OPTIONS } from "@/lib/qr-design/matrix";

import { NAV_ICONS, navItemsFor } from "./_components/nav-items";

export const metadata: Metadata = { title: "Panel", robots: { index: false } };

export const instant = false;

const SHORTCUT_TEXT: Record<string, string> = {
  "/panel/carta": "Categorías, platos, precios, alérgenos y traducciones.",
  "/panel/diseno": "Plantilla, colores, tipografía y logo de tu carta.",
  "/panel/qr": "Descarga el QR o imprime la hoja para las mesas.",
  "/panel/idiomas": "Idiomas activos de la carta y estado de las traducciones.",
  "/panel/ajustes": "Nombre, ubicación, dirección de la carta y publicación.",
};

export default async function PanelHomePage({ searchParams }: PageProps<"/panel">) {
  const current = await requireCurrentBusiness("/panel");
  const notice = NOTICE_MESSAGES[firstParam((await searchParams).aviso) ?? ""];
  const { business } = current;
  const publicUrl = getMenuPublicUrl(business.slug);
  const qrSvg = await QRCode.toString(publicUrl, { ...QR_OPTIONS, type: "svg" });
  const qrSrc = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`;
  const shortcuts = navItemsFor(current.isAdmin).filter((item) => item.href !== "/panel");
  const languages = LANGUAGES.filter(
    (lang) => lang.code === BASE_LANGUAGE || business.enabled_languages.includes(lang.code),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Resumen</h1>
        <p className="text-sm text-muted-foreground">
          {current.isAdmin
            ? "Desde aquí gestionas la carta de tu local."
            : "Eres parte del personal: puedes editar la carta y la disponibilidad de los platos."}
        </p>
      </div>

      {notice ? <StatusAlert tone="success">{notice}</StatusAlert> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>
              <h2>Tu carta pública</h2>
            </CardTitle>
            <CardDescription className="font-mono break-all">{publicUrl}</CardDescription>
            <CardAction>
              {business.is_published ? (
                <Badge variant="success">Publicada</Badge>
              ) : (
                <Badge variant="secondary">Oculta</Badge>
              )}
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-6 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG generado en el servidor */}
            <img
              src={qrSrc}
              alt={`Código QR que abre la carta de ${business.name}`}
              width={144}
              height={144}
              className="size-36 shrink-0 self-center rounded-lg border bg-white p-1"
            />
            <div className="flex min-w-0 flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                {business.is_published
                  ? "Cualquiera con el QR o el enlace puede verla."
                  : "Está oculta: nadie puede verla hasta que se vuelva a publicar."}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button asChild>
                  <Link href={publicUrl} target="_blank" rel="noopener">
                    <ExternalLinkIcon aria-hidden="true" />
                    Ver carta<span className="sr-only"> (se abre en una pestaña nueva)</span>
                  </Link>
                </Button>
                <CopyButton value={publicUrl} label="Copiar enlace" />
                <Button asChild variant="outline">
                  <Link href="/panel/qr">
                    <QrCodeIcon aria-hidden="true" />
                    Descargar o imprimir QR
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Idiomas de la carta</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">{languages.length}</CardTitle>
            <CardAction>
              <Badge variant="outline">{languages.length === 1 ? "Activo" : "Activos"}</Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-wrap gap-1.5" aria-label="Idiomas activos">
              {languages.map((lang) => (
                <li key={lang.code}>
                  <Badge variant="secondary">{lang.spanishName}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
          {current.isAdmin ? (
            <CardFooter className="mt-auto">
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href="/panel/idiomas">Gestionar idiomas</Link>
              </Button>
            </CardFooter>
          ) : null}
        </Card>
      </div>

      <section aria-labelledby="accesos" className="flex flex-col gap-3">
        <h2 id="accesos" className="text-lg font-semibold tracking-tight">
          Accesos rápidos
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shortcuts.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="group flex min-h-11 items-center gap-4 rounded-xl border bg-card p-4 text-card-foreground shadow-sm transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-medium">{item.label}</span>
                    <span className="text-sm text-muted-foreground">{SHORTCUT_TEXT[item.href]}</span>
                  </span>
                  <ChevronRightIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
