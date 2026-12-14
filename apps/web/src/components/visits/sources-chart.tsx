import type { SourcesView } from "@/lib/visits/view-model";

/*
 * «Cómo llegan» (diseño GzYsO: donut; móvil u5dFk: barra apilada). QR de las mesas en `primary`
 * y enlace directo en `brand-accent`. El gráfico es decorativo: la leyenda lleva las cifras.
 */

const SIZE = 160;
const STROKE = 22;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function Legend({ view }: { view: SourcesView }) {
  return (
    <dl className="flex flex-col gap-3 text-sm md:text-[15px]">
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px] bg-primary md:size-3" />
        <dt className="min-w-0 flex-1">QR de las mesas</dt>
        <dd className="font-bold tabular-nums">{view.qrText}</dd>
      </div>
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px] bg-brand-accent md:size-3" />
        <dt className="min-w-0 flex-1">Enlace directo</dt>
        <dd className="font-bold tabular-nums">{view.linkText}</dd>
      </div>
    </dl>
  );
}

export function SourcesChart({ view }: { view: SourcesView | null }) {
  if (!view) return <p className="text-[15px] text-muted-foreground">Aún no hay visitas este mes.</p>;
  const qrLength = (view.qrPercent / 100) * CIRCUMFERENCE;

  return (
    <>
      {/* Móvil: barra apilada. */}
      <div aria-hidden="true" className="flex h-3.5 w-full overflow-hidden rounded-full bg-brand-accent md:hidden">
        <span className="h-full bg-primary" style={{ width: `${view.qrPercent}%` }} />
      </div>

      {/* Tablet y escritorio: donut con el % del QR en el centro. */}
      <div className="relative size-40 self-start max-md:hidden">
        <svg aria-hidden="true" focusable="false" viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full -rotate-90">
          <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-brand-accent" />
          {view.qr > 0 ? (
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              strokeDasharray={`${qrLength} ${CIRCUMFERENCE}`}
              className="stroke-primary"
            />
          ) : null}
        </svg>
        <p className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-[30px] leading-none font-bold tabular-nums">{view.qrPercentText}</span>
          <span className="text-[13px] text-muted-foreground">desde el QR</span>
        </p>
      </div>

      <Legend view={view} />
    </>
  );
}
