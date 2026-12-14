import type { VisitStats } from "@cartela/shared/schemas";
import { ArrowRightIcon, ChevronRightIcon, GlobeIcon } from "lucide-react";
import Link from "next/link";

import { TrendBadge, TrendText } from "@/components/visits/trend-badge";
import { VisitsLineChart } from "@/components/visits/visits-line-chart";
import { VISITS_PATH } from "@/lib/visits/routes";
import { buildHomeVisits } from "@/lib/visits/view-model";
import { cn } from "@/lib/utils";

/*
 * «Visitas a tu carta» de Inicio (specs/visitas §7.2): tarjeta de la columna derecha en tablet y
 * escritorio (diseño dipJ4) y tarjeta pequeña de la rejilla en móvil (CsGdd). Si la API de
 * visitas falla, Inicio no las pinta (`stats === null` lo decide la página).
 */

const EMPTY_TEXT = "Todavía nadie ha abierto tu carta. Pon el QR en las mesas.";

function chartLabel(currentName: string, previousName: string, hasPrevious: boolean): string {
  return hasPrevious
    ? `Visitas por día de ${currentName.toLowerCase()} comparadas con ${previousName.toLowerCase()}.`
    : `Visitas por día de ${currentName.toLowerCase()}.`;
}

export function HomeVisitsCard({ stats }: { stats: VisitStats }) {
  const view = buildHomeVisits(stats);
  const never = stats.first_visit_at === null;
  const hasPrevious = stats.comparison.total > 0;

  return (
    <section aria-labelledby="inicio-visitas" className="flex flex-col gap-3.5 rounded-lg border bg-card p-6 max-md:hidden">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="inicio-visitas" className="font-display text-xl leading-tight font-bold">
          Visitas a tu carta
        </h2>
        <span className="text-[13px] text-muted-foreground">{view.period}</span>
      </div>

      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        <p className="font-display text-[40px] leading-none font-bold tracking-[-1px] tabular-nums">
          {view.total}
          <span className="sr-only"> visitas</span>
        </p>
        {!never && view.change ? (
          <div className="flex flex-col gap-0.5 pb-0.5">
            <TrendBadge change={view.change} />
            <span className="text-xs text-muted-foreground">{view.comparison}</span>
          </div>
        ) : null}
      </div>

      {never ? (
        <p className="text-[15px] text-muted-foreground">{EMPTY_TEXT}</p>
      ) : (
        <>
          <VisitsLineChart
            current={view.current}
            previous={hasPrevious ? view.previous : undefined}
            label={chartLabel(view.currentName, view.previousName, hasPrevious)}
          />
          <ul aria-hidden="true" className="flex gap-4 text-xs text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <span className="h-[3px] w-3.5 rounded-full bg-primary" />
              {view.currentName}
            </li>
            {hasPrevious ? (
              <li className="flex items-center gap-1.5">
                <span className="w-3.5 border-t-2 border-dashed border-border-strong" />
                {view.previousName}
              </li>
            ) : null}
          </ul>
          {view.otherLanguage ? (
            <p className="flex items-center gap-2.5 rounded-[12px] bg-muted px-3 py-2.5 text-sm font-semibold">
              <GlobeIcon aria-hidden="true" className="size-[18px] shrink-0 text-muted-foreground" />
              {view.otherLanguage}
            </p>
          ) : null}
        </>
      )}

      <Link
        href={VISITS_PATH}
        className="-mx-1 flex min-h-11 items-center gap-1.5 self-start rounded-sm px-1 text-[15px] font-bold text-primary hover:underline hover:underline-offset-4"
      >
        Ver estadísticas
        <ArrowRightIcon aria-hidden="true" className="size-4" />
      </Link>
    </section>
  );
}

/** Móvil (CsGdd): la tarjeta entera es un enlace a Visitas. */
export function HomeVisitsTile({ stats, className }: { stats: VisitStats; className?: string }) {
  const view = buildHomeVisits(stats);
  const never = stats.first_visit_at === null;

  return (
    <Link
      href={VISITS_PATH}
      className={cn("flex min-w-0 flex-col gap-1.5 rounded-[16px] border bg-card p-4", className)}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-bold text-muted-foreground">Visitas</span>
        <ChevronRightIcon aria-hidden="true" className="size-[18px] shrink-0 text-foreground" />
      </span>
      <span className="font-display text-[26px] leading-tight font-bold tracking-[-0.6px] tabular-nums">
        {view.total}
        <span className="sr-only"> visitas en {view.currentName.toLowerCase()}</span>
      </span>
      {never ? (
        <span className="text-[13px] text-muted-foreground">{EMPTY_TEXT}</span>
      ) : (
        <>
          <VisitsLineChart
            current={view.current}
            area={false}
            marker={false}
            className="h-7"
          />
          {view.change ? <TrendText change={view.change} suffix={view.comparisonShort} /> : null}
        </>
      )}
    </Link>
  );
}
