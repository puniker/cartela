/** Página de Visitas del panel. */
export const VISITS_PATH = "/panel/visitas";

/** `/panel/visitas?mes=2026-08`; el mes en curso va sin parámetro. */
export function visitsMonthHref(month: string, currentMonth: string): string {
  return month === currentMonth ? VISITS_PATH : `${VISITS_PATH}?mes=${month}`;
}
