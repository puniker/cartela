import { APP_LANGUAGES, BASE_LANGUAGE, isAppLanguage, type AppLanguage } from "@cartela/shared/languages";
import type { DailyVisits, VisitPeriod, VisitStats } from "@cartela/shared/schemas";

import { getLanguageInfo } from "@/lib/i18n/languages";

import {
  NBSP,
  WEEKDAYS,
  WEEKDAYS_LETTER,
  WEEKDAYS_SHORT,
  capitalize,
  daysBetween,
  formatAtTime,
  formatAverage,
  formatCount,
  formatDayRange,
  formatMonthLabel,
  formatPercent,
  formatPoints,
  formatSignedPercent,
  isoWeekday,
  madridDateKey,
  madridMonthKey,
  monthNameOf,
  monthsBetween,
  parseDateKey,
} from "./format";

/*
 * Cifras derivadas de Visitas (specs/visitas §6.3 y §7): la API da los recuentos y aquí se
 * calcula lo que se pinta (variaciones, medias, porcentajes, mejor día, mapa de calor, idiomas
 * y textos). Módulo puro y sin zod: los componentes de servidor lo usan con el `VisitStats` de
 * la API y los tests con datos a mano.
 */

// -----------------------------------------------------------------------------
// Variaciones
// -----------------------------------------------------------------------------

export type Trend = "up" | "down" | "flat";
export type Change = { value: number; text: string; trend: Trend };

function trendOf(value: number): Trend {
  return value > 0 ? "up" : value < 0 ? "down" : "flat";
}

/** Variación porcentual entera; `null` si no hay base (el periodo anterior tiene 0). */
export function percentChange(current: number, previous: number): Change | null {
  if (!(previous > 0)) return null;
  const value = Math.round(((current - previous) / previous) * 100);
  return { value, text: formatSignedPercent(value), trend: trendOf(value) };
}

function pointsChange(current: number | null, previous: number | null): Change | null {
  if (current === null || previous === null) return null;
  const value = Math.round(current) - Math.round(previous);
  return { value, text: formatPoints(value), trend: trendOf(value) };
}

// -----------------------------------------------------------------------------
// Cifras de un periodo
// -----------------------------------------------------------------------------

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Días del periodo (al menos 1). */
export function periodDays(period: Pick<VisitPeriod, "daily">): number {
  return Math.max(1, period.daily.length);
}

/** Media de visitas al día del periodo. */
export function dailyAverage(period: Pick<VisitPeriod, "total" | "daily">): number {
  return period.total / periodDays(period);
}

/** Visitas con el idioma del móvil conocido. */
export function knownLanguageVisits(period: Pick<VisitPeriod, "languages">): number {
  return sum(period.languages.map((l) => l.visits));
}

/** % de visitas (con idioma conocido) con el móvil en un idioma distinto del castellano; `null` sin datos. */
export function otherLanguageShare(period: Pick<VisitPeriod, "languages">): number | null {
  const known = knownLanguageVisits(period);
  if (known === 0) return null;
  const base = period.languages.find((l) => l.code === BASE_LANGUAGE)?.visits ?? 0;
  return ((known - base) / known) * 100;
}

/** % de visitas desde el QR; `null` sin visitas. */
export function qrShare(period: Pick<VisitPeriod, "sources">): number | null {
  const total = period.sources.qr + period.sources.link;
  return total === 0 ? null : (period.sources.qr / total) * 100;
}

// -----------------------------------------------------------------------------
// Mejor día
// -----------------------------------------------------------------------------

export type BestDay = { date: string; visits: number; day: number; weekday: number };

/** Día con más visitas del periodo (el primero si hay empate); `null` si no hay ninguna. */
export function bestDay(daily: DailyVisits): BestDay | null {
  let best: DailyVisits[number] | null = null;
  for (const entry of daily) if (entry.visits > 0 && (!best || entry.visits > best.visits)) best = entry;
  if (!best) return null;
  return { date: best.date, visits: best.visits, day: parseDateKey(best.date).day, weekday: isoWeekday(best.date) };
}

function visitsWord(count: number): string {
  return count === 1 ? "visita" : "visitas";
}

/** «El sábado 6 fue el mejor día: 214 visitas.» */
export function bestDaySentence(best: BestDay): string {
  return `El ${WEEKDAYS[best.weekday - 1]} ${best.day} fue el mejor día: ${formatCount(best.visits)} ${visitsWord(best.visits)}.`;
}

/** «sáb 28». */
export function bestDayShort(best: BestDay): string {
  return `${WEEKDAYS_SHORT[best.weekday - 1]} ${best.day}`;
}

/** Texto del tooltip de una barra: «Sáb 6 · 214». */
export function dayTooltip(date: string, visits: number): string {
  const { day } = parseDateKey(date);
  return `${capitalize(WEEKDAYS_SHORT[isoWeekday(date) - 1] ?? "")} ${day} · ${formatCount(visits)}`;
}

// -----------------------------------------------------------------------------
// KPIs
// -----------------------------------------------------------------------------

export type Kpi = {
  value: string;
  change: Change | null;
  /** Línea de debajo (escritorio). */
  detail: string;
  /** Línea de debajo en móvil (diseño u5dFk), si cambia. */
  mobileDetail?: string;
};

export type VisitKpis = { visits: Kpi; average: Kpi; otherLanguage: Kpi; qr: Kpi };

/** «1–11 nov» si se compara con el mismo tramo del mes anterior; «octubre» si es el mes entero. */
function comparisonName(stats: VisitStats, short: boolean): string {
  const { comparison } = stats;
  return stats.is_current_month ? formatDayRange(comparison.from, comparison.to, short) : monthNameOf(comparison.from);
}

export function buildKpis(stats: VisitStats): VisitKpis {
  const { current, comparison } = stats;
  const previousMonth = monthNameOf(comparison.from);

  const visitsChange = percentChange(current.total, comparison.total);
  const average = dailyAverage(current);
  const previousAverage = dailyAverage(comparison);
  const best = bestDay(current.daily);

  const other = otherLanguageShare(current);
  const qr = qrShare(current);
  const linkPercent = qr === null ? null : 100 - Math.round(qr);
  // Sin visitas en el periodo de comparación no hay variación ni «vs. 0»: lo mismo en los dos KPIs.
  const noComparison = comparison.total === 0;
  const withoutVisits = stats.is_current_month
    ? `Sin visitas del ${comparisonName(stats, true)}`
    : `Sin visitas en ${previousMonth}`;

  return {
    visits: {
      value: formatCount(current.total),
      change: visitsChange,
      detail: noComparison
        ? withoutVisits
        : stats.is_current_month
          ? `vs. ${comparisonName(stats, true)} (${formatCount(comparison.total)})`
          : `vs. ${previousMonth}`,
      mobileDetail: noComparison
        ? `Sin visitas en ${previousMonth}`
        : visitsChange
          ? `${visitsChange.text} vs. ${previousMonth}`
          : `vs. ${previousMonth}`,
    },
    average: {
      value: formatAverage(average),
      change: noComparison ? null : percentChange(average, previousAverage),
      detail: noComparison ? withoutVisits : `vs. ${formatAverage(previousAverage)} en ${previousMonth}`,
      mobileDetail: best ? `Mejor día: ${bestDayShort(best)}` : "Sin visitas aún",
    },
    otherLanguage: {
      value: other === null ? "—" : formatPercent(other, false),
      change: pointsChange(other, otherLanguageShare(comparison)),
      detail: "Turistas y visitantes de fuera",
      mobileDetail: "del móvil de quien la abre",
    },
    qr: {
      value: qr === null ? "—" : formatPercent(qr, false),
      change: null,
      detail: linkPercent === null ? "Aún no hay visitas" : `El ${linkPercent}${NBSP}% entra por enlace`,
      mobileDetail: linkPercent === null ? "Aún no hay visitas" : `${linkPercent}${NBSP}% por enlace`,
    },
  };
}

// -----------------------------------------------------------------------------
// Visitas por día (barras del mes y línea del mes anterior)
// -----------------------------------------------------------------------------

export type DayBar = {
  day: number;
  date: string;
  /** `null` = día que aún no ha llegado. */
  visits: number | null;
  state: "past" | "today" | "future";
  isBest: boolean;
  /** Visitas del mismo día del mes anterior (si existe). */
  previous: number | null;
  /** Altura de la barra en % de la escala. */
  height: number;
  tooltip: string;
  /** Nombre accesible: «Sábado 6 de diciembre: 214 visitas. Mismo día de noviembre: 180.» */
  label: string;
};

export type AxisLabel = { day: number; text: string; emphasis: "today" | "best" | null; mobile: boolean; desktop: boolean };

export type DailyChart = {
  bars: DayBar[];
  /** Valor de lo alto del gráfico. */
  scaleMax: number;
  /** Líneas guía (sin el 0), en valor. */
  ticks: number[];
  /** Mes anterior, día a día (índice 0 = día 1); `null` en los días que no tiene. */
  previous: (number | null)[];
  axis: AxisLabel[];
  best: BestDay | null;
  currentMonthName: string;
  previousMonthName: string;
};

/** Paso «bonito» (1, 2 o 5 × 10ⁿ) cercano a `value`, como mínimo 1. */
export function niceStep(value: number): number {
  if (!(value > 0)) return 1;
  const exponent = Math.floor(Math.log10(value));
  const base = 10 ** exponent;
  const fraction = value / base;
  const nice = fraction < 1.5 ? 1 : fraction < 3.5 ? 2 : fraction < 7.5 ? 5 : 10;
  return Math.max(1, nice * base);
}

/** Escala con margen sobre el máximo y guías cada «paso bonito» por debajo. */
export function chartScale(max: number): { scaleMax: number; ticks: number[] } {
  if (!(max > 0)) return { scaleMax: 1, ticks: [] };
  const step = niceStep(max / 2);
  const scaleMax = max * 1.1;
  const ticks: number[] = [];
  for (let value = step; value <= scaleMax; value += step) ticks.push(value);
  return { scaleMax, ticks };
}

function dateKey(monthKey: string, day: number): string {
  return `${monthKey}-${String(day).padStart(2, "0")}`;
}

export function buildDailyChart(stats: VisitStats): DailyChart {
  const byDate = new Map(stats.current.daily.map((d) => [d.date, d.visits]));
  const today = stats.is_current_month ? stats.current.to : null;
  const best = bestDay(stats.current.daily);
  const previousMonthName = monthNameOf(stats.comparison.from);
  const currentMonthName = monthNameOf(`${stats.month}-01`);
  const previous = Array.from({ length: stats.days_in_month }, (_, i) => stats.previous_month_daily[i]?.visits ?? null);

  const max = Math.max(0, ...stats.current.daily.map((d) => d.visits), ...stats.previous_month_daily.map((d) => d.visits));
  const { scaleMax, ticks } = chartScale(max);

  const bars: DayBar[] = Array.from({ length: stats.days_in_month }, (_, i) => {
    const day = i + 1;
    const date = dateKey(stats.month, day);
    const isFuture = date > stats.current.to;
    const visits = isFuture ? null : (byDate.get(date) ?? 0);
    const state = date === today ? "today" : isFuture ? "future" : "past";
    const prev = previous[i] ?? null;
    const weekday = WEEKDAYS[isoWeekday(date) - 1] ?? "";
    const dayName = `${capitalize(weekday)} ${day} de ${currentMonthName}`;
    const prevText = prev === null ? "" : ` Mismo día de ${previousMonthName}: ${formatCount(prev)}.`;
    const label =
      visits === null
        ? `${dayName}: aún no ha llegado.${prevText}`
        : `${dayName}${state === "today" ? " (hoy, en curso)" : ""}: ${formatCount(visits)} ${visitsWord(visits)}.${prevText}`;
    return {
      day,
      date,
      visits,
      state,
      isBest: best?.date === date,
      previous: prev,
      height: visits === null ? 0 : (visits / scaleMax) * 100,
      tooltip: dayTooltip(date, visits ?? 0),
      label,
    };
  });

  // Eje: 1, 5, 10… y el último día; el de hoy («11 hoy») y el mejor día en negrita (escritorio).
  const last = stats.days_in_month;
  const todayDay = today ? parseDateKey(today).day : null;
  const desktopDays = new Set([1, 5, 10, 15, 20, 25, last]);
  if (last - 30 === 1) desktopDays.delete(30);
  const mobileDays = new Set([1, 10, 20, last]);
  if (best && best.day !== todayDay) {
    for (const d of [best.day - 1, best.day + 1]) desktopDays.delete(d);
    desktopDays.add(best.day);
  }
  const axis: AxisLabel[] = [];
  for (let day = 1; day <= last; day++) {
    const isToday = day === todayDay;
    // En móvil no caben dos etiquetas a menos de 3 días: manda la de hoy.
    const nearToday = todayDay !== null && !isToday && Math.abs(day - todayDay) <= 2;
    const desktop = isToday || desktopDays.has(day);
    const mobile = isToday || (mobileDays.has(day) && !nearToday);
    if (!desktop && !mobile) continue;
    axis.push({
      day,
      text: isToday ? `${day} hoy` : `${day}`,
      emphasis: isToday ? "today" : best?.day === day ? "best" : null,
      mobile,
      desktop,
    });
  }

  return { bars, scaleMax, ticks, previous, axis, best, currentMonthName, previousMonthName };
}

// -----------------------------------------------------------------------------
// Idioma del móvil
// -----------------------------------------------------------------------------

export type LanguageRow = {
  key: AppLanguage | "other";
  /** Nombre nativo (Castellano, English…) u «Otros». */
  name: string;
  /** `lang` del nombre (para lectores de pantalla); `undefined` en «Otros». */
  lang?: string;
  visits: number;
  percentText: string;
  /** Anchura de la barra en % (respecto a la fila con más visitas). */
  bar: number;
  /** Idioma de la app que el local no tiene activo: barra amarilla y «Sin traducir». */
  notActive: boolean;
  /** «Otros»: los más frecuentes en castellano («japonés, neerlandés…»). */
  detail?: string;
};

export type LanguageTip = {
  code: AppLanguage;
  /** Nombre en castellano y minúsculas: «italiano». */
  name: string;
  percentText: string;
  title: string;
  /** Para quien puede activar idiomas (`business:update`): con la llamada a la acción. */
  text: string;
  mobileText: string;
  /** Para el personal, que no puede activar idiomas: solo informativo. */
  staffText: string;
  staffMobileText: string;
};

export type LanguagesView = { rows: LanguageRow[]; knownVisits: number; tip: LanguageTip | null };

/** Umbral del consejo de idioma: el no activo con más visitas, si llega al 3 % (spec §7.3). */
export const LANGUAGE_TIP_MIN_SHARE = 0.03;

function displayName(code: string, names: Intl.DisplayNames | null): string | null {
  try {
    const name = names?.of(code);
    return name && name.toLowerCase() !== code ? name.toLowerCase() : null;
  } catch {
    return null;
  }
}

function otherLanguagesDetail(codes: string[]): string | undefined {
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames("es", { type: "language" });
  } catch {
    names = null;
  }
  const known = codes.map((code) => displayName(code, names)).filter((n): n is string => n !== null);
  if (known.length === 0) return undefined;
  const shown = known.slice(0, 2).join(", ");
  return codes.length > 2 ? `${shown}…` : shown;
}

/** Nombre del idioma en la lista: «Castellano» para el base; el nativo para el resto. */
function languageRowName(code: AppLanguage): string {
  return code === BASE_LANGUAGE ? getLanguageInfo(code).spanishName : getLanguageInfo(code).nativeName;
}

function tipFor(code: AppLanguage, share: number): LanguageTip {
  const name = getLanguageInfo(code).spanishName.toLowerCase();
  const percentText = formatPercent(share * 100);
  const oneIn = Math.round(1 / share);
  const title =
    oneIn <= 1
      ? `La mayoría de las visitas llega con el móvil en ${name}`
      : `1 de cada ${oneIn} visitas llega con el móvil en ${name}`;
  return {
    code,
    name,
    percentText,
    title,
    text: `Ahora la ven en castellano. Si activas el ${name} y traduces los platos, la leerán en su idioma.`,
    mobileText: `El ${name} no está activo y lo usa el ${percentText} de las visitas.`,
    staffText: `Ahora la ven en castellano porque el ${name} no está activo en la carta. Coméntaselo a quien gestiona la carta.`,
    staffMobileText: `El ${name} no está activo y lo usa el ${percentText} de las visitas. Coméntaselo a quien gestiona la carta.`,
  };
}

export function buildLanguages(period: Pick<VisitPeriod, "languages">, enabled: readonly string[]): LanguagesView {
  const knownVisits = knownLanguageVisits(period);
  if (knownVisits === 0) return { rows: [], knownVisits, tip: null };

  const active = new Set<string>([BASE_LANGUAGE, ...enabled]);
  const appVisits = new Map<AppLanguage, number>();
  const others: { code: string; visits: number }[] = [];
  for (const entry of period.languages) {
    if (isAppLanguage(entry.code)) appVisits.set(entry.code, (appVisits.get(entry.code) ?? 0) + entry.visits);
    else if (entry.visits > 0) others.push(entry);
  }
  others.sort((a, b) => b.visits - a.visits);
  const otherVisits = sum(others.map((o) => o.visits));

  const appRows = APP_LANGUAGES.filter((code) => (appVisits.get(code) ?? 0) > 0).sort(
    (a, b) => (appVisits.get(b) ?? 0) - (appVisits.get(a) ?? 0) || APP_LANGUAGES.indexOf(a) - APP_LANGUAGES.indexOf(b),
  );
  const max = Math.max(otherVisits, ...appRows.map((code) => appVisits.get(code) ?? 0));
  const percent = (visits: number) => formatPercent((visits / knownVisits) * 100);

  const rows: LanguageRow[] = appRows.map((code) => {
    const visits = appVisits.get(code) ?? 0;
    return {
      key: code,
      name: languageRowName(code),
      lang: code,
      visits,
      percentText: percent(visits),
      bar: (visits / max) * 100,
      notActive: !active.has(code),
    };
  });
  if (otherVisits > 0) {
    rows.push({
      key: "other",
      name: "Otros",
      visits: otherVisits,
      percentText: percent(otherVisits),
      bar: (otherVisits / max) * 100,
      notActive: false,
      detail: otherLanguagesDetail(others.map((o) => o.code)),
    });
  }

  const candidate = rows.find((row) => row.notActive && row.key !== "other");
  const share = candidate ? candidate.visits / knownVisits : 0;
  const tip = candidate && share >= LANGUAGE_TIP_MIN_SHARE ? tipFor(candidate.key as AppLanguage, share) : null;
  return { rows, knownVisits, tip };
}

// -----------------------------------------------------------------------------
// Cómo llegan
// -----------------------------------------------------------------------------

export type SourcesView = {
  total: number;
  qr: number;
  link: number;
  qrPercent: number;
  qrPercentText: string;
  qrText: string;
  linkText: string;
};

export function buildSources(period: Pick<VisitPeriod, "sources">): SourcesView | null {
  const { qr, link } = period.sources;
  const total = qr + link;
  if (total === 0) return null;
  const qrPercent = Math.round((qr / total) * 100);
  const linkPercent = 100 - qrPercent;
  return {
    total,
    qr,
    link,
    qrPercent: (qr / total) * 100,
    qrPercentText: formatPercent(qrPercent, false),
    qrText: `${formatCount(qr)} · ${formatPercent(qrPercent, false)}`,
    linkText: `${formatCount(link)} · ${formatPercent(linkPercent, false)}`,
  };
}

// -----------------------------------------------------------------------------
// Cuándo la miran (mapa de calor)
// -----------------------------------------------------------------------------

export type DayBand = { id: "morning" | "midday" | "afternoon" | "night"; label: string; short: string; name: string; phrase: string };

/** Franjas (la noche incluye la madrugada: 20–8). */
export const DAY_BANDS: readonly DayBand[] = [
  { id: "morning", label: "Mañana 8–12", short: "8–12", name: "mañana", phrase: "por la mañana" },
  { id: "midday", label: "Mediodía 12–16", short: "12–16", name: "mediodía", phrase: "a mediodía" },
  { id: "afternoon", label: "Tarde 16–20", short: "16–20", name: "tarde", phrase: "por la tarde" },
  { id: "night", label: "Noche 20–8", short: "20–8", name: "noche", phrase: "por la noche" },
];

/** Índice de franja de una hora local (0–23). */
export function bandIndex(hour: number): number {
  if (hour >= 8 && hour < 12) return 0;
  if (hour >= 12 && hour < 16) return 1;
  if (hour >= 16 && hour < 20) return 2;
  return 3;
}

export type HeatCell = { average: number | null; level: 0 | 1 | 2 | 3 | 4; label: string };
export type HeatRow = { weekday: number; name: string; short: string; letter: string; cells: HeatCell[] };
export type Heatmap = { rows: HeatRow[]; summary: string | null };

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`;
}

export function buildHeatmap(period: Pick<VisitPeriod, "daily" | "by_weekday_hour">): Heatmap {
  // Cuántos lunes, martes… tiene el periodo (la media es por día de la semana).
  const occurrences = Array.from({ length: 7 }, () => 0);
  for (const entry of period.daily) occurrences[isoWeekday(entry.date) - 1]! += 1;

  const totals = Array.from({ length: 7 }, () => [0, 0, 0, 0]);
  for (const cell of period.by_weekday_hour) {
    const row = totals[cell.weekday - 1];
    if (row) row[bandIndex(cell.hour)]! += cell.visits;
  }

  const averages = totals.map((row, i) => row.map((visits) => (occurrences[i] ? visits / occurrences[i]! : null)));
  const max = Math.max(0, ...averages.flat().map((v) => v ?? 0));

  const rows: HeatRow[] = averages.map((row, i) => {
    const name = WEEKDAYS[i]!;
    return {
      weekday: i + 1,
      name,
      short: capitalize(WEEKDAYS_SHORT[i]!),
      letter: WEEKDAYS_LETTER[i]!,
      cells: row.map((average, b) => {
        const band = DAY_BANDS[b]!;
        const level = average && max > 0 ? (Math.min(4, Math.max(1, Math.ceil((average / max) * 4))) as 1 | 2 | 3 | 4) : 0;
        const value =
          average === null
            ? "sin datos"
            : `${formatAverage(average)} ${average === 1 ? "visita" : "visitas"} de media`;
        return { average, level, label: `${capitalize(name)}, ${band.name}: ${value}` };
      }),
    };
  });

  // «Más visitas: sábado y domingo a mediodía.»: las celdas a menos de un 10 % del máximo, si
  // comparten franja (hasta 3 días); si no, solo la mayor.
  let summary: string | null = null;
  if (max > 0) {
    const cells = averages.flatMap((row, day) => row.map((value, band) => ({ day, band, value: value ?? 0 })));
    const top = cells.filter((cell) => cell.value >= max * 0.9);
    const peak = cells.find((cell) => cell.value === max)!;
    const picked = new Set(top.map((cell) => cell.band)).size === 1 && top.length <= 3 ? top : [peak];
    summary = `Más visitas: ${joinNames(picked.map((cell) => WEEKDAYS[cell.day]!))} ${DAY_BANDS[picked[0]!.band]!.phrase}.`;
  }
  return { rows, summary };
}

// -----------------------------------------------------------------------------
// Página y tarjeta de Inicio
// -----------------------------------------------------------------------------

/** «Carta creada hoy / ayer / hace 2 días» (fechas de Madrid). */
export function createdAgoText(createdAt: string, now: string): string {
  const days = Math.max(0, daysBetween(madridDateKey(createdAt), madridDateKey(now)));
  if (days === 0) return "Carta creada hoy";
  if (days === 1) return "Carta creada ayer";
  return `Carta creada hace ${formatCount(days)} días`;
}

/** Aviso del mes en curso: «Mes en curso: datos del 1 al 11 de diciembre, hasta hoy a las 17:40. …» */
export function currentMonthNotice(stats: VisitStats): string | null {
  if (!stats.is_current_month) return null;
  const { from, to } = stats.current;
  const month = monthNameOf(from);
  const a = parseDateKey(from).day;
  const b = parseDateKey(to).day;
  const range = a === b ? `del ${a} de ${month}` : `del ${a} al ${b} de ${month}`;
  return `Mes en curso: datos ${range}, hasta hoy ${formatAtTime(stats.generated_at)}. Lo comparamos con los mismos días de ${monthNameOf(stats.comparison.from)} para que sea justo.`;
}

export type MonthNav = {
  month: string;
  label: string;
  /** Meses que se pueden ver, del más reciente al más antiguo. */
  months: { key: string; label: string }[];
  previous: string | null;
  next: string | null;
};

/** Selector de mes: del mes de alta del local al mes en curso (Madrid). */
export function buildMonthNav(stats: Pick<VisitStats, "month" | "generated_at" | "business_created_at">): MonthNav {
  const last = madridMonthKey(stats.generated_at);
  const first = madridMonthKey(stats.business_created_at) <= last ? madridMonthKey(stats.business_created_at) : last;
  const months = monthsBetween(first, last).map((key) => ({ key, label: formatMonthLabel(key) }));
  const index = months.findIndex((m) => m.key === stats.month);
  return {
    month: stats.month,
    label: formatMonthLabel(stats.month),
    months,
    previous: index >= 0 ? (months[index + 1]?.key ?? null) : null,
    next: index > 0 ? (months[index - 1]?.key ?? null) : null,
  };
}

/** Puntos de una serie para el minigráfico de Inicio (visitas día a día). */
export type HomeVisitsView = {
  total: string;
  /** «Diciembre, hasta hoy» (o «Noviembre» si no es el mes en curso). */
  period: string;
  change: Change | null;
  /** «vs. 1–11 de noviembre». */
  comparison: string;
  /** «vs. noviembre» (móvil). */
  comparisonShort: string;
  currentName: string;
  previousName: string;
  current: number[];
  previous: number[];
  /** «52 % la abre con el móvil en otro idioma»; `null` sin idioma conocido. */
  otherLanguage: string | null;
};

export function buildHomeVisits(stats: VisitStats): HomeVisitsView {
  const currentName = capitalize(monthNameOf(`${stats.month}-01`));
  const previousName = monthNameOf(stats.comparison.from);
  const other = otherLanguageShare(stats.current);
  return {
    total: formatCount(stats.current.total),
    period: stats.is_current_month ? `${currentName}, hasta hoy` : formatMonthLabel(stats.month),
    change: percentChange(stats.current.total, stats.comparison.total),
    comparison: `vs. ${comparisonName(stats, false)}`,
    comparisonShort: `vs. ${previousName}`,
    currentName,
    previousName: capitalize(previousName),
    current: stats.current.daily.map((d) => d.visits),
    previous: stats.comparison.daily.map((d) => d.visits),
    otherLanguage: other === null ? null : `${formatPercent(other, false)} la abre con el móvil en otro idioma`,
  };
}
