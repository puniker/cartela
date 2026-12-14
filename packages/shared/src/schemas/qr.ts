import { z } from "zod";

import { HEX_COLOR_PATTERN } from "../business";
import {
  QR_CONTRAST_MIN,
  QR_DESIGN_VERSION,
  QR_EYE_DOT_STYLES,
  QR_EYE_FRAME_STYLES,
  QR_ICON_KINDS,
  QR_ICON_PRESETS,
  QR_ICON_SIZE_MAX,
  QR_ICON_SIZE_MIN,
  QR_MODULE_STYLES,
  QR_TITLE_MAX_LENGTH,
  QR_TITLE_POSITIONS,
  contrastRatio,
  type QrDesign,
} from "../qr";
import { primaryColorSchema } from "./businesses";

/** Caracteres de control C0, DEL y C1: no son válidos en XML (el título va en el SVG) ni se ven. */
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f]/;

// -----------------------------------------------------------------------------
// Tipos de respuesta
// -----------------------------------------------------------------------------

/**
 * `GET` y `PUT /v1/businesses/:businessId/qr-design`. `updated_at: null` = el negocio nunca lo
 * ha guardado y `design` es `DEFAULT_QR_DESIGN`.
 */
export type QrDesignResponse = { design: QrDesign; updated_at: string | null };

// -----------------------------------------------------------------------------
// Requests
// -----------------------------------------------------------------------------

/**
 * `PUT /v1/businesses/:businessId/qr-design`: el diseño completo. Objeto estricto: una clave
 * desconocida es `invalid_qr_design` (es un documento versionado que se guarda tal cual; así
 * una errata o un cliente con otra versión del contrato fallan en vez de perder datos en
 * silencio). Los colores salen en mayúsculas y el título recortado.
 */
export const qrDesignSchema = z
  .strictObject(
    {
      version: z.literal(QR_DESIGN_VERSION, { error: "invalid_qr_design" }),
      foreground: primaryColorSchema,
      background: primaryColorSchema,
      module_style: z.enum(QR_MODULE_STYLES, { error: "invalid_qr_design" }),
      eye_frame_style: z.enum(QR_EYE_FRAME_STYLES, { error: "invalid_qr_design" }),
      eye_dot_style: z.enum(QR_EYE_DOT_STYLES, { error: "invalid_qr_design" }),
      title_text: z
        .string({ error: "invalid_qr_title" })
        .trim()
        .max(QR_TITLE_MAX_LENGTH, { error: "invalid_qr_title" })
        .refine((title) => !CONTROL_CHARACTERS.test(title), { error: "invalid_qr_title" }),
      title_position: z.enum(QR_TITLE_POSITIONS, { error: "invalid_qr_design" }),
      icon: z.enum(QR_ICON_KINDS, { error: "invalid_qr_design" }),
      icon_preset: z.enum(QR_ICON_PRESETS, { error: "invalid_qr_design" }),
      icon_size: z
        .number({ error: "invalid_qr_design" })
        .min(QR_ICON_SIZE_MIN, { error: "invalid_qr_design" })
        .max(QR_ICON_SIZE_MAX, { error: "invalid_qr_design" }),
    },
    // Solo las claves desconocidas; un body que no es objeto sigue siendo `validation_failed`.
    { error: (issue) => (issue.code === "unrecognized_keys" ? "invalid_qr_design" : undefined) },
  )
  // zod 4 ejecuta este refinement aunque algún campo haya fallado: solo se evalúa con datos válidos.
  .superRefine((design, ctx) => {
    if (design.title_position !== "none" && design.title_text === "") {
      ctx.addIssue({ code: "custom", path: ["title_text"], message: "invalid_qr_title" });
    }
    const validColors = HEX_COLOR_PATTERN.test(design.foreground) && HEX_COLOR_PATTERN.test(design.background);
    if (validColors && contrastRatio(design.foreground, design.background) < QR_CONTRAST_MIN) {
      ctx.addIssue({ code: "custom", path: ["foreground"], message: "qr_low_contrast" });
    }
  }) satisfies z.ZodType<QrDesign>;

export type PutQrDesignRequest = z.input<typeof qrDesignSchema>;
