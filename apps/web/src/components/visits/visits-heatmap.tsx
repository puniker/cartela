import { DAY_BANDS, type Heatmap } from "@/lib/visits/view-model";
import { cn } from "@/lib/utils";

/*
 * «Cuándo la miran» (diseño GzYsO; móvil u5dFk): tabla lunes–domingo × franjas con la media de
 * visitas por día de la semana, en 4 tonos de `primary` sobre `muted`. Es una tabla de verdad
 * (cabeceras de fila y columna) y cada celda lleva su cifra en texto para lectores de pantalla
 * («Sábado, mediodía: 34 visitas de media»).
 */

const LEVELS = ["bg-muted", "bg-primary/20", "bg-primary/40", "bg-primary/70", "bg-primary"] as const;

export function VisitsHeatmap({ heatmap }: { heatmap: Heatmap }) {
  return (
    <>
      <table className="w-full table-fixed border-separate border-spacing-1 md:border-spacing-1.5">
        <caption className="sr-only">Media de visitas por día de la semana y franja horaria</caption>
        <colgroup>
          <col className="w-5 md:w-11" />
          <col />
          <col />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <td />
            {DAY_BANDS.map((band) => (
              <th key={band.id} scope="col" className="pb-1 text-center text-[11px] font-semibold text-muted-foreground md:text-xs">
                <span className="md:hidden" aria-hidden="true">
                  {band.short}
                </span>
                <span className="max-md:sr-only">{band.label}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {heatmap.rows.map((row) => (
            <tr key={row.weekday}>
              <th scope="row" className="text-left text-xs font-bold text-muted-foreground md:text-[13px] md:font-semibold">
                <span aria-hidden="true" className="md:hidden">
                  {row.letter}
                </span>
                <span aria-hidden="true" className="max-md:hidden">
                  {row.short}
                </span>
                <span className="sr-only">{row.name}</span>
              </th>
              {row.cells.map((cell, i) => (
                <td key={DAY_BANDS[i]!.id} title={cell.label} className="p-0">
                  <span className={cn("block h-[26px] rounded-sm md:h-[30px]", LEVELS[cell.level])} />
                  <span className="sr-only">{cell.label}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {heatmap.summary ? <p className="text-sm font-semibold max-md:hidden">{heatmap.summary}</p> : <span />}
        <div aria-hidden="true" className="flex items-center gap-1 text-xs text-muted-foreground">
          Menos
          {LEVELS.slice(1).map((level) => (
            <span key={level} className={cn("size-3.5 rounded-xs", level)} />
          ))}
          Más
        </div>
      </div>
    </>
  );
}
