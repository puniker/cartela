import { DAILY_RESET_HOUR, DAILY_RESET_TIME_ZONE } from "@cartela/shared";

/**
 * Reinicio diario de agotados (spec rediseño v4, D4): cada día, a partir de las 06:00 de
 * Europe/Madrid, los platos agotados de los negocios con `daily_reset_enabled` vuelven a
 * estar disponibles. Sin dependencias: la zona horaria se resuelve con `Intl`.
 *
 * - **Día de reinicio** (`day`): fecha local de Madrid (`YYYY-MM-DD`) del último corte de las
 *   06:00 ya pasado. Antes de las 06:00 locales es el día anterior. Se guarda en
 *   `last_daily_reset_on`: un día solo se aplica una vez (idempotente y seguro ante
 *   reinicios del proceso: si la API estaba parada a las 06:00, se aplica al arrancar).
 * - **Corte** (`boundary`): ese instante de las 06:00 en UTC. Solo vuelven los platos
 *   agotados ANTES del corte; los marcados después siguen agotados hasta el día siguiente.
 */
export type DailyResetWindow = { day: string; boundary: Date };

type LocalDateTime = { year: number; month: number; day: number; hour: number; minute: number; second: number };

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Fecha y hora locales de un instante en una zona horaria IANA. */
export function localDateTime(instant: Date, timeZone: string): LocalDateTime {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 0,
    day: parts.day ?? 0,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  };
}

/** Desfase (ms) de la zona respecto a UTC en ese instante (Madrid: +1 h en invierno, +2 h en verano). */
function offsetMs(instant: Date, timeZone: string): number {
  const local = localDateTime(instant, timeZone);
  const asUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Instante UTC de una hora local en punto (las 06:00 nunca caen en un cambio de hora en Madrid). */
function zonedTimeToUtc(year: number, month: number, day: number, hour: number, timeZone: string): Date {
  const naive = Date.UTC(year, month - 1, day, hour);
  const first = naive - offsetMs(new Date(naive), timeZone);
  const second = naive - offsetMs(new Date(first), timeZone);
  return new Date(second);
}

function isoDate(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toISOString().slice(0, 10);
}

/** Día de reinicio vigente en `now` y su corte en UTC. */
export function dailyResetWindow(
  now: Date,
  options: { timeZone?: string; hour?: number } = {},
): DailyResetWindow {
  const timeZone = options.timeZone ?? DAILY_RESET_TIME_ZONE;
  const hour = options.hour ?? DAILY_RESET_HOUR;
  const local = localDateTime(now, timeZone);
  const dayOffset = local.hour >= hour ? 0 : -1;
  const day = isoDate(local.year, local.month, local.day + dayOffset);
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return { day, boundary: zonedTimeToUtc(y, m, d, hour, timeZone) };
}
