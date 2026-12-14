import {
  ALLERGEN_CODES,
  APP_LANGUAGES,
  BUSINESS_PLANS,
  MEMBER_ROLES,
  MENU_FONTS,
  QR_EYE_DOT_STYLES,
  QR_EYE_FRAME_STYLES,
  QR_ICON_KINDS,
  QR_ICON_PRESETS,
  QR_MODULE_STYLES,
  QR_TITLE_POSITIONS,
  TRANSLATION_DESCRIPTION_MAX_LENGTH,
  TRANSLATION_NAME_MAX_LENGTH,
  categoryTranslationsSchema,
  dishTranslationsSchema,
  visitStatsSchema,
  type Allergen,
  type AuthProvidersResponse,
  type AuthRedirectResponse,
  type AuthSuccessResponse,
  type BusinessMenuResponse,
  type BusinessSummary,
  type Category,
  type CreatedResponse,
  type Dish,
  type ImportProposal,
  type ImportResult,
  type MeResponse,
  type OAuthStartResponse,
  type PasswordResetRequestedResponse,
  type PublicMenuResult,
  type QrDesignResponse,
  type SlugAvailabilityResponse,
  type Template,
  type UpdateBusinessResponse,
  type UploadCompletedResponse,
  type UploadTicketResponse,
  type VerificationSentResponse,
} from "@cartela/shared";
import { z } from "zod";

/**
 * Esquemas zod de las RESPUESTAS (los de las peticiones están en `@cartela/shared`). Sirven
 * para el OpenAPI y, en los tests, para validar lo que devuelve la API (`validateResponses`).
 * `satisfies z.ZodType<T>` y el type provider de las rutas los mantienen alineados con los
 * tipos del contrato. Los que llevan `id` salen como `components.schemas`.
 */

const id = z.guid();
const isoDateTime = z.iso.datetime().describe("ISO-8601 UTC.");
const appLanguage = z.enum(APP_LANGUAGES);
const allergenCode = z.enum(ALLERGEN_CODES);
const nullableText = z.string().nullable().optional();
const menuDesign = {
  accent_color: z.string().nullable().describe("`#RRGGBB` o `null` (automático: el color principal)."),
  background_color: z.string().nullable().describe("`#RRGGBB` o `null` (automático: fondos del tema)."),
  font_family: z
    .enum(MENU_FONTS)
    .nullable()
    .describe("Tipografía de los títulos de la carta o `null` (automático: la de la plantilla)."),
};

const categoryTranslations = z
  .partialRecord(appLanguage, z.object({ name: nullableText }))
  .meta({ id: "CategoryTranslations", description: "Textos por idioma: `{ es: { name } , en: { name } }`." });

const dishTranslations = z
  .partialRecord(appLanguage, z.object({ name: nullableText, description: nullableText }))
  .meta({
    id: "DishTranslations",
    description: "Textos por idioma: `{ es: { name, description }, en: { … } }`.",
  });

/**
 * Las traducciones de las peticiones son `z.custom` (no representables en JSON Schema):
 * se documentan añadiendo metadatos a esos esquemas en el registro global de zod.
 */
function translationsRequestDoc(fields: Record<string, number>, description: string) {
  const entry = {
    type: "object",
    additionalProperties: false,
    properties: Object.fromEntries(
      Object.entries(fields).map(([field, maxLength]) => [field, { type: ["string", "null"], maxLength }]),
    ),
  };
  return {
    description,
    type: "object",
    additionalProperties: false,
    required: ["es"],
    properties: Object.fromEntries(APP_LANGUAGES.map((lang) => [lang, entry])),
  };
}

z.globalRegistry.add(
  categoryTranslationsSchema,
  translationsRequestDoc(
    { name: TRANSLATION_NAME_MAX_LENGTH },
    "Textos por idioma (claves: idiomas de la app). `es.name` es obligatorio y no vacío.",
  ),
);
z.globalRegistry.add(
  dishTranslationsSchema,
  translationsRequestDoc(
    { name: TRANSLATION_NAME_MAX_LENGTH, description: TRANSLATION_DESCRIPTION_MAX_LENGTH },
    "Textos por idioma (claves: idiomas de la app). `es.name` es obligatorio y no vacío.",
  ),
);

// -----------------------------------------------------------------------------
// Sistema
// -----------------------------------------------------------------------------

export const healthOkSchema = z.object({ status: z.literal("ok") }).describe("La API y la base de datos responden.");
export const healthErrorSchema = z.object({ status: z.literal("error") }).describe("La base de datos no responde.");

export const noContentSchema = z.undefined().describe("Sin contenido.");

// -----------------------------------------------------------------------------
// Auth
// -----------------------------------------------------------------------------

const sessionUser = z
  .object({ id, email: z.string(), email_verified: z.boolean() })
  .meta({ id: "SessionUser" });

const authSession = z
  .object({
    token: z.string().describe("Token opaco de sesión: va en `Authorization: Bearer` (Next lo guarda en `cartela_sesion`)."),
    expires_at: isoDateTime,
  })
  .meta({ id: "AuthSession" });

export const authProvidersSchema = z
  .object({ password: z.literal(true), google: z.boolean() })
  .describe("Métodos de acceso disponibles.") satisfies z.ZodType<AuthProvidersResponse>;

export const verificationSentSchema = z
  .object({ status: z.literal("verification_sent") })
  .describe("Aceptado. No revela si la cuenta existe.") satisfies z.ZodType<VerificationSentResponse>;

export const resetRequestedSchema = z
  .object({ status: z.literal("reset_requested") })
  .describe("Aceptado. No revela si la cuenta existe.") satisfies z.ZodType<PasswordResetRequestedResponse>;

export const authSuccessSchema = z
  .object({ session: authSession, user: sessionUser })
  .meta({ id: "AuthSuccess", description: "Sesión iniciada." }) satisfies z.ZodType<AuthSuccessResponse>;

export const authRedirectSchema = z
  .object({
    session: authSession,
    user: sessionUser,
    next: z.string().nullable().describe("Ruta interna a la que volver (la indicada al empezar)."),
  })
  .meta({ id: "AuthRedirect", description: "Sesión iniciada." }) satisfies z.ZodType<AuthRedirectResponse>;

export const oauthStartSchema = z
  .object({
    authorization_url: z.url().describe("URL de Google a la que redirigir al usuario."),
    state: z.string().describe("`state` de la petición (la web lo guarda para el callback)."),
  })
  .describe("Autorización iniciada.") satisfies z.ZodType<OAuthStartResponse>;

// -----------------------------------------------------------------------------
// Negocios
// -----------------------------------------------------------------------------

export const businessSummarySchema = z
  .object({
    id,
    name: z.string(),
    slug: z.string(),
    logo_path: z.string().nullable().describe("Clave del logo (`GET /files/{key}`)."),
    location: z.string().nullable(),
    template_id: z.string(),
    primary_color: z.string().describe("`#RRGGBB`."),
    ...menuDesign,
    default_language: appLanguage,
    enabled_languages: z.array(appLanguage).describe("Sin duplicados, en orden canónico y siempre con `es`."),
    plan: z.enum(BUSINESS_PLANS),
    is_published: z.boolean(),
    daily_reset_enabled: z
      .boolean()
      .describe(
        "Reinicio diario de agotados: cada día a partir de las 06:00 (Europe/Madrid) los platos agotados vuelven a estar disponibles. Se cambia con `PUT …/daily-reset`.",
      ),
  })
  .meta({ id: "BusinessSummary", description: "Local." }) satisfies z.ZodType<BusinessSummary>;

export const meSchema = z
  .object({
    user: sessionUser,
    memberships: z
      .array(z.object({ role: z.enum(MEMBER_ROLES), business: businessSummarySchema }))
      .describe("Locales del usuario por antigüedad."),
  })
  .describe("Usuario de la sesión y sus locales.") satisfies z.ZodType<MeResponse>;

export const updateBusinessSchema = z
  .object({
    business: businessSummarySchema,
    previous_slug: z.string().nullable().describe("Slug anterior si ha cambiado (queda como redirección 308)."),
  })
  .describe("Local actualizado.") satisfies z.ZodType<UpdateBusinessResponse>;

export const slugAvailabilitySchema = z
  .object({
    available: z.boolean(),
    reason: z.enum(["slug_invalid", "slug_reserved", "slug_taken"]).nullable(),
  })
  .describe("Disponibilidad del slug (nunca es un error).") satisfies z.ZodType<SlugAvailabilityResponse>;

// -----------------------------------------------------------------------------
// Catálogo
// -----------------------------------------------------------------------------

export const templatesSchema = z
  .array(
    z
      .object({
        id: z.string(),
        name: z.string(),
        description: z.string().nullable(),
        is_premium: z.boolean(),
        position: z.int(),
      })
      .meta({ id: "Template" }),
  )
  .describe("Plantillas de la carta, por `position`.") satisfies z.ZodType<Template[]>;

export const allergensSchema = z
  .array(
    z
      .object({
        code: allergenCode,
        icon: z.string(),
        position: z.int(),
        texts: z.record(appLanguage, z.string()).describe("Nombre en los 8 idiomas (fijo, nunca editable)."),
      })
      .meta({ id: "Allergen" }),
  )
  .describe("Los 14 alérgenos de la UE, por `position`.") satisfies z.ZodType<Allergen[]>;

// -----------------------------------------------------------------------------
// Carta (panel)
// -----------------------------------------------------------------------------

export const categorySchema = z
  .object({ id, position: z.int(), is_visible: z.boolean(), translations: categoryTranslations })
  .meta({ id: "Category", description: "Categoría." }) satisfies z.ZodType<Category>;

export const dishSchema = z
  .object({
    id,
    category_id: id,
    position: z.int(),
    price: z.number().nullable().describe("Euros con 2 decimales; `null` = según mercado."),
    image_path: z.string().nullable().describe("Clave de la foto (`GET /files/{key}`)."),
    is_available: z.boolean(),
    sold_out_at: isoDateTime
      .nullable()
      .describe(
        "ISO-8601 UTC: desde cuándo está agotado; `null` si está disponible. Se fija al pasar `is_available` a `false` y se quita al volver a `true`.",
      ),
    translations: dishTranslations,
    allergen_codes: z.array(allergenCode).describe("Sin duplicados, en el orden oficial."),
  })
  .meta({ id: "Dish", description: "Plato." }) satisfies z.ZodType<Dish>;

export const businessMenuSchema = z
  .object({ categories: z.array(categorySchema), dishes: z.array(dishSchema) })
  .describe("Carta completa del panel (incluye ocultas y no disponibles), por `position`.") satisfies z.ZodType<BusinessMenuResponse>;

export const createdSchema = z.object({ id }).describe("Creado.") satisfies z.ZodType<CreatedResponse>;

// -----------------------------------------------------------------------------
// Subidas
// -----------------------------------------------------------------------------

export const uploadTicketSchema = z
  .object({
    upload_url: z.url().describe("`PUT` directo desde el navegador con los bytes (ticket de un solo uso)."),
    path: z.string().describe("Clave final del fichero; se guarda luego con `PUT …/logo` o `PUT …/image`."),
    expires_at: isoDateTime,
    max_bytes: z.int(),
  })
  .describe("Ticket de subida.") satisfies z.ZodType<UploadTicketResponse>;

export const uploadCompletedSchema = z
  .object({ path: z.string() })
  .describe("Fichero guardado.") satisfies z.ZodType<UploadCompletedResponse>;

// -----------------------------------------------------------------------------
// Carta pública
// -----------------------------------------------------------------------------

const publicMenuOk = z.object({
  status: z.literal("ok"),
  business: z.object({
    id,
    name: z.string(),
    slug: z.string(),
    logo_path: z.string().nullable(),
    location: z.string().nullable(),
    template_id: z.string(),
    primary_color: z.string(),
    ...menuDesign,
    default_language: appLanguage,
    enabled_languages: z.array(appLanguage),
  }),
  categories: z.array(
    z.object({
      id,
      position: z.int(),
      translations: categoryTranslations,
      dishes: z.array(
        z.object({
          id,
          position: z.int(),
          price: z.number().nullable(),
          image_path: z.string().nullable(),
          translations: dishTranslations,
          allergens: z.array(allergenCode),
          is_available: z
            .boolean()
            .describe("`false` = agotado: la carta lo enseña con la etiqueta «Agotado» y la foto apagada."),
        }),
      ),
    }),
  ),
});

const publicMenuUnpublished = z.object({
  status: z.literal("unpublished"),
  business: z
    .object({
      id,
      name: z.string(),
      logo_path: z.string().nullable(),
      primary_color: z.string(),
      default_language: appLanguage,
    })
    .describe("Solo lo necesario para pintar «Carta no disponible»; `id` sirve para la etiqueta de caché `menu:<id>`."),
});

export const publicMenuSchema = z
  .discriminatedUnion("status", [
    publicMenuOk,
    publicMenuUnpublished,
    z.object({ status: z.literal("redirect"), redirect_slug: z.string() }),
    z.object({ status: z.literal("not_found") }),
  ])
  .meta({
    id: "PublicMenu",
    description:
      "Siempre 200. `ok`: carta publicada (categorías visibles, todos sus platos con `is_available` y solo los idiomas activos); " +
      "`unpublished`: el local existe pero tiene la carta oculta (datos mínimos del local); " +
      "`redirect`: slug antiguo, redirigir a `redirect_slug`; " +
      "`not_found`: no existe, slug no válido o slug antiguo de un local con la carta oculta.",
  }) satisfies z.ZodType<PublicMenuResult>;

// -----------------------------------------------------------------------------
// QR
// -----------------------------------------------------------------------------

const qrDesign = z
  .object({
    version: z.literal(1),
    foreground: z.string().describe("Color de los módulos, `#RRGGBB` en mayúsculas."),
    background: z.string().describe("Color de fondo, `#RRGGBB` en mayúsculas."),
    module_style: z.enum(QR_MODULE_STYLES),
    eye_frame_style: z.enum(QR_EYE_FRAME_STYLES).describe("Marco exterior de los ojos (7×7)."),
    eye_dot_style: z.enum(QR_EYE_DOT_STYLES).describe("Centro de los ojos (3×3)."),
    title_text: z.string().describe("0–40 caracteres; se conserva aunque `title_position` sea `none`."),
    title_position: z.enum(QR_TITLE_POSITIONS),
    icon: z.enum(QR_ICON_KINDS).describe("Con icono la corrección de errores es H; sin icono, Q."),
    icon_preset: z
      .enum(QR_ICON_PRESETS)
      .describe("Solo se usa si `icon` es `preset`. `cartela` es el símbolo de la marca (el del diseño por defecto)."),
    icon_size: z.number().describe("Fracción del ancho del símbolo (0,12–0,30)."),
  })
  .meta({ id: "QrDesign", description: "Diseño del QR." });

export const qrDesignResponseSchema = z
  .object({
    design: qrDesign,
    updated_at: isoDateTime
      .nullable()
      .describe(
        "`null`: nunca guardado (`design` es el diseño por defecto: negro sobre blanco con el símbolo de Cartela, `icon: preset` e `icon_preset: cartela`).",
      ),
  })
  .describe("Diseño del QR del local.") satisfies z.ZodType<QrDesignResponse>;

// -----------------------------------------------------------------------------
// Importar la carta desde fotos
// -----------------------------------------------------------------------------

const importProposalDish = z.object({
  name: z.string(),
  description: z.string().nullable(),
  price_cents: z.number().int().nullable().describe("Céntimos; `null` si no hay precio legible."),
  allergens: z.array(allergenCode).describe("Solo códigos del catálogo de 14."),
});

export const importProposalResponseSchema = z
  .object({
    language: appLanguage.describe("Idioma detectado (`es` si no se reconoce)."),
    categories: z.array(z.object({ name: z.string(), dishes: z.array(importProposalDish) })),
    truncated: z.boolean().describe("`true` si se descartó parte por superar 40 categorías o 400 platos."),
  })
  .describe("Propuesta de carta leída de las fotos. No se ha guardado nada.") satisfies z.ZodType<ImportProposal>;

export const importResultResponseSchema = z
  .object({
    categories_deleted: z.number().int(),
    dishes_deleted: z.number().int(),
    categories_created: z.number().int(),
    dishes_created: z.number().int(),
  })
  .describe("Carta sustituida.") satisfies z.ZodType<ImportResult>;

// -----------------------------------------------------------------------------
// Visitas
// -----------------------------------------------------------------------------

/** El de `@cartela/shared` (el contrato de la respuesta ya es un esquema zod). */
export const visitStatsResponseSchema = visitStatsSchema.meta({
  id: "VisitStats",
  description:
    "Cifras agregadas de un mes en Europe/Madrid. `current`: del día 1 a hoy (mes en curso) o el mes entero (mes pasado); `comparison`: los mismos días del mes anterior (mes en curso) o el mes anterior entero; `previous_month_daily`: el mes anterior entero. Las series diarias son densas (con ceros). Las cifras derivadas (variación, medias, porcentajes) las calcula la web.",
});
