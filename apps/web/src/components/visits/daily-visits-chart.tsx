import { formatCount } from "@/lib/visits/format";
import type { DailyChart } from "@/lib/visits/view-model";
import { cn } from "@/lib/utils";

import { BarKeyboardNav } from "./bar-keyboard-nav";

/*
 * «Visitas por día» (diseño GzYsO y u5dFk): una barra por día del mes en `primary`, hoy «en
 * curso» con borde discontinuo, los días que faltan vacíos y el mes anterior como línea
 * discontinua. Se pinta en el servidor (HTML para barras y textos, SVG para la línea).
 *
 * Accesibilidad: cada día pasado es una barra enfocable (`role="img"` con nombre completo) y el
 * grupo se recorre con ←/→ con un solo punto de tabulación (`BarKeyboardNav`). El tooltip
 * («Sáb 6 · 214») sale al pasar el ratón, al tocar o con el foco; sin interacción se ve el del
 * mejor día, como en el diseño.
 */

const TOOLTIP =
  "pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 rounded-sm bg-foreground px-2 py-1 text-[11px] font-bold whitespace-nowrap text-background md:text-xs";

/** Ocultar el tooltip por defecto mientras se mira otra barra. */
const HIDE_WHILE_INTERACTING =
  "[[data-chart]:has([data-bar]:hover)_&]:hidden [[data-chart]:has([data-bar]:focus)_&]:hidden";

function percent(value: number, max: number): string {
  return `${Math.min(100, (value / max) * 100)}%`;
}

function previousPath(values: readonly (number | null)[], max: number): string {
  let d = "";
  let pen = false;
  values.forEach((value, i) => {
    if (value === null) {
      pen = false;
      return;
    }
    const x = (i + 0.5).toFixed(2);
    const y = (100 - Math.min(100, (value / max) * 100)).toFixed(2);
    d += `${pen ? "L" : "M"}${x} ${y} `;
    pen = true;
  });
  return d.trim();
}

export function DailyVisitsChart({ chart, className }: { chart: DailyChart; className?: string }) {
  const days = chart.bars.length;
  const hasPrevious = chart.previous.some((v) => (v ?? 0) > 0);
  const focusDay =
    chart.bars.find((b) => b.state === "today")?.day ??
    chart.bars.filter((b) => b.state === "past").at(-1)?.day ??
    null;
  const bestBar = chart.best ? chart.bars.find((b) => b.isBest) : undefined;
  const column = (day: number) => ({ left: `${((day - 1) / days) * 100}%`, width: `${100 / days}%` });

  return (
    <div data-chart className={cn("flex flex-col gap-2", className)}>
      <div className="relative mt-7 h-[128px] md:ml-10 md:h-[192px]">
        {/* Guías: base y valores redondos. */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 border-t border-border-strong" />
        {chart.ticks.map((tick) => (
          <div key={tick} aria-hidden="true" className="absolute inset-x-0 border-t" style={{ bottom: percent(tick, chart.scaleMax) }}>
            <span className="absolute top-0 left-0 -translate-y-1/2 rounded-xs bg-card px-1 text-[11px] text-muted-foreground tabular-nums md:-left-10 md:w-8 md:px-0 md:text-right md:text-xs">
              {formatCount(tick)}
            </span>
          </div>
        ))}
        <span aria-hidden="true" className="absolute bottom-0 -left-10 hidden w-8 translate-y-1/2 text-right text-xs text-muted-foreground md:block">
          0
        </span>

        {hasPrevious ? (
          <svg
            aria-hidden="true"
            focusable="false"
            viewBox={`0 0 ${days} 100`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 z-[1] size-full overflow-visible"
          >
            <path
              d={previousPath(chart.previous, chart.scaleMax)}
              fill="none"
              strokeWidth={1.25}
              strokeDasharray="4 4"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-muted-foreground"
            />
          </svg>
        ) : null}

        <BarKeyboardNav
          label={`Visitas por día de ${chart.currentMonthName}. Usa las flechas izquierda y derecha para recorrer los días.`}
          className="absolute inset-0"
        >
          {chart.bars.map((bar) => {
            const style = column(bar.day);
            if (bar.state === "future") {
              return (
                <div key={bar.day} aria-hidden="true" className="absolute bottom-0 flex h-full items-end justify-center" style={style}>
                  <span className="mb-px h-[3px] w-[60%] max-w-[19px] rounded-full bg-muted" />
                </div>
              );
            }
            const visits = bar.visits ?? 0;
            return (
              <div
                key={bar.day}
                data-bar
                role="img"
                aria-label={bar.label}
                tabIndex={bar.day === focusDay ? 0 : -1}
                className="group/bar absolute bottom-0 flex h-full cursor-default items-end justify-center rounded-xs outline-offset-0"
                style={style}
              >
                <span
                  className={cn(
                    "w-[60%] max-w-[19px] rounded-[2px] md:rounded-[4px]",
                    bar.state === "today"
                      ? "border-[1.5px] border-dashed border-primary bg-primary-soft"
                      : bar.isBest
                        ? "bg-primary"
                        : "bg-primary max-md:bg-primary/55",
                    "group-hover/bar:bg-primary-hover group-focus/bar:bg-primary-hover",
                  )}
                  style={{ height: visits > 0 ? `max(2px, ${bar.height}%)` : bar.state === "today" ? "8px" : "0" }}
                />
                <span className={cn(TOOLTIP, "hidden group-hover/bar:block group-focus/bar:block")} style={{ bottom: `calc(${Math.min(bar.height, 100)}% + 6px)` }}>
                  {bar.tooltip}
                </span>
              </div>
            );
          })}
        </BarKeyboardNav>

        {/* Sin interacción, el tooltip del mejor día (como en el diseño). */}
        {bestBar ? (
          <div aria-hidden="true" className={cn("pointer-events-none absolute bottom-0 h-full", HIDE_WHILE_INTERACTING)} style={column(bestBar.day)}>
            <span className={TOOLTIP} style={{ bottom: `calc(${Math.min(bestBar.height, 100)}% + 6px)` }}>
              {bestBar.tooltip}
            </span>
          </div>
        ) : null}
      </div>

      {/* Eje de días. */}
      <div aria-hidden="true" className="relative h-4 text-[11px] text-muted-foreground tabular-nums md:ml-10 md:text-xs">
        {chart.axis.map((label) => (
          <span
            key={label.day}
            className={cn(
              "absolute top-0 -translate-x-1/2 whitespace-nowrap",
              !label.mobile && "max-md:hidden",
              !label.desktop && "md:hidden",
              label.emphasis === "today" && "font-bold text-primary",
              label.emphasis === "best" && "md:font-bold",
            )}
            style={{ left: `${((label.day - 0.5) / days) * 100}%` }}
          >
            {label.text}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Leyenda (escritorio): mes actual, hoy en curso y mes anterior. */
export function DailyVisitsLegend({ chart, isCurrentMonth }: { chart: DailyChart; isCurrentMonth: boolean }) {
  const hasPrevious = chart.previous.some((v) => (v ?? 0) > 0);
  const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  return (
    <ul aria-hidden="true" className="flex flex-wrap items-center gap-x-[18px] gap-y-1 text-[13px] text-muted-foreground max-md:hidden">
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-[3px] bg-primary" />
        {capital(chart.currentMonthName)}
      </li>
      {isCurrentMonth ? (
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-[3px] border-[1.5px] border-dashed border-primary bg-primary-soft" />
          Hoy, en curso
        </li>
      ) : null}
      {hasPrevious ? (
        <li className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-muted-foreground" />
          {capital(chart.previousMonthName)}
        </li>
      ) : null}
    </ul>
  );
}
