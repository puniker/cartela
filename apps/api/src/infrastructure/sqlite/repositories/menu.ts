import type { AllergenCode, CategoryTranslations, DishTranslations } from "@cartela/shared";
import type { Updateable } from "kysely";

import type { CategoryRepository, DishRepository } from "../../../application/ports";
import type { Category, Dish, DishChanges } from "../../../domain/menu";
import { fromBool, toBool, type Db } from "../database";
import type { CategoriesTable, DishesTable } from "../schema";

export function toCategory(row: CategoriesTable): Category {
  return {
    id: row.id,
    businessId: row.business_id,
    position: row.position,
    isVisible: toBool(row.is_visible),
    translations: JSON.parse(row.translations) as CategoryTranslations,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toDish(row: DishesTable, allergenCodes: AllergenCode[]): Dish {
  return {
    id: row.id,
    businessId: row.business_id,
    categoryId: row.category_id,
    position: row.position,
    priceCents: row.price_cents,
    imagePath: row.image_path,
    isAvailable: toBool(row.is_available),
    soldOutAt: row.sold_out_at,
    translations: JSON.parse(row.translations) as DishTranslations,
    allergenCodes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Alérgenos de los platos de un negocio, agrupados por plato y en el orden oficial. */
export async function loadAllergensByDish(
  db: Db,
  businessId: string,
  dishId?: string,
): Promise<Map<string, AllergenCode[]>> {
  let query = db
    .selectFrom("dish_allergens as da")
    .innerJoin("allergens as a", "a.code", "da.allergen_code")
    .select(["da.dish_id", "da.allergen_code"])
    .where("da.business_id", "=", businessId);
  if (dishId !== undefined) query = query.where("da.dish_id", "=", dishId);
  const rows = await query.orderBy("a.position").execute();

  const byDish = new Map<string, AllergenCode[]>();
  for (const row of rows) {
    const list = byDish.get(row.dish_id) ?? [];
    list.push(row.allergen_code as AllergenCode);
    byDish.set(row.dish_id, list);
  }
  return byDish;
}

export function createCategoryRepository(db: Db): CategoryRepository {
  return {
    async list(businessId) {
      const rows = await db
        .selectFrom("categories")
        .selectAll()
        .where("business_id", "=", businessId)
        .orderBy("position")
        .orderBy("created_at")
        .orderBy("id")
        .execute();
      return rows.map(toCategory);
    },
    async findById(businessId, categoryId) {
      const row = await db
        .selectFrom("categories")
        .selectAll()
        .where("id", "=", categoryId)
        .where("business_id", "=", businessId)
        .executeTakeFirst();
      return row ? toCategory(row) : null;
    },
    async maxPosition(businessId) {
      const row = await db
        .selectFrom("categories")
        .select((eb) => eb.fn.max("position").as("max"))
        .where("business_id", "=", businessId)
        .executeTakeFirst();
      return row?.max ?? null;
    },
    async insert(businessId, category) {
      await db
        .insertInto("categories")
        .values({
          id: category.id,
          business_id: businessId,
          position: category.position,
          is_visible: fromBool(category.isVisible),
          translations: JSON.stringify(category.translations),
          created_at: category.createdAt,
          updated_at: category.updatedAt,
        })
        .execute();
    },
    async update(businessId, categoryId, changes, at) {
      const columns: Updateable<CategoriesTable> = { updated_at: at };
      if (changes.translations !== undefined) columns.translations = JSON.stringify(changes.translations);
      if (changes.isVisible !== undefined) columns.is_visible = fromBool(changes.isVisible);
      const row = await db
        .updateTable("categories")
        .set(columns)
        .where("id", "=", categoryId)
        .where("business_id", "=", businessId)
        .returningAll()
        .executeTakeFirst();
      return row ? toCategory(row) : null;
    },
    async delete(businessId, categoryId) {
      const result = await db
        .deleteFrom("categories")
        .where("id", "=", categoryId)
        .where("business_id", "=", businessId)
        .executeTakeFirst();
      return result.numDeletedRows > 0n;
    },
    async deleteAll(businessId) {
      const result = await db.deleteFrom("categories").where("business_id", "=", businessId).executeTakeFirst();
      return Number(result.numDeletedRows);
    },
    async listIds(businessId) {
      const rows = await db.selectFrom("categories").select("id").where("business_id", "=", businessId).execute();
      return rows.map((row) => row.id);
    },
    async setPositions(businessId, orderedIds, at) {
      for (const [position, id] of orderedIds.entries()) {
        await db
          .updateTable("categories")
          .set({ position, updated_at: at })
          .where("id", "=", id)
          .where("business_id", "=", businessId)
          .execute();
      }
    },
  };
}

function dishColumns(changes: DishChanges): Updateable<DishesTable> {
  const columns: Updateable<DishesTable> = {};
  if (changes.categoryId !== undefined) columns.category_id = changes.categoryId;
  if (changes.position !== undefined) columns.position = changes.position;
  if (changes.priceCents !== undefined) columns.price_cents = changes.priceCents;
  if (changes.imagePath !== undefined) columns.image_path = changes.imagePath;
  if (changes.isAvailable !== undefined) columns.is_available = fromBool(changes.isAvailable);
  if (changes.soldOutAt !== undefined) columns.sold_out_at = changes.soldOutAt;
  if (changes.translations !== undefined) columns.translations = JSON.stringify(changes.translations);
  return columns;
}

export function createDishRepository(db: Db): DishRepository {
  async function insertAllergens(businessId: string, dishId: string, codes: readonly AllergenCode[]) {
    if (codes.length === 0) return;
    await db
      .insertInto("dish_allergens")
      .values(codes.map((code) => ({ dish_id: dishId, business_id: businessId, allergen_code: code })))
      .execute();
  }

  return {
    async list(businessId) {
      const rows = await db
        .selectFrom("dishes")
        .selectAll()
        .where("business_id", "=", businessId)
        .orderBy("position")
        .orderBy("created_at")
        .orderBy("id")
        .execute();
      const allergens = await loadAllergensByDish(db, businessId);
      return rows.map((row) => toDish(row, allergens.get(row.id) ?? []));
    },
    async findById(businessId, dishId) {
      const row = await db
        .selectFrom("dishes")
        .selectAll()
        .where("id", "=", dishId)
        .where("business_id", "=", businessId)
        .executeTakeFirst();
      if (!row) return null;
      const allergens = await loadAllergensByDish(db, businessId, dishId);
      return toDish(row, allergens.get(dishId) ?? []);
    },
    async listImagePaths(businessId, categoryId) {
      const rows = await db
        .selectFrom("dishes")
        .select("image_path")
        .where("business_id", "=", businessId)
        .where("category_id", "=", categoryId)
        .where("image_path", "is not", null)
        .execute();
      return rows.flatMap((row) => (row.image_path ? [row.image_path] : []));
    },
    async listAllImagePaths(businessId) {
      const rows = await db
        .selectFrom("dishes")
        .select("image_path")
        .where("business_id", "=", businessId)
        .where("image_path", "is not", null)
        .execute();
      return rows.flatMap((row) => (row.image_path ? [row.image_path] : []));
    },
    async count(businessId) {
      const row = await db
        .selectFrom("dishes")
        .select((eb) => eb.fn.countAll<number>().as("total"))
        .where("business_id", "=", businessId)
        .executeTakeFirst();
      return Number(row?.total ?? 0);
    },
    async maxPosition(businessId, categoryId) {
      const row = await db
        .selectFrom("dishes")
        .select((eb) => eb.fn.max("position").as("max"))
        .where("business_id", "=", businessId)
        .where("category_id", "=", categoryId)
        .executeTakeFirst();
      return row?.max ?? null;
    },
    async insert(businessId, dish) {
      await db
        .insertInto("dishes")
        .values({
          id: dish.id,
          business_id: businessId,
          category_id: dish.categoryId,
          position: dish.position,
          price_cents: dish.priceCents,
          image_path: dish.imagePath,
          is_available: fromBool(dish.isAvailable),
          sold_out_at: dish.soldOutAt,
          translations: JSON.stringify(dish.translations),
          created_at: dish.createdAt,
          updated_at: dish.updatedAt,
        })
        .execute();
      await insertAllergens(businessId, dish.id, dish.allergenCodes);
    },
    async update(businessId, dishId, changes, at) {
      await db
        .updateTable("dishes")
        .set({ ...dishColumns(changes), updated_at: at })
        .where("id", "=", dishId)
        .where("business_id", "=", businessId)
        .execute();
    },
    async delete(businessId, dishId) {
      const result = await db
        .deleteFrom("dishes")
        .where("id", "=", dishId)
        .where("business_id", "=", businessId)
        .executeTakeFirst();
      return result.numDeletedRows > 0n;
    },
    async listIdsInCategory(businessId, categoryId) {
      const rows = await db
        .selectFrom("dishes")
        .select("id")
        .where("business_id", "=", businessId)
        .where("category_id", "=", categoryId)
        .execute();
      return rows.map((row) => row.id);
    },
    async setPositions(businessId, categoryId, orderedIds, at) {
      for (const [position, id] of orderedIds.entries()) {
        await db
          .updateTable("dishes")
          .set({ position, updated_at: at })
          .where("id", "=", id)
          .where("business_id", "=", businessId)
          .where("category_id", "=", categoryId)
          .execute();
      }
    },
    async shiftPositionsAfter(businessId, categoryId, position, at) {
      await db
        .updateTable("dishes")
        .set((eb) => ({ position: eb("position", "+", 1), updated_at: at }))
        .where("business_id", "=", businessId)
        .where("category_id", "=", categoryId)
        .where("position", ">", position)
        .execute();
    },
    async restoreSoldOut(businessId, soldOutBefore, at) {
      const result = await db
        .updateTable("dishes")
        .set({ is_available: 1, sold_out_at: null, updated_at: at })
        .where("business_id", "=", businessId)
        .where("is_available", "=", 0)
        .where((eb) => eb.or([eb("sold_out_at", "is", null), eb("sold_out_at", "<", soldOutBefore)]))
        .executeTakeFirst();
      return Number(result.numUpdatedRows);
    },
    async replaceAllergens(businessId, dishId, codes) {
      await db
        .deleteFrom("dish_allergens")
        .where("dish_id", "=", dishId)
        .where("business_id", "=", businessId)
        .execute();
      await insertAllergens(businessId, dishId, codes);
    },
  };
}
