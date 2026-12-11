import type { QrDesignRepository } from "../../../application/ports";
import type { Db } from "../database";

export function createQrDesignRepository(db: Db): QrDesignRepository {
  return {
    async find(businessId) {
      const row = await db
        .selectFrom("qr_designs")
        .select(["design", "updated_at"])
        .where("business_id", "=", businessId)
        .executeTakeFirst();
      // El CHECK `json_valid` de la tabla garantiza que el texto es JSON.
      return row ? { design: JSON.parse(row.design) as unknown, updatedAt: row.updated_at } : null;
    },
    async upsert(businessId, { design, updatedBy, now }) {
      await db
        .insertInto("qr_designs")
        .values({
          business_id: businessId,
          design: JSON.stringify(design),
          updated_by: updatedBy,
          created_at: now,
          updated_at: now,
        })
        .onConflict((conflict) =>
          conflict.column("business_id").doUpdateSet((eb) => ({
            design: eb.ref("excluded.design"),
            updated_by: eb.ref("excluded.updated_by"),
            updated_at: eb.ref("excluded.updated_at"),
          })),
        )
        .execute();
    },
  };
}
