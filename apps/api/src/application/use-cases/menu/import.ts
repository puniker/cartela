import {
  IMPORT_MAX_IMAGES,
  IMPORT_MAX_IMAGE_BYTES,
  normalizeEnabledLanguages,
  type ImportProposal,
  type ImportRequestParsed,
  type ImportResult,
} from "@cartela/shared";

import { AuthorizationPolicy } from "../../../domain/authorization";
import { DomainError } from "../../../domain/errors";
import { detectImageType } from "../../../domain/image-signature";
import {
  aiMenuSchema,
  importedCategoryTranslations,
  importedDishTranslations,
  normalizeAiProposal,
} from "../../../domain/menu-import";
import type { AiMenuImage } from "../../ports";
import { AiMenuReaderError } from "../../ports";
import type { AppContext, TenantContext } from "../../context";
import { deleteFilesQuietly } from "../../services/files";

function aiUnavailable(cause?: unknown): DomainError {
  return new DomainError("ai_unavailable", "No se pudo leer la carta con la IA.", { cause });
}

/**
 * `POST …/menu/import/proposal` (solo lectura): valida las fotos (número, tamaño y tipo REAL),
 * las pasa a la IA y devuelve la propuesta normalizada. No toca la BD ni `FileStorage`: las
 * fotos solo viven en memoria durante la petición.
 */
export async function proposeMenuImport(
  ctx: AppContext,
  tenant: TenantContext,
  files: readonly Uint8Array[],
): Promise<ImportProposal> {
  AuthorizationPolicy.assert(tenant.role, "menu:import");

  if (files.length === 0) throw new DomainError("validation_failed", "Faltan las fotos de la carta.");
  if (files.length > IMPORT_MAX_IMAGES) {
    throw new DomainError("import_too_many_images", `Máximo ${IMPORT_MAX_IMAGES} fotos.`);
  }
  const images: AiMenuImage[] = files.map((bytes) => {
    if (bytes.length > IMPORT_MAX_IMAGE_BYTES) throw new DomainError("image_too_large", "Una foto supera 5 MB.");
    const contentType = detectImageType(bytes);
    if (!contentType) throw new DomainError("invalid_image_type", "Solo se admiten fotos PNG, JPEG o WebP.");
    return { bytes, contentType };
  });

  let raw: unknown;
  try {
    raw = await ctx.ai.readMenu(images);
  } catch (error) {
    if (error instanceof AiMenuReaderError) ctx.logger.warn({ err: error }, "Fallo del proveedor de IA");
    else ctx.logger.error({ err: error }, "Error inesperado al llamar a la IA");
    throw aiUnavailable(error);
  }

  const parsed = aiMenuSchema.safeParse(raw);
  if (!parsed.success) {
    ctx.logger.warn({ issues: parsed.error.issues.length }, "La IA devolvió una carta con forma no válida");
    throw aiUnavailable();
  }

  const proposal = normalizeAiProposal(parsed.data);
  if (proposal.categories.length === 0) {
    throw new DomainError("import_nothing_found", "No se han encontrado platos en las fotos.");
  }
  return proposal;
}

/**
 * `POST …/menu/import`: SUSTITUYE toda la carta del negocio en una transacción (todo o nada):
 * borra sus categorías (platos y alérgenos en cascada), crea las importadas visibles y
 * disponibles y activa el idioma si faltaba. Las fotos de los platos borrados se eliminan
 * después del commit; si eso falla, la importación sigue siendo válida.
 */
export async function importMenu(
  ctx: AppContext,
  tenant: TenantContext,
  input: ImportRequestParsed,
): Promise<ImportResult> {
  AuthorizationPolicy.assert(tenant.role, "menu:import");
  const { businessId } = tenant;
  const now = ctx.clock.now().toISOString();
  const { language } = input;

  const { result, imagePaths } = await ctx.uow.run(async (repos) => {
    const business = await repos.businesses.findById(businessId);
    if (!business) throw new DomainError("not_member", "El negocio no existe.");

    const imagePaths = await repos.dishes.listAllImagePaths(businessId);
    const dishesDeleted = await repos.dishes.count(businessId);
    const categoriesDeleted = await repos.categories.deleteAll(businessId);

    let dishesCreated = 0;
    for (const [categoryIndex, category] of input.categories.entries()) {
      const categoryId = ctx.ids.uuid();
      await repos.categories.insert(businessId, {
        id: categoryId,
        businessId,
        position: categoryIndex,
        isVisible: true,
        translations: importedCategoryTranslations(language, category.name),
        createdAt: now,
        updatedAt: now,
      });
      for (const [dishIndex, dish] of category.dishes.entries()) {
        await repos.dishes.insert(businessId, {
          id: ctx.ids.uuid(),
          businessId,
          categoryId,
          position: dishIndex,
          priceCents: dish.price_cents,
          imagePath: null,
          isAvailable: true,
          soldOutAt: null,
          translations: importedDishTranslations(language, dish.name, dish.description),
          allergenCodes: dish.allergens,
          createdAt: now,
          updatedAt: now,
        });
        dishesCreated += 1;
      }
    }

    if (!business.enabledLanguages.includes(language)) {
      await repos.businesses.update(
        businessId,
        { enabledLanguages: normalizeEnabledLanguages([...business.enabledLanguages, language]) },
        now,
      );
    }

    const result: ImportResult = {
      categories_deleted: categoriesDeleted,
      dishes_deleted: dishesDeleted,
      categories_created: input.categories.length,
      dishes_created: dishesCreated,
    };
    return { result, imagePaths };
  });

  await deleteFilesQuietly(ctx, imagePaths);
  return result;
}
