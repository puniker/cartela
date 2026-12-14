import type { MenuVisitRepository } from "../../../application/ports";
import type { Db } from "../database";

/**
 * Visitas de la carta. Todas las consultas van acotadas a `business_id` y a un rango de
 * `local_date`, así que recorren solo el tramo del índice `(business_id, local_date)`.
 */
export function createMenuVisitRepository(db: Db): MenuVisitRepository {
  const inRange = (businessId: string, from: string, to: string) =>
    db
      .selectFrom("menu_visits")
      .where("business_id", "=", businessId)
      .where("local_date", ">=", from)
      .where("local_date", "<=", to);

  return {
    async insert(businessId, visit) {
      await db
        .insertInto("menu_visits")
        .values({
          business_id: businessId,
          visited_at: visit.visitedAt,
          local_date: visit.localDate,
          local_hour: visit.localHour,
          local_weekday: visit.localWeekday,
          device_language: visit.deviceLanguage,
          source: visit.source,
        })
        .execute();
    },

    async countByDate(businessId, { from, to }) {
      const rows = await inRange(businessId, from, to)
        .select((eb) => ["local_date", eb.fn.countAll<number>().as("visits")])
        .groupBy("local_date")
        .orderBy("local_date")
        .execute();
      return rows.map((row) => ({ date: row.local_date, visits: row.visits }));
    },

    async breakdown(businessId, { from, to }) {
      const languageRows = await inRange(businessId, from, to)
        .select((eb) => ["device_language", eb.fn.countAll<number>().as("visits")])
        .groupBy("device_language")
        .orderBy("visits", "desc")
        .orderBy("device_language")
        .execute();

      const sourceRows = await inRange(businessId, from, to)
        .select((eb) => ["source", eb.fn.countAll<number>().as("visits")])
        .groupBy("source")
        .execute();

      const cellRows = await inRange(businessId, from, to)
        .select((eb) => ["local_weekday", "local_hour", eb.fn.countAll<number>().as("visits")])
        .groupBy(["local_weekday", "local_hour"])
        .orderBy("local_weekday")
        .orderBy("local_hour")
        .execute();

      const sources = { qr: 0, link: 0 };
      for (const row of sourceRows) {
        if (row.source === "qr" || row.source === "link") sources[row.source] = row.visits;
      }

      return {
        languages: languageRows.map((row) => ({ code: row.device_language, visits: row.visits })),
        sources,
        cells: cellRows.map((row) => ({ weekday: row.local_weekday, hour: row.local_hour, visits: row.visits })),
      };
    },

    async firstVisitAt(businessId) {
      // MIN(local_date) sale del índice; luego solo se miran las visitas de ese día.
      const row = await db
        .selectFrom("menu_visits")
        .select((eb) => eb.fn.min("visited_at").as("first"))
        .where("business_id", "=", businessId)
        .where("local_date", "=", (eb) =>
          eb
            .selectFrom("menu_visits")
            .select((sub) => sub.fn.min("local_date").as("d"))
            .where("business_id", "=", businessId),
        )
        .executeTakeFirst();
      return row?.first ?? null;
    },
  };
}
