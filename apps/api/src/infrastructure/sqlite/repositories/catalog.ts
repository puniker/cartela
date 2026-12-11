import type { AllergenCode, AppLanguage } from "@cartela/shared";
import { sql } from "kysely";

import type { CatalogRepository, HealthRepository } from "../../../application/ports";
import { toBool, type Db } from "../database";
import type { TemplatesTable } from "../schema";

function toTemplate(row: TemplatesTable) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    is_premium: toBool(row.is_premium),
    position: row.position,
  };
}

export function createCatalogRepository(db: Db): CatalogRepository {
  return {
    async listTemplates() {
      const rows = await db.selectFrom("templates").selectAll().orderBy("position").orderBy("id").execute();
      return rows.map(toTemplate);
    },
    async findTemplate(id) {
      const row = await db.selectFrom("templates").selectAll().where("id", "=", id).executeTakeFirst();
      return row ? toTemplate(row) : null;
    },
    async listAllergens() {
      const rows = await db.selectFrom("allergens").selectAll().orderBy("position").execute();
      return rows.map((row) => ({
        code: row.code as AllergenCode,
        icon: row.icon,
        position: row.position,
        texts: JSON.parse(row.texts) as Record<AppLanguage, string>,
      }));
    },
  };
}

export function createHealthRepository(db: Db): HealthRepository {
  return {
    async ping() {
      await sql`select 1`.execute(db);
    },
  };
}
