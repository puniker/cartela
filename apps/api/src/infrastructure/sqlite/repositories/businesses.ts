import type { AppLanguage, BusinessPlan, MemberRole, MenuFont } from "@cartela/shared";
import type { Updateable } from "kysely";

import type { BusinessRepository, MembershipRepository, SlugRepository } from "../../../application/ports";
import type { Business, BusinessChanges } from "../../../domain/business";
import { DomainError } from "../../../domain/errors";
import { fromBool, isUniqueViolation, toBool, type Db } from "../database";
import type { BusinessesTable } from "../schema";

export function toBusiness(row: BusinessesTable): Business {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    logoPath: row.logo_path,
    location: row.location,
    templateId: row.template_id,
    primaryColor: row.primary_color,
    accentColor: row.accent_color,
    backgroundColor: row.background_color,
    fontFamily: row.font_family as MenuFont | null,
    defaultLanguage: row.default_language as AppLanguage,
    enabledLanguages: JSON.parse(row.enabled_languages) as AppLanguage[],
    plan: row.plan as BusinessPlan,
    isPublished: toBool(row.is_published),
    dailyResetEnabled: toBool(row.daily_reset_enabled),
    lastDailyResetOn: row.last_daily_reset_on,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toColumns(changes: BusinessChanges): Updateable<BusinessesTable> {
  const columns: Updateable<BusinessesTable> = {};
  if (changes.name !== undefined) columns.name = changes.name;
  if (changes.slug !== undefined) columns.slug = changes.slug;
  if (changes.location !== undefined) columns.location = changes.location;
  if (changes.templateId !== undefined) columns.template_id = changes.templateId;
  if (changes.primaryColor !== undefined) columns.primary_color = changes.primaryColor;
  if (changes.accentColor !== undefined) columns.accent_color = changes.accentColor;
  if (changes.backgroundColor !== undefined) columns.background_color = changes.backgroundColor;
  if (changes.fontFamily !== undefined) columns.font_family = changes.fontFamily;
  if (changes.defaultLanguage !== undefined) columns.default_language = changes.defaultLanguage;
  if (changes.enabledLanguages !== undefined) columns.enabled_languages = JSON.stringify(changes.enabledLanguages);
  if (changes.isPublished !== undefined) columns.is_published = fromBool(changes.isPublished);
  if (changes.logoPath !== undefined) columns.logo_path = changes.logoPath;
  if (changes.dailyResetEnabled !== undefined) columns.daily_reset_enabled = fromBool(changes.dailyResetEnabled);
  if (changes.lastDailyResetOn !== undefined) columns.last_daily_reset_on = changes.lastDailyResetOn;
  return columns;
}

function slugTaken(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new DomainError("slug_taken", "Ese enlace de carta ya está en uso.", { cause: error });
  }
  throw error;
}

export function createBusinessRepository(db: Db): BusinessRepository {
  return {
    async findById(businessId) {
      const row = await db.selectFrom("businesses").selectAll().where("id", "=", businessId).executeTakeFirst();
      return row ? toBusiness(row) : null;
    },
    async insert(business) {
      try {
        await db
          .insertInto("businesses")
          .values({
            id: business.id,
            name: business.name,
            slug: business.slug,
            logo_path: business.logoPath,
            location: business.location,
            template_id: business.templateId,
            primary_color: business.primaryColor,
            accent_color: business.accentColor,
            background_color: business.backgroundColor,
            font_family: business.fontFamily,
            default_language: business.defaultLanguage,
            enabled_languages: JSON.stringify(business.enabledLanguages),
            plan: business.plan,
            is_published: fromBool(business.isPublished),
            daily_reset_enabled: fromBool(business.dailyResetEnabled),
            last_daily_reset_on: business.lastDailyResetOn,
            created_by: business.createdBy,
            created_at: business.createdAt,
            updated_at: business.updatedAt,
          })
          .execute();
      } catch (error) {
        slugTaken(error);
      }
    },
    async update(businessId, changes, at) {
      try {
        const row = await db
          .updateTable("businesses")
          .set({ ...toColumns(changes), updated_at: at })
          .where("id", "=", businessId)
          .returningAll()
          .executeTakeFirst();
        return row ? toBusiness(row) : null;
      } catch (error) {
        return slugTaken(error);
      }
    },
    async listDueForDailyReset(day) {
      const rows = await db
        .selectFrom("businesses")
        .select("id")
        .where("daily_reset_enabled", "=", 1)
        .where((eb) => eb.or([eb("last_daily_reset_on", "is", null), eb("last_daily_reset_on", "<", day)]))
        .orderBy("id")
        .execute();
      return rows.map((row) => row.id);
    },
    async claimDailyReset(businessId, day) {
      const result = await db
        .updateTable("businesses")
        .set({ last_daily_reset_on: day })
        .where("id", "=", businessId)
        .where("daily_reset_enabled", "=", 1)
        .where((eb) => eb.or([eb("last_daily_reset_on", "is", null), eb("last_daily_reset_on", "<", day)]))
        .executeTakeFirst();
      return result.numUpdatedRows > 0n;
    },
  };
}

export function createMembershipRepository(db: Db): MembershipRepository {
  return {
    async findRole(businessId, userId) {
      const row = await db
        .selectFrom("business_members")
        .select("role")
        .where("business_id", "=", businessId)
        .where("user_id", "=", userId)
        .executeTakeFirst();
      return row ? (row.role as MemberRole) : null;
    },
    async insert(businessId, membership) {
      await db
        .insertInto("business_members")
        .values({
          business_id: businessId,
          user_id: membership.userId,
          role: membership.role,
          created_at: membership.createdAt,
        })
        .execute();
    },
    async listForUser(userId) {
      const rows = await db
        .selectFrom("business_members as m")
        .innerJoin("businesses as b", "b.id", "m.business_id")
        .selectAll("b")
        .select(["m.role as member_role", "m.created_at as member_created_at"])
        .where("m.user_id", "=", userId)
        .orderBy("m.created_at")
        .orderBy("m.business_id")
        .execute();
      return rows.map(({ member_role, member_created_at, ...business }) => ({
        role: member_role as MemberRole,
        createdAt: member_created_at,
        business: toBusiness(business),
      }));
    },
  };
}

export function createSlugRepository(db: Db): SlugRepository {
  return {
    async isSlugTaken(slug, exceptBusinessId) {
      // `slug` y `old_slug` son COLLATE NOCASE.
      let businesses = db.selectFrom("businesses").select("id").where("slug", "=", slug);
      if (exceptBusinessId !== null) businesses = businesses.where("id", "<>", exceptBusinessId);
      if (await businesses.executeTakeFirst()) return true;

      let redirects = db.selectFrom("slug_redirects").select("business_id").where("old_slug", "=", slug);
      if (exceptBusinessId !== null) redirects = redirects.where("business_id", "<>", exceptBusinessId);
      return (await redirects.executeTakeFirst()) !== undefined;
    },
    async upsertRedirect(businessId, oldSlug, at) {
      await db
        .insertInto("slug_redirects")
        .values({ old_slug: oldSlug, business_id: businessId, created_at: at })
        .onConflict((conflict) =>
          conflict.column("old_slug").doUpdateSet((eb) => ({
            business_id: eb.ref("excluded.business_id"),
            created_at: eb.ref("excluded.created_at"),
          })),
        )
        .execute();
    },
    async deleteRedirect(businessId, slug) {
      await db.deleteFrom("slug_redirects").where("old_slug", "=", slug).where("business_id", "=", businessId).execute();
    },
  };
}
