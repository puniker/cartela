import { z } from "zod";

import {
  VISIT_MIN_MONTH,
  VISIT_MONTH_PATTERN,
  VISIT_SOURCES,
  VISIT_TIME_ZONE,
  normalizeDeviceLanguage,
} from "../visits";

// -----------------------------------------------------------------------------
// Requests
// -----------------------------------------------------------------------------

/**
 * `POST /v1/public/menus/:slug/visits` (internal key, sin sesión): una apertura de la carta
 * pública. `device_language` es `navigator.language`; se normaliza a su subetiqueta primaria
 * (`en-GB` → `en`) y si no es un idioma de 2–3 letras queda `null` (no es un error).
 * No se guarda nada más del visitante (ni IP, ni user agent).
 */
export const recordMenuVisitSchema = z.object({
  source: z.enum(VISIT_SOURCES, { error: "validation_failed" }),
  device_language: z
    .string({ error: "validation_failed" })
    .nullish()
    .transform((value) => normalizeDeviceLanguage(value)),
});
export type RecordMenuVisitRequest = z.input<typeof recordMenuVisitSchema>;

/**
 * `GET /v1/businesses/:businessId/visits?month=YYYY-MM`. Sin `month`, el mes en curso en
 * Madrid. Desde `VISIT_MIN_MONTH` (`2000-01`; `YYYY-MM` se compara como texto). Un mes futuro
 * lo rechaza la API (`validation_failed` en `field_errors.month`).
 */
export const visitStatsQuerySchema = z.object({
  month: z
    .string({ error: "validation_failed" })
    .regex(VISIT_MONTH_PATTERN, { error: "validation_failed" })
    .refine((month) => month >= VISIT_MIN_MONTH, { error: "validation_failed" })
    .optional(),
});
export type VisitStatsQuery = z.input<typeof visitStatsQuerySchema>;

// -----------------------------------------------------------------------------
// Respuesta
// -----------------------------------------------------------------------------

const count = z.int().nonnegative();
const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe("Fecha local de Madrid, `YYYY-MM-DD`.");

const dailyVisitsSchema = z
  .array(z.object({ date: localDate, visits: count }))
  .describe("Denso: un elemento por día del periodo, en orden y con ceros.");

export const visitPeriodSchema = z.object({
  from: localDate.describe("Primer día del periodo (incluido)."),
  to: localDate.describe("Último día del periodo (incluido)."),
  total: count,
  daily: dailyVisitsSchema,
  languages: z
    .array(z.object({ code: z.string(), visits: count }))
    .describe("Idioma del móvil conocido (`es`, `en`, `ja`…), de más a menos visitas."),
  unknown_language_visits: count.describe("Visitas sin idioma del móvil conocido."),
  sources: z.object({ qr: count, link: count }),
  by_weekday_hour: z
    .array(
      z.object({
        weekday: z.int().min(1).max(7).describe("ISO: 1 = lunes … 7 = domingo."),
        hour: z.int().min(0).max(23),
        visits: count,
      }),
    )
    .describe("Solo las celdas con visitas, ordenadas por día de la semana y hora."),
});
export type VisitPeriod = z.output<typeof visitPeriodSchema>;
export type DailyVisits = VisitPeriod["daily"];

/** `GET /v1/businesses/:businessId/visits`: cifras agregadas de un mes (spec §6.3). */
export const visitStatsSchema = z.object({
  month: z.string().regex(VISIT_MONTH_PATTERN).describe("`YYYY-MM`."),
  timezone: z.literal(VISIT_TIME_ZONE),
  is_current_month: z.boolean(),
  days_in_month: z.int().min(28).max(31),
  generated_at: z.iso.datetime().describe("Instante del cálculo (ISO-8601 UTC)."),
  business_created_at: z.iso.datetime().describe("Alta del local (ISO-8601 UTC): primer mes del selector."),
  first_visit_at: z.iso
    .datetime()
    .nullable()
    .describe("Primera visita de toda la historia del local; `null` = nunca han abierto la carta."),
  current: visitPeriodSchema.describe("Mes en curso: del día 1 a hoy; mes pasado: el mes entero."),
  comparison: visitPeriodSchema.describe(
    "Mes anterior: si `current` es el mes en curso, del día 1 al mismo número de día (limitado al último día de ese mes); si no, el mes anterior entero.",
  ),
  previous_month_daily: dailyVisitsSchema.describe("Mes anterior entero, denso (la línea discontinua del gráfico)."),
});
export type VisitStats = z.output<typeof visitStatsSchema>;
