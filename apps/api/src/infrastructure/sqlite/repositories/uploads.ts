import type { AllowedImageType, UploadKind } from "@cartela/shared";

import type { UploadTicket, UploadTicketRepository } from "../../../application/ports";
import type { Db } from "../database";
import type { UploadTicketsTable } from "../schema";

function toTicket(row: UploadTicketsTable): UploadTicket {
  return {
    id: row.id,
    tokenHash: row.token_hash,
    businessId: row.business_id,
    userId: row.user_id,
    kind: row.kind as UploadKind,
    dishId: row.dish_id,
    storageKey: row.storage_key,
    contentType: row.content_type as AllowedImageType,
    maxBytes: row.max_bytes,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
  };
}

export function createUploadTicketRepository(db: Db): UploadTicketRepository {
  return {
    async insert(businessId, ticket) {
      await db
        .insertInto("upload_tickets")
        .values({
          id: ticket.id,
          token_hash: ticket.tokenHash,
          business_id: businessId,
          user_id: ticket.userId,
          kind: ticket.kind,
          dish_id: ticket.dishId,
          storage_key: ticket.storageKey,
          content_type: ticket.contentType,
          max_bytes: ticket.maxBytes,
          created_at: ticket.createdAt,
          expires_at: ticket.expiresAt,
          used_at: ticket.usedAt,
        })
        .execute();
    },
    async claim(tokenHash, now) {
      const row = await db
        .updateTable("upload_tickets")
        .set({ used_at: now })
        .where("token_hash", "=", tokenHash)
        .where("used_at", "is", null)
        .where("expires_at", ">", now)
        .returningAll()
        .executeTakeFirst();
      return row ? toTicket(row) : null;
    },
    async deleteExpired(now) {
      await db.deleteFrom("upload_tickets").where("expires_at", "<=", now).execute();
    },
  };
}
