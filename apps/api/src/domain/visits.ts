import { VISIT_TIME_ZONE, type VisitSource } from "@cartela/shared";

import { localDateTime } from "./daily-reset";

/**
 * Visitas de la carta (specs/visitas/spec.md). Una visita es un evento suelto con la fecha,
 * hora y día de la semana locales de Madrid calculados con el reloj de la API (nunca el del
 * cliente). Sin datos del visitante: ni IP, ni user agent, ni identificador.
 */
export type MenuVisit = {
  /** ISO-8601 UTC. */
  visitedAt: string;
  /** `YYYY-MM-DD` en Europe/Madrid. */
  localDate: string;
  /** 0–23 en Europe/Madrid. */
  localHour: number;
  /** ISO: 1 = lunes … 7 = domingo. */
  localWeekday: number;
  /** Subetiqueta primaria del idioma del móvil (`es`, `en`…); `null` = desconocido. */
  deviceLanguage: string | null;
  source: VisitSource;
};

/** Rango de fechas locales, ambos extremos incluidos (`YYYY-MM-DD`). */
export type DateRange = { from: string; to: string };

/** Mes del calendario (`month` 1–12). */
export type CalendarMonth = { year: number; month: number };

export type LocalVisitTime = { date: string; hour: number; weekday: number; month: CalendarMonth; day: number };

function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

export function formatMonth({ year, month }: CalendarMonth): string {
  return `${pad(year, 4)}-${pad(month, 2)}`;
}

export function formatDate({ year, month }: CalendarMonth, day: number): string {
  return `${formatMonth({ year, month })}-${pad(day, 2)}`;
}

/** `YYYY-MM` (ya validado con `VISIT_MONTH_PATTERN`). */
export function parseMonth(value: string): CalendarMonth {
  const [year, month] = value.split("-").map(Number) as [number, number];
  return { year, month };
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth({ year, month }: CalendarMonth): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function previousMonth({ year, month }: CalendarMonth): CalendarMonth {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

/** Negativo si `a` es anterior a `b`, 0 si es el mismo mes, positivo si es posterior. */
export function compareMonths(a: CalendarMonth, b: CalendarMonth): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}

/** Día de la semana ISO (1 = lunes … 7 = domingo) de una fecha del calendario. */
function isoWeekday(year: number, month: number, day: number): number {
  const date = new Date(Date.UTC(2000, month - 1, day));
  date.setUTCFullYear(year);
  return date.getUTCDay() === 0 ? 7 : date.getUTCDay();
}

/**
 * Fecha, hora y día de la semana locales de un instante en Madrid (o la zona indicada). La
 * zona la resuelve `Intl`, así que los cambios de hora salen bien: la hora local es la del
 * reloj de pared (el último domingo de marzo no hay 02:xx; el de octubre hay dos 02:xx).
 */
export function visitLocalTime(instant: Date, timeZone: string = VISIT_TIME_ZONE): LocalVisitTime {
  const local = localDateTime(instant, timeZone);
  const month = { year: local.year, month: local.month };
  return {
    date: formatDate(month, local.day),
    hour: local.hour,
    weekday: isoWeekday(local.year, local.month, local.day),
    month,
    day: local.day,
  };
}

/** Periodos de las estadísticas de un mes (spec §6.3). */
export type VisitStatsPeriods = {
  isCurrentMonth: boolean;
  daysInMonth: number;
  /** Mes en curso: del día 1 a hoy; mes pasado: el mes entero. */
  current: DateRange;
  /**
   * Mes anterior: si `current` es el mes en curso, del día 1 al mismo número de día (limitado
   * al último día de ese mes); si no, el mes anterior entero.
   */
  comparison: DateRange;
  /** Mes anterior entero. */
  previousMonth: DateRange;
};

/**
 * Periodos de `month` vistos desde `today` (fecha local de Madrid). `null` si `month` es
 * posterior al mes en curso.
 */
export function visitStatsPeriods(
  month: CalendarMonth,
  today: { month: CalendarMonth; day: number },
): VisitStatsPeriods | null {
  const order = compareMonths(month, today.month);
  if (order > 0) return null;

  const isCurrentMonth = order === 0;
  const days = daysInMonth(month);
  const previous = previousMonth(month);
  const previousDays = daysInMonth(previous);
  const previousMonthRange = { from: formatDate(previous, 1), to: formatDate(previous, previousDays) };

  return {
    isCurrentMonth,
    daysInMonth: days,
    current: { from: formatDate(month, 1), to: formatDate(month, isCurrentMonth ? today.day : days) },
    comparison: isCurrentMonth
      ? { from: formatDate(previous, 1), to: formatDate(previous, Math.min(today.day, previousDays)) }
      : previousMonthRange,
    previousMonth: previousMonthRange,
  };
}

/** Fechas de un rango (incluido) en orden. Los rangos de las estadísticas no pasan de un mes. */
export function datesInRange({ from, to }: DateRange): string[] {
  const [year, month, firstDay] = from.split("-").map(Number) as [number, number, number];
  const lastDay = Number(to.slice(8, 10));
  const calendarMonth = { year, month };
  const dates: string[] = [];
  for (let day = firstDay; day <= lastDay; day += 1) dates.push(formatDate(calendarMonth, day));
  return dates;
}

/** Serie diaria densa: un elemento por día del rango, con ceros donde no hay visitas. */
export function denseDaily(
  range: DateRange,
  counts: ReadonlyArray<{ date: string; visits: number }>,
): Array<{ date: string; visits: number }> {
  const byDate = new Map(counts.map((entry) => [entry.date, entry.visits]));
  return datesInRange(range).map((date) => ({ date, visits: byDate.get(date) ?? 0 }));
}
