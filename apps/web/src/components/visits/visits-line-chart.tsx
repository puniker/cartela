import { cn } from "@/lib/utils";

/*
 * Minigráfico de líneas de Inicio (diseño dipJ4 «Mini gráfica» y CsGdd), en SVG renderizado en
 * el servidor. Mes actual en `primary` (con área en `primary-soft` y punto en el último día) y,
 * si se pasa, el mes anterior discontinuo. El SVG se estira al ancho de la tarjeta
 * (`preserveAspectRatio="none"`) con trazos de grosor fijo (`vector-effect`); el punto es HTML
 * para que no se deforme.
 */

const WIDTH = 100;
const HEIGHT = 64;
const PAD_TOP = 6;
const PAD_BOTTOM = 3;

function toPoints(values: readonly number[], slots: number, max: number): [number, number][] {
  return values.map((value, i) => {
    const x = slots <= 1 ? WIDTH / 2 : (i / (slots - 1)) * WIDTH;
    const y = HEIGHT - PAD_BOTTOM - (max > 0 ? (value / max) * (HEIGHT - PAD_TOP - PAD_BOTTOM) : 0);
    return [x, y];
  });
}

function path(points: readonly [number, number][]): string {
  return points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
}

export function VisitsLineChart({
  current,
  previous,
  label,
  area = true,
  marker = true,
  className,
}: {
  current: readonly number[];
  previous?: readonly number[];
  /** Nombre accesible del gráfico; sin él es decorativo (p. ej. dentro de un enlace). */
  label?: string;
  area?: boolean;
  /** Punto en el último valor del mes actual («hoy»). */
  marker?: boolean;
  className?: string;
}) {
  const slots = Math.max(current.length, previous?.length ?? 0, 1);
  const max = Math.max(0, ...current, ...(previous ?? []));
  const currentPoints = toPoints(current, slots, max);
  const previousPoints = previous ? toPoints(previous, slots, max) : [];
  const last = currentPoints.at(-1);
  const line = path(currentPoints);

  return (
    <div
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={cn("relative h-16 w-full", className)}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        {area && currentPoints.length > 1 ? (
          <path
            d={`${line} L${currentPoints.at(-1)![0].toFixed(2)} ${HEIGHT} L${currentPoints[0]![0].toFixed(2)} ${HEIGHT} Z`}
            className="fill-primary-soft"
          />
        ) : null}
        {previousPoints.length > 1 ? (
          <path
            d={path(previousPoints)}
            fill="none"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-border-strong"
          />
        ) : null}
        {currentPoints.length > 1 ? (
          <path
            d={line}
            fill="none"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-primary"
          />
        ) : null}
      </svg>
      {marker && last ? (
        <span
          aria-hidden="true"
          className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-primary bg-card"
          style={{ left: `${(last[0] / WIDTH) * 100}%`, top: `${(last[1] / HEIGHT) * 100}%` }}
        />
      ) : null}
    </div>
  );
}
