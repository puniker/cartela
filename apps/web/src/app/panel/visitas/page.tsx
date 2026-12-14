import type { VisitStats } from "@cartela/shared/schemas";
import { ArrowLeftIcon, CalendarClockIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect, unstable_rethrow } from "next/navigation";

import { PanelQrImage, loadPanelQr } from "@/app/panel/_components/panel-qr";
import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import { DailyVisitsChart, DailyVisitsLegend } from "@/components/visits/daily-visits-chart";
import { KpiCard } from "@/components/visits/kpi-card";
import { LanguageBars } from "@/components/visits/language-bars";
import { MonthPicker } from "@/components/visits/month-picker";
import { MonthWithoutVisits } from "@/components/visits/month-without-visits";
import { SourcesChart } from "@/components/visits/sources-chart";
import { VisitsCard, VisitsPrivacyNote } from "@/components/visits/visits-card";
import { VisitsHeatmap } from "@/components/visits/visits-heatmap";
import { VisitsNeverState } from "@/components/visits/visits-never-state";
import { isApiError } from "@/lib/api/server";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { firstParam } from "@/lib/navigation";
import { getMenuPublicUrl, getMenuQrUrl } from "@/lib/qr";
import { getVisitStats } from "@/lib/visits/data";
import { madridMonthKey, parseMonthParam } from "@/lib/visits/format";
import { VISITS_PATH } from "@/lib/visits/routes";
import {
  bestDaySentence,
  buildDailyChart,
  buildHeatmap,
  buildKpis,
  buildLanguages,
  buildMonthNav,
  buildSources,
  createdAgoText,
  currentMonthNotice,
} from "@/lib/visits/view-model";

import { PageHeader } from "../_components/page-header";

export const metadata: Metadata = { title: "Visitas", robots: { index: false } };

export const instant = false;

/** Cifras del mes pedido; un mes futuro (400) o anterior al alta del local vuelve al mes en curso. */
async function loadStats(businessId: string, month: string | null): Promise<VisitStats> {
  let stats: VisitStats;
  try {
    stats = await getVisitStats(businessId, month ?? undefined);
  } catch (error) {
    unstable_rethrow(error);
    if (month && isApiError(error) && error.code === "validation_failed") redirect(VISITS_PATH);
    throw error;
  }
  if (month && month < madridMonthKey(stats.business_created_at)) redirect(VISITS_PATH);
  return stats;
}

/**
 * Visitas de la carta (specs/visitas §7.3; diseño GzYsO en escritorio y u5dFk en móvil): selector
 * de mes (`?mes=YYYY-MM`), aviso del mes en curso, cifras, visitas por día, idioma del móvil,
 * cómo llegan, cuándo la miran y el pie de privacidad. Estados: nunca ha habido visitas (jEmgK),
 * mes sin visitas (vPPum) y carta oculta. Administrador y personal (`visits:read`).
 */
export default async function VisitsPage({ searchParams }: PageProps<"/panel/visitas">) {
  const { business, isAdmin } = await requireCurrentBusiness(VISITS_PATH);
  const month = parseMonthParam(firstParam((await searchParams).mes));
  const stats = await loadStats(business.id, month);

  const nav = buildMonthNav(stats);
  const never = stats.first_visit_at === null;
  const qr = never ? await loadPanelQr(business, getMenuQrUrl(business.slug)) : null;
  const description = "Cuántas veces se abre tu carta. Solo cifras: no sabemos quién la abre.";

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      {/* Móvil (u5dFk): «←» a Más y el título; el selector, debajo a todo el ancho. */}
      <div className="-mt-1 -ml-2 flex items-center gap-1 md:hidden">
        <Button asChild variant="ghost" size="icon" className="text-foreground hover:text-foreground">
          <Link href="/panel/mas" aria-label="Volver a Más">
            <ArrowLeftIcon aria-hidden="true" />
          </Link>
        </Button>
        <h1 className="font-display text-[22px] leading-tight font-bold">Visitas</h1>
      </div>
      <MonthPicker nav={nav} disabled={never} className="md:hidden" />
      <PageHeader
        className="max-md:hidden md:items-start"
        title="Visitas"
        description={description}
        actions={<MonthPicker nav={nav} disabled={never} />}
      />

      {!business.is_published ? (
        <StatusAlert tone="warning">Tu carta está oculta: no se cuentan visitas mientras esté oculta.</StatusAlert>
      ) : null}

      {qr ? (
        <VisitsNeverState
          qr={<PanelQrImage qr={qr} businessName={business.name} className="w-full rounded-none border-0" />}
          createdAgo={createdAgoText(stats.business_created_at, stats.generated_at)}
          publicUrl={getMenuPublicUrl(business.slug)}
        />
      ) : stats.current.total === 0 ? (
        <MonthWithoutVisits nav={nav} isCurrentMonth={stats.is_current_month} />
      ) : (
        <VisitsDashboard stats={stats} enabledLanguages={business.enabled_languages} canEditLanguages={isAdmin} />
      )}

      <VisitsPrivacyNote />
    </div>
  );
}

function VisitsDashboard({
  stats,
  enabledLanguages,
  canEditLanguages,
}: {
  stats: VisitStats;
  enabledLanguages: readonly string[];
  /** `business:update` (administrador): el consejo de idiomas lleva el botón a Carta · Idiomas. */
  canEditLanguages: boolean;
}) {
  const kpis = buildKpis(stats);
  const chart = buildDailyChart(stats);
  const languages = buildLanguages(stats.current, enabledLanguages);
  const sources = buildSources(stats.current);
  const heatmap = buildHeatmap(stats.current);
  const notice = currentMonthNotice(stats);
  const bestSentence = chart.best ? bestDaySentence(chart.best) : "Aún no hay visitas este mes.";

  return (
    <>
      {notice ? (
        <p className="flex items-start gap-3 rounded-md bg-primary-soft px-4 py-3 text-sm leading-5 font-semibold text-on-primary-soft md:items-center">
          <CalendarClockIcon aria-hidden="true" className="size-[18px] shrink-0" />
          {notice}
        </p>
      ) : null}

      <section aria-label="Resumen del mes" className="grid grid-cols-2 gap-2.5 md:gap-4 lg:grid-cols-4">
        <KpiCard label="Visitas" kpi={kpis.visits} mobileDetailStrong />
        <KpiCard label="Media al día" kpi={kpis.average} />
        <KpiCard label="Con el móvil en otro idioma" mobileLabel="En otro idioma" kpi={kpis.otherLanguage} points />
        <KpiCard label="Desde el QR" kpi={kpis.qr} />
      </section>

      <VisitsCard
        id="visitas-por-dia"
        title="Visitas por día"
        description={bestSentence}
        aside={<DailyVisitsLegend chart={chart} isCurrentMonth={stats.is_current_month} />}
      >
        <DailyVisitsChart chart={chart} />
      </VisitsCard>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px]">
        <VisitsCard
          id="visitas-idioma"
          title="Idioma del móvil de quien abre tu carta"
          mobileTitle="Idioma del móvil"
          description="Te dice cuántos visitantes vienen de fuera y qué idiomas te compensa traducir."
          mobileDescription={null}
        >
          <LanguageBars view={languages} canEditLanguages={canEditLanguages} />
        </VisitsCard>

        {/* En móvil (u5dFk) «Cuándo la miran» va antes que «Cómo llegan». */}
        <VisitsCard
          id="visitas-origen"
          title="Cómo llegan"
          description="Desde el QR de las mesas o desde un enlace (Google, Instagram, WhatsApp…)."
          mobileDescription={null}
          className="max-lg:order-1"
        >
          <SourcesChart view={sources} />
        </VisitsCard>

        <VisitsCard
          id="visitas-horas"
          title="Cuándo la miran"
          description="Media de visitas por día de la semana y franja. Útil para saber cuándo tener la carta al día."
          mobileDescription={heatmap.summary}
          className="lg:col-span-2"
        >
          <VisitsHeatmap heatmap={heatmap} />
        </VisitsCard>
      </div>
    </>
  );
}
