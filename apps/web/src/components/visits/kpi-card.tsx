import type { Kpi } from "@/lib/visits/view-model";
import { cn } from "@/lib/utils";

import { TrendBadge } from "./trend-badge";

/**
 * Cifra de Visitas (diseño GzYsO «Cifra …»; móvil u5dFk, rejilla 2 × 2). En móvil la variación
 * no va en insignia: la línea de debajo es `mobileDetail` (p. ej. «−14 % vs. octubre», en negrita
 * si es la de Visitas).
 */
export function KpiCard({
  label,
  mobileLabel,
  kpi,
  points = false,
  mobileDetailStrong = false,
}: {
  label: string;
  mobileLabel?: string;
  kpi: Kpi;
  /** La variación son puntos porcentuales (insignia azul). */
  points?: boolean;
  mobileDetailStrong?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-[16px] border bg-card p-3.5 md:gap-2 md:rounded-[18px] md:p-5">
      <h3 className="text-[13px] font-semibold text-muted-foreground md:text-sm">
        {mobileLabel ? (
          <>
            <span className="md:hidden">{mobileLabel}</span>
            <span className="max-md:hidden">{label}</span>
          </>
        ) : (
          label
        )}
      </h3>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <p className="font-display text-[28px] leading-tight font-bold tracking-[-0.6px] tabular-nums md:text-[34px] md:tracking-[-0.8px]">
          {kpi.value}
        </p>
        {kpi.change ? <TrendBadge change={kpi.change} points={points} className="max-md:hidden" /> : null}
      </div>
      <p className="text-[13px] text-muted-foreground max-md:hidden">{kpi.detail}</p>
      <p
        className={cn(
          "text-xs md:hidden",
          mobileDetailStrong ? "font-bold text-foreground" : "text-muted-foreground",
        )}
      >
        {kpi.mobileDetail ?? kpi.detail}
      </p>
    </div>
  );
}
