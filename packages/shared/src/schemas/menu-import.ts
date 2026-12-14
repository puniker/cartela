import { z } from "zod";

import type { AllergenCode } from "../allergens";
import { MAX_PRICE } from "../common";
import type { AppLanguage } from "../languages";
import { IMPORT_MAX_CATEGORIES, IMPORT_MAX_DISHES } from "../menu-import";
import { TRANSLATION_DESCRIPTION_MAX_LENGTH, TRANSLATION_NAME_MAX_LENGTH } from "../translations";
import { allergenCodesSchema, appLanguageSchema } from "./fields";

// -----------------------------------------------------------------------------
// Tipos de respuesta
// -----------------------------------------------------------------------------

export type ImportProposalDish = {
  name: string;
  description: string | null;
  /** Céntimos; `null` si no hay precio legible. */
  price_cents: number | null;
  /** Solo códigos del catálogo, sin duplicados. */
  allergens: AllergenCode[];
};

export type ImportProposalCategory = { name: string; dishes: ImportProposalDish[] };

/** `POST …/menu/import/proposal` (200). No escribe nada. */
export type ImportProposal = {
  language: AppLanguage;
  categories: ImportProposalCategory[];
  /** `true` si se descartó parte de la carta por superar 40 categorías o 400 platos. */
  truncated: boolean;
};

/** `POST …/menu/import` (201). */
export type ImportResult = {
  categories_deleted: number;
  dishes_deleted: number;
  categories_created: number;
  dishes_created: number;
};

// -----------------------------------------------------------------------------
// Esquemas
// -----------------------------------------------------------------------------

const priceCentsSchema = z
  .number({ error: "validation_failed" })
  .int({ error: "validation_failed" })
  .min(0, { error: "validation_failed" })
  .max(Math.round(MAX_PRICE * 100), { error: "validation_failed" })
  .nullable();

const nameSchema = z
  .string({ error: "validation_failed" })
  .trim()
  .min(1, { error: "validation_failed" })
  .max(TRANSLATION_NAME_MAX_LENGTH, { error: "validation_failed" });

const importDishSchema = z.object({
  name: nameSchema,
  description: z
    .string({ error: "validation_failed" })
    .trim()
    .max(TRANSLATION_DESCRIPTION_MAX_LENGTH, { error: "validation_failed" })
    .nullable()
    .transform((value) => (value === "" ? null : value)),
  price_cents: priceCentsSchema,
  allergens: allergenCodesSchema,
});

const importCategorySchema = z.object({
  name: nameSchema,
  dishes: z.array(importDishSchema, { error: "validation_failed" }),
});

/** Forma de la propuesta (ya normalizada por la API). */
export const importProposalSchema = z.object({
  language: appLanguageSchema,
  categories: z.array(importCategorySchema),
  truncated: z.boolean(),
});

/**
 * `POST …/menu/import`: sustituye TODA la carta del negocio. Sin `confirm_replace: true`
 * responde `validation_failed`. Más de 40 categorías o 400 platos: `import_too_large`.
 */
export const importRequestSchema = z
  .object({
    language: appLanguageSchema,
    confirm_replace: z.literal(true, { error: "validation_failed" }),
    categories: z
      .array(importCategorySchema, { error: "validation_failed" })
      .max(IMPORT_MAX_CATEGORIES, { error: "import_too_large" }),
  })
  .superRefine((value, ctx) => {
    const dishes = value.categories.reduce((total, category) => total + category.dishes.length, 0);
    if (dishes > IMPORT_MAX_DISHES) {
      ctx.addIssue({ code: "custom", path: ["categories"], message: "import_too_large" });
    }
  });
export type ImportRequest = z.input<typeof importRequestSchema>;
export type ImportRequestParsed = z.output<typeof importRequestSchema>;

export const importResultSchema = z.object({
  categories_deleted: z.number().int().min(0),
  dishes_deleted: z.number().int().min(0),
  categories_created: z.number().int().min(0),
  dishes_created: z.number().int().min(0),
});
