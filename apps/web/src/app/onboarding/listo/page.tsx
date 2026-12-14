import { DEFAULT_QR_DESIGN, type QrDesign } from "@cartela/shared/qr";
import {
  CircleCheckIcon,
  DownloadIcon,
  EyeOffIcon,
  LanguagesIcon,
  ListPlusIcon,
  PlusIcon,
  PrinterIcon,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";

import { LogoHorizontal } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getLogoUrl } from "@/lib/api/files";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { getLanguageInfo } from "@/lib/i18n/languages";
import { MENU_LANGUAGES_PATH } from "@/lib/menu-editor/routes";
import { getMenuQrUrl } from "@/lib/qr";
import { getQrDesign } from "@/lib/qr-design/api";
import { qrDownloadHref } from "@/lib/qr-design/download";
import { renderQrSvg } from "@/lib/qr-design/render-svg";

import { initialsLogo } from "../_components/initials";
import { MenuMock } from "../_components/menu-mock";

export const metadata: Metadata = { title: "Tu carta está lista", robots: { index: false } };

export const instant = false;

type NextStep = { href: string; title: string; detail: string; icon: LucideIcon };

/**
 * «Onboarding · Listo»: el local recién creado (el negocio actual), su QR real y los
 * siguientes pasos. Se llega desde el último paso del onboarding.
 */
export default async function OnboardingDonePage() {
  const { business } = await requireCurrentBusiness("/onboarding/listo");
  const logoUrl = getLogoUrl(business.logo_path);

  // El QR con el diseño guardado (el de un local nuevo es el de por defecto), como en la descarga.
  let design: QrDesign = DEFAULT_QR_DESIGN;
  try {
    design = (await getQrDesign(business.id)).design;
  } catch (error) {
    unstable_rethrow(error);
  }
  const qr = renderQrSvg({ url: getMenuQrUrl(business.slug), design, logo: logoUrl ? { href: logoUrl } : null });

  const otherLanguages = business.enabled_languages.filter((code) => code !== "es").map((code) => getLanguageInfo(code).spanishName);
  const steps: NextStep[] = [
    { href: "/panel/carta", title: "Añade tus platos", detail: "Unos 10 minutos por categoría", icon: ListPlusIcon },
    {
      href: MENU_LANGUAGES_PATH,
      title: "Elige los idiomas",
      detail:
        otherLanguages.length === 0
          ? "De momento, solo en castellano"
          : `${otherLanguages.join(", ")} ya ${otherLanguages.length === 1 ? "está activo" : "están activos"}`,
      icon: LanguagesIcon,
    },
    { href: "/panel/qr", title: "Imprime los carteles del QR", detail: "A4, A5, tarjeta de mesa o pegatinas", icon: PrinterIcon },
  ];

  const qrImage = (
    <div role="img" aria-label={`Código QR de la carta de ${business.name}`} className="w-full">
      <div
        aria-hidden="true"
        className="[&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        // SVG generado por `renderQrSvg` (texto escapado, sin ids ni scripts).
        dangerouslySetInnerHTML={{ __html: qr.svg }}
      />
    </div>
  );

  return (
    <div className="flex min-h-svh flex-1 flex-col bg-background">
      <header className="hidden h-[72px] shrink-0 items-center border-b bg-card px-10 lg:flex">
        <LogoHorizontal />
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-10 lg:flex-row lg:gap-12 lg:px-12 lg:py-14 xl:gap-[72px] xl:px-24">
        <main
          id="contenido"
          className="flex w-full flex-1 flex-col items-center gap-5 px-5 pt-8 pb-7 text-center md:max-w-xl lg:max-w-[560px] lg:flex-1 lg:items-start lg:gap-6 lg:px-0 lg:py-0 lg:text-left"
        >
          {/* Móvil: el QR va arriba, grande. */}
          <div className="w-[216px] rounded-[28px] bg-card p-6 shadow-dialog lg:hidden">{qrImage}</div>

          {business.is_published ? (
            <Badge variant="success" className="hidden lg:inline-flex">
              <CircleCheckIcon aria-hidden="true" />
              Carta publicada
            </Badge>
          ) : (
            <Badge variant="warning">
              <EyeOffIcon aria-hidden="true" />
              Carta oculta
            </Badge>
          )}

          <h1 className="font-display text-[28px] leading-[1.1] font-bold text-balance text-foreground lg:text-[52px] lg:leading-[54px] lg:tracking-[-1.4px]">
            ¡{business.name} ya tiene carta!
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground lg:text-lg lg:leading-[27px]">
            {business.is_published ? (
              <>
                <span className="lg:hidden">
                  Tu QR ya funciona. Ahora añade tus platos: puedes empezar por una categoría y seguir mañana.
                </span>
                <span className="hidden lg:inline">
                  Tu QR ya funciona: escanéalo con tu móvil y lo verás. Ahora toca lo importante, los platos. Puedes
                  empezar por una categoría y seguir mañana.
                </span>
              </>
            ) : (
              "Tu carta está oculta: quien escanee el QR verá un aviso. Puedes publicarla en Ajustes del local cuando quieras."
            )}
          </p>

          <ol className="w-full divide-y overflow-hidden rounded-[18px] border bg-card text-left">
            {steps.map((step, index) => (
              <li key={step.href}>
                <Link
                  href={step.href}
                  className="flex min-h-14 items-center gap-3.5 px-4 py-3 outline-offset-[-3px] transition-colors hover:bg-muted lg:min-h-[68px] lg:px-[18px] lg:py-3.5"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[13px] font-extrabold text-on-primary-soft lg:size-8 lg:text-sm"
                  >
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-base font-semibold text-foreground lg:font-bold">{step.title}</span>
                    <span className="hidden text-[13px] text-muted-foreground lg:block">{step.detail}</span>
                  </span>
                  <step.icon aria-hidden="true" className="size-5 shrink-0 text-foreground lg:size-[22px]" />
                </Link>
              </li>
            ))}
          </ol>

          <div className="mt-auto flex w-full flex-col gap-3 pt-4 lg:mt-1 lg:w-auto lg:flex-row lg:pt-0">
            <Button asChild size="lg" className="w-full text-base lg:w-auto">
              <Link href="/panel/carta/platos/nuevo">
                <PlusIcon aria-hidden="true" />
                Añadir mi primer plato
              </Link>
            </Button>
            <Button asChild variant="secondary" size="lg" className="hidden text-base lg:inline-flex">
              <Link href="/panel">Ir al panel</Link>
            </Button>
          </div>
        </main>

        <section
          aria-label="Tu carta y tu QR"
          className="relative hidden h-[640px] w-[min(560px,45vw)] shrink-0 overflow-hidden rounded-[36px] bg-primary-soft lg:block"
        >
          <MenuMock
            name={business.name}
            location={business.location ?? ""}
            logo={logoUrl ? { kind: "image", src: logoUrl } : initialsLogo(business.name, business.primary_color)}
            className="absolute top-10 right-6"
          />
          <div className="absolute bottom-3.5 left-8 flex w-60 flex-col items-center gap-3 rounded-[24px] bg-card p-6 shadow-dialog">
            {qrImage}
            <p className="text-sm font-bold text-foreground">Escanéalo con tu móvil</p>
            <Button asChild variant="ghost" size="sm" className="-mb-2">
              <a href={qrDownloadHref("png")} download>
                <DownloadIcon aria-hidden="true" />
                Descargar QR
              </a>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
