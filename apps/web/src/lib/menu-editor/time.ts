import { DAILY_RESET_TIME_ZONE } from "@cartela/shared/business";

/*
 * Fechas y horas del panel en la hora de Madrid (la del local y la del reinicio diario), sin
 * depender de la zona horaria del servidor ni del navegador. Funciones puras: `now` se pasa
 * siempre desde fuera para que servidor y cliente pinten lo mismo.
 */

const TIME_ZONE = DAILY_RESET_TIME_ZONE;

const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timePartsFormatter = new Intl.DateTimeFormat("es-ES", {
  timeZone: TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

const shortDateFormatter = new Intl.DateTimeFormat("es-ES", { timeZone: TIME_ZONE, day: "numeric", month: "short" });

const longDateFormatter = new Intl.DateTimeFormat("es-ES", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});

function toDate(value: string | Date): Date | null {
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Día natural en Madrid como `AAAA-MM-DD`. */
export function madridDayKey(date: Date): string {
  return dayKeyFormatter.format(date);
}

/** Día anterior a `key` (`AAAA-MM-DD`), con aritmética de calendario (sin horas: inmune al cambio de hora). */
function previousDayKey(key: string): string {
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** Hora y minutos en Madrid: `{ hour: 14, text: "14:10" }`. */
function madridTime(date: Date): { hour: number; text: string } {
  const parts = timePartsFormatter.formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return { hour, text: `${hour}:${minute}` };
}

/** Hora en Madrid (0–23). */
export function madridHour(now: Date): number {
  return madridTime(now).hour;
}

/**
 * Desde cuándo está agotado un plato, en la hora de Madrid:
 * - hoy → «desde las 14:10» («desde la 1:05» a la una),
 * - ayer → «desde ayer»,
 * - antes → «desde el 9 dic».
 * `null` si no hay fecha o no es válida.
 */
export function formatSoldOutSince(soldOutAt: string | null | undefined, now: Date): string | null {
  if (!soldOutAt) return null;
  const date = toDate(soldOutAt);
  if (!date) return null;
  const day = madridDayKey(date);
  const today = madridDayKey(now);
  if (day === today || date.getTime() > now.getTime()) {
    const { hour, text } = madridTime(date);
    return `${hour === 1 ? "desde la" : "desde las"} ${text}`;
  }
  if (day === previousDayKey(today)) return "desde ayer";
  return `desde el ${shortDateFormatter.format(date).replace(/\.$/, "")}`;
}

/** Primera letra en mayúscula («Desde las 14:10»). */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("es-ES") + text.slice(1);
}

/** Saludo según la hora de Madrid: días (6–13 h), tardes (14–20 h) y noches. */
export function greetingFor(now: Date): string {
  const hour = madridHour(now);
  if (hour >= 6 && hour < 14) return "Buenos días";
  if (hour >= 14 && hour < 21) return "Buenas tardes";
  return "Buenas noches";
}

/** Fecha larga en Madrid: «Viernes 11 de diciembre». */
export function formatLongDate(now: Date): string {
  const parts = longDateFormatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${capitalize(get("weekday"))} ${get("day")} de ${get("month")}`;
}
