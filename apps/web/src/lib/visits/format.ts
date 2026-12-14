import { VISIT_MONTH_PATTERN, VISIT_TIME_ZONE } from "@cartela/shared/visits";

/*
 * Formato de las cifras y fechas de Visitas (specs/visitas §7.3): números es-ES con separador
 * de miles también en 4 cifras («1.356»), porcentajes enteros con espacio fino no separable
 * («82 %»), meses y días en castellano y zona Europe/Madrid. Módulo puro: sin depender de la
 * zona horaria ni del ICU del servidor para los nombres.
 */

/** Espacio no separable entre la cifra y «%» (no parte la línea). */
export const NBSP = "\u00a0";
/** Signo menos tipográfico (el diseño usa «−14 %»). */
export const MINUS = "\u2212";

const countFormatter = new Intl.NumberFormat("es-ES", { useGrouping: true, maximumFractionDigits: 0 });
const decimalFormatter = new Intl.NumberFormat("es-ES", { useGrouping: true, maximumFractionDigits: 1 });

/** «1.356» (es-ES agrupa solo desde 5 cifras por defecto; aquí siempre). */
export function formatCount(value: number): string {
  return countFormatter.format(value);
}

/** Media: con un decimal por debajo de 10 («0,5», «7,3»), entera a partir de ahí («123»). */
export function formatAverage(value: number): string {
  return value < 10 ? decimalFormatter.format(value) : countFormatter.format(Math.round(value));
}

/** «82 %» (entero). Con algo de visitas pero menos del 0,5 %: «<1 %». */
export function formatPercent(value: number, hasVisits = value > 0): string {
  const rounded = Math.round(value);
  if (rounded === 0 && hasVisits) return `<1${NBSP}%`;
  return `${rounded}${NBSP}%`;
}

function signed(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `${MINUS}${Math.abs(value)}`;
  return "0";
}

/** «+18 %», «−14 %», «0 %». */
export function formatSignedPercent(value: number): string {
  return `${signed(value)}${NBSP}%`;
}

/** «+6 pts», «−3 pts», «0 pts» (diferencia de puntos porcentuales). */
export function formatPoints(value: number): string {
  return `${signed(value)}${NBSP}pts`;
}

// -----------------------------------------------------------------------------
// Fechas (claves `YYYY-MM-DD` y `YYYY-MM` de Madrid, sin horas: inmunes al cambio de hora)
// -----------------------------------------------------------------------------

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"] as const;

/** Índice ISO − 1 (0 = lunes … 6 = domingo). */
export const WEEKDAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"] as const;
export const WEEKDAYS_SHORT = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"] as const;
export const WEEKDAYS_LETTER = ["L", "M", "X", "J", "V", "S", "D"] as const;

export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("es-ES") + text.slice(1);
}

type DateParts = { year: number; month: number; day: number };

/** `2026-12-06` → `{ year: 2026, month: 12, day: 6 }`. */
export function parseDateKey(key: string): DateParts {
  const [year = 1970, month = 1, day = 1] = key.split("-").map(Number);
  return { year, month, day };
}

/** Día de la semana ISO (1 = lunes … 7 = domingo) de una fecha `YYYY-MM-DD`. */
export function isoWeekday(key: string): number {
  const { year, month, day } = parseDateKey(key);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

/** Días naturales entre dos fechas `YYYY-MM-DD` (`to` − `from`). */
export function daysBetween(from: string, to: string): number {
  const a = parseDateKey(from);
  const b = parseDateKey(to);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
}

/** Nombre del mes en minúsculas: «diciembre». `month` de 1 a 12. */
export function monthName(month: number): string {
  return MONTHS[month - 1] ?? "";
}

export function monthShortName(month: number): string {
  return MONTHS_SHORT[month - 1] ?? "";
}

/** `2026-12` → «Diciembre 2026». */
export function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split("-").map(Number) as [number, number];
  return `${capitalize(monthName(month))} ${year}`;
}

/** Nombre del mes de una fecha o clave: `2026-11-01` / `2026-11` → «noviembre». */
export function monthNameOf(key: string): string {
  return monthName(parseDateKey(key).month);
}

/**
 * Rango de días de un mismo mes: «1–11 de noviembre» (`short`: «1–11 nov»). Un solo día:
 * «1 de noviembre» / «1 nov».
 */
export function formatDayRange(from: string, to: string, short = false): string {
  const a = parseDateKey(from);
  const b = parseDateKey(to);
  const days = a.day === b.day ? `${a.day}` : `${a.day}–${b.day}`;
  return short ? `${days} ${monthShortName(b.month)}` : `${days} de ${monthName(b.month)}`;
}

const madridDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: VISIT_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const madridTime = new Intl.DateTimeFormat("es-ES", {
  timeZone: VISIT_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Fecha de Madrid `YYYY-MM-DD` de un instante ISO. */
export function madridDateKey(iso: string | Date): string {
  return madridDay.format(typeof iso === "string" ? new Date(iso) : iso);
}

/** Mes de Madrid `YYYY-MM` de un instante ISO. */
export function madridMonthKey(iso: string | Date): string {
  return madridDateKey(iso).slice(0, 7);
}

/** «a las 17:40» / «a la 1:05» (hora de Madrid). */
export function formatAtTime(iso: string): string {
  const parts = madridTime.formatToParts(new Date(iso));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hour === 1 ? "a la" : "a las"} ${hour}:${minute}`;
}

/** `?mes=` válido (`YYYY-MM`) o `null`. */
export function parseMonthParam(value: string | undefined | null): string | null {
  return value && VISIT_MONTH_PATTERN.test(value) ? value : null;
}

/** Suma `delta` meses a `YYYY-MM`. */
export function shiftMonth(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split("-").map(Number) as [number, number];
  const index = year * 12 + (month - 1) + delta;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

/** Meses de `first` a `last` (ambos incluidos), del más reciente al más antiguo. */
export function monthsBetween(first: string, last: string): string[] {
  const months: string[] = [];
  for (let key = last; key >= first && months.length < 240; key = shiftMonth(key, -1)) months.push(key);
  return months;
}
