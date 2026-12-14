import {
  VISIT_TIME_ZONE,
  type DailyVisits,
  type VisitPeriod,
  type VisitStats,
  type VisitStatsQuery,
} from "@cartela/shared";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { DomainError } from "../../../domain/errors";
import {
  denseDaily,
  formatMonth,
  parseMonth,
  visitLocalTime,
  visitStatsPeriods,
  type DateRange,
} from "../../../domain/visits";
import type { Repositories } from "../../ports";
import type { AppContext, TenantContext } from "../../context";

async function buildPeriod(
  repos: Repositories,
  businessId: string,
  range: DateRange,
  daily: DailyVisits,
): Promise<VisitPeriod> {
  const { languages, sources, cells } = await repos.menuVisits.breakdown(businessId, range);
  const known: VisitPeriod["languages"] = [];
  let unknown = 0;
  for (const { code, visits } of languages) {
    if (code === null) unknown += visits;
    else known.push({ code, visits });
  }
  return {
    from: range.from,
    to: range.to,
    total: daily.reduce((sum, day) => sum + day.visits, 0),
    daily,
    languages: known,
    unknown_language_visits: unknown,
    sources,
    by_weekday_hour: cells,
  };
}

/**
 * `GET /v1/businesses/:businessId/visits?month=YYYY-MM` (spec visitas §6.3). Dueño y personal
 * (`visits:read`). Sin `month`, el mes en curso de Madrid; un mes futuro → `validation_failed`
 * en `field_errors.month`; un mes anterior al alta sale con ceros. Series diarias densas.
 */
export async function getVisitStats(
  ctx: AppContext,
  tenant: TenantContext,
  query: VisitStatsQuery,
): Promise<VisitStats> {
  AuthorizationPolicy.assert(tenant.role, "visits:read");
  const { businessId } = tenant;
  const now = ctx.clock.now();
  const today = visitLocalTime(now);
  const month = query.month ? parseMonth(query.month) : today.month;

  const periods = visitStatsPeriods(month, today);
  if (!periods) {
    throw new DomainError("validation_failed", "El mes todavía no ha empezado.", {
      fieldErrors: { month: "validation_failed" },
    });
  }

  return ctx.uow.run(async (repos) => {
    const business = await repos.businesses.findById(businessId);
    if (!business) throw new DomainError("not_member", "El local no existe.");

    const currentDaily = denseDaily(periods.current, await repos.menuVisits.countByDate(businessId, periods.current));
    const previousMonthDaily = denseDaily(
      periods.previousMonth,
      await repos.menuVisits.countByDate(businessId, periods.previousMonth),
    );
    const comparisonDaily = previousMonthDaily.filter(
      (day) => day.date >= periods.comparison.from && day.date <= periods.comparison.to,
    );

    return {
      month: formatMonth(month),
      timezone: VISIT_TIME_ZONE,
      is_current_month: periods.isCurrentMonth,
      days_in_month: periods.daysInMonth,
      generated_at: now.toISOString(),
      business_created_at: business.createdAt,
      first_visit_at: await repos.menuVisits.firstVisitAt(businessId),
      current: await buildPeriod(repos, businessId, periods.current, currentDaily),
      comparison: await buildPeriod(repos, businessId, periods.comparison, comparisonDaily),
      previous_month_daily: previousMonthDaily,
    };
  });
}
