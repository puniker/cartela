import { EyeIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import { NOTICE_MESSAGES } from "@/lib/auth/constants";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { CUSTOMER_PREVIEW_PATH } from "@/lib/design/customer-preview";
import { enabledLanguages } from "@/lib/menu-editor/languages";
import { mapMenuRows } from "@/lib/menu-editor/map-rows";
import { newDishHref } from "@/lib/menu-editor/routes";
import { formatLongDate, greetingFor } from "@/lib/menu-editor/time";
import { getBusinessMenu } from "@/lib/menu/queries";
import { firstParam } from "@/lib/navigation";
import { getMenuPublicUrl, getMenuQrUrl } from "@/lib/qr";
import { getVisitStatsOrNull } from "@/lib/visits/data";

import { BusinessAvatar } from "./_components/business-avatar";
import { HomeMenuCard } from "./_components/home-menu-card";
import { HomeSoldOut } from "./_components/home-sold-out";
import { HomeTranslations, HomeTranslationsTile } from "./_components/home-translations";
import { HomeVisitsCard, HomeVisitsTile } from "./_components/home-visits";
import { PageHeader } from "./_components/page-header";
import { loadPanelQr } from "./_components/panel-qr";

export const metadata: Metadata = { title: "Inicio", robots: { index: false } };

export const instant = false;

/**
 * Inicio del panel (diseño dipJ4 en escritorio y CsGdd en móvil, spec rediseno-v4 D4 y
 * specs/visitas §7.2): saludo con la fecha, «¿Se ha acabado algo?» (agotados y reinicio diario),
 * traducciones pendientes, «Tu carta» y «Visitas a tu carta». En móvil, Visitas y Traducciones
 * van en una rejilla de dos tarjetas pequeñas. Si la API de visitas falla, sin esa tarjeta.
 */
export default async function PanelHomePage({ searchParams }: PageProps<"/panel">) {
  const current = await requireCurrentBusiness("/panel");
  const { business } = current;
  const publicUrl = getMenuPublicUrl(business.slug);
  const [menu, qr, visits, params] = await Promise.all([
    getBusinessMenu(business.id),
    loadPanelQr(business, getMenuQrUrl(business.slug)),
    getVisitStatsOrNull(business.id),
    searchParams,
  ]);
  const notice = NOTICE_MESSAGES[firstParam(params.aviso) ?? ""];
  const categories = mapMenuRows(menu.categories, menu.dishes);
  const dishes = categories.flatMap((c) => c.dishes);
  const firstCategoryId = categories[0]?.id ?? null;
  const languages = enabledLanguages(business.enabled_languages);

  // Hora de la petición (saludo, fecha y «agotado desde las…»), siempre en hora de Madrid.
  await connection();
  const now = new Date();
  const greeting = greetingFor(now);

  return (
    <div className="flex flex-col gap-6">
      {/* Móvil: el local en la cabecera (diseño CsGdd). */}
      <div className="flex items-center gap-3 md:hidden">
        <h1 className="sr-only">{greeting}</h1>
        <BusinessAvatar
          business={{ name: business.name, logoPath: business.logo_path, primaryColor: business.primary_color }}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base font-bold">{business.name}</span>
          <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
            <span
              aria-hidden="true"
              className={business.is_published ? "size-2 rounded-full bg-success" : "size-2 rounded-full bg-control-off"}
            />
            {business.is_published ? "Carta publicada" : "Carta oculta"}
          </span>
        </div>
        <Button asChild variant="neutral" size="icon-lg">
          <Link href={CUSTOMER_PREVIEW_PATH} aria-label="Ver la carta como cliente">
            <EyeIcon aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <PageHeader
        className="max-md:hidden"
        title={greeting}
        description={`${formatLongDate(now)} · ${business.name}`}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href={CUSTOMER_PREVIEW_PATH}>
                <EyeIcon aria-hidden="true" />
                Ver carta<span className="sr-only"> como cliente</span>
              </Link>
            </Button>
            <Button asChild>
              <Link href={firstCategoryId ? newDishHref(firstCategoryId) : "/panel/carta"}>
                <PlusIcon aria-hidden="true" />
                Añadir plato
              </Link>
            </Button>
          </>
        }
      />

      {notice ? <StatusAlert tone="success">{notice}</StatusAlert> : null}

      {/*
        Rejilla de dos columnas desde lg (dipJ4): agotados | Tu carta, y debajo Traducciones |
        Visitas, alineadas por filas. En móvil (CsGdd): agotados, las dos tarjetas pequeñas y la
        dirección de la carta. Los bloques de cada ancho se ocultan con `md:hidden`/`max-md:hidden`
        y no ocupan celda.
      */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:gap-6 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_420px]">
        <HomeSoldOut
          key={business.id}
          businessId={business.id}
          categories={categories}
          dailyResetEnabled={business.daily_reset_enabled}
          now={now.toISOString()}
        />
        <div className="grid grid-cols-2 gap-3 md:hidden">
          {visits ? <HomeVisitsTile stats={visits} /> : null}
          <HomeTranslationsTile dishes={dishes} languages={languages} className={visits ? undefined : "col-span-2"} />
        </div>
        <HomeMenuCard businessName={business.name} publicUrl={publicUrl} isPublished={business.is_published} qr={qr} />
        <HomeTranslations dishes={dishes} languages={languages} />
        {visits ? <HomeVisitsCard stats={visits} /> : null}
      </div>
    </div>
  );
}
