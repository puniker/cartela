import type { PublicMenuRepository } from "../../../application/ports";
import type { Db } from "../database";
import { toBusiness } from "./businesses";
import { loadAllergensByDish, toCategory, toDish } from "./menu";

/**
 * Lecturas de la carta pública. El negocio se busca por slug (es público); el resto de
 * consultas van siempre acotadas a su `business_id`.
 */
export function createPublicMenuRepository(db: Db): PublicMenuRepository {
  return {
    async findPublishedBusinessBySlug(slug) {
      const row = await db
        .selectFrom("businesses")
        .selectAll()
        .where("slug", "=", slug)
        .where("is_published", "=", 1)
        .executeTakeFirst();
      return row ? toBusiness(row) : null;
    },
    async findPublishedRedirectSlug(oldSlug) {
      const row = await db
        .selectFrom("slug_redirects as r")
        .innerJoin("businesses as b", "b.id", "r.business_id")
        .select("b.slug")
        .where("r.old_slug", "=", oldSlug)
        .where("b.is_published", "=", 1)
        .executeTakeFirst();
      return row?.slug ?? null;
    },
    async findVisibleMenu(businessId) {
      const categoryRows = await db
        .selectFrom("categories")
        .selectAll()
        .where("business_id", "=", businessId)
        .where("is_visible", "=", 1)
        .orderBy("position")
        .orderBy("created_at")
        .orderBy("id")
        .execute();

      const dishRows = await db
        .selectFrom("dishes as d")
        .innerJoin("categories as c", (join) =>
          join.onRef("c.id", "=", "d.category_id").onRef("c.business_id", "=", "d.business_id"),
        )
        .selectAll("d")
        .where("d.business_id", "=", businessId)
        .where("d.is_available", "=", 1)
        .where("c.is_visible", "=", 1)
        .orderBy("d.position")
        .orderBy("d.created_at")
        .orderBy("d.id")
        .execute();

      const allergens = await loadAllergensByDish(db, businessId);
      return {
        categories: categoryRows.map(toCategory),
        dishes: dishRows.map((row) => toDish(row, allergens.get(row.id) ?? [])),
      };
    },
  };
}
