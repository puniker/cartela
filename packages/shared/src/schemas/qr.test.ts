import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { issuesToApiError } from "../errors";
import {
  DEFAULT_QR_DESIGN,
  QR_EYE_DOT_STYLES,
  QR_EYE_FRAME_STYLES,
  QR_ICON_KINDS,
  QR_ICON_PRESETS,
  QR_MODULE_STYLES,
  QR_TITLE_POSITIONS,
} from "../qr";
import { qrDesignSchema } from "./qr";

/** Código y errores por campo que respondería la API para un input no válido. */
function apiError(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) throw new Error(`Se esperaba un error y ha validado: ${JSON.stringify(input)}`);
  return issuesToApiError(result.error.issues);
}

/** Diseño válido con todos los valores no por defecto. */
const VALID_CUSTOM = {
  version: 1,
  foreground: "#1F4E79",
  background: "#FFFFFF",
  module_style: "dots",
  eye_frame_style: "circle",
  eye_dot_style: "rounded",
  title_text: "Carta de primavera",
  title_position: "top",
  icon: "preset",
  icon_preset: "copa",
  icon_size: 0.3,
} as const;

describe("qrDesignSchema", () => {
  it("acepta el diseño por defecto y lo devuelve igual", () => {
    expect(qrDesignSchema.parse(DEFAULT_QR_DESIGN)).toEqual(DEFAULT_QR_DESIGN);
  });

  it("acepta un diseño completo con valores no por defecto", () => {
    expect(qrDesignSchema.parse(VALID_CUSTOM)).toEqual(VALID_CUSTOM);
  });

  describe("colores", () => {
    it("pasan a mayúsculas en foreground y background", () => {
      expect(
        qrDesignSchema.parse({ ...DEFAULT_QR_DESIGN, foreground: "#abcdef", background: "#0a1b2c" }),
      ).toMatchObject({ foreground: "#ABCDEF", background: "#0A1B2C" });
    });

    it("se recortan los espacios y se normaliza", () => {
      expect(qrDesignSchema.parse({ ...DEFAULT_QR_DESIGN, foreground: " #1f4e79 " })).toMatchObject({
        foreground: "#1F4E79",
      });
    });

    it.each(["#ABC", "ABCDEF", "#GGGGGG", "#ABCDEFF", "blanco", 123, null])(
      "color inválido %j en foreground → invalid_color",
      (value) => {
        expect(apiError(qrDesignSchema, { ...DEFAULT_QR_DESIGN, foreground: value })).toEqual({
          code: "invalid_color",
          field_errors: { foreground: "invalid_color" },
        });
      },
    );

    it.each(["#ABC", "ABCDEF", "#GGGGGG", "blanco", 123, null])(
      "color inválido %j en background → invalid_color",
      (value) => {
        expect(apiError(qrDesignSchema, { ...DEFAULT_QR_DESIGN, background: value })).toEqual({
          code: "invalid_color",
          field_errors: { background: "invalid_color" },
        });
      },
    );
  });

  describe("título", () => {
    it("acepta 40 caracteres", () => {
      expect(
        qrDesignSchema.parse({ ...VALID_CUSTOM, title_text: "x".repeat(40) }).title_text,
      ).toHaveLength(40);
    });

    it("rechaza 41 caracteres con invalid_qr_title", () => {
      expect(apiError(qrDesignSchema, { ...VALID_CUSTOM, title_text: "x".repeat(41) })).toEqual({
        code: "invalid_qr_title",
        field_errors: { title_text: "invalid_qr_title" },
      });
    });

    it("recorta los espacios de los extremos y el resultado cuenta 40", () => {
      const parsed = qrDesignSchema.parse({ ...VALID_CUSTOM, title_text: `  ${"x".repeat(40)}  ` });
      expect(parsed.title_text).toBe("x".repeat(40));
    });

    it("vacío con title_position none es válido", () => {
      expect(qrDesignSchema.parse({ ...DEFAULT_QR_DESIGN, title_text: "" }).title_text).toBe("");
    });

    it("solo espacios con title_position none se devuelve como cadena vacía", () => {
      expect(qrDesignSchema.parse({ ...DEFAULT_QR_DESIGN, title_text: "   " }).title_text).toBe("");
    });

    it("el texto se conserva aunque title_position sea none", () => {
      expect(qrDesignSchema.parse({ ...DEFAULT_QR_DESIGN, title_text: "Hola" }).title_text).toBe("Hola");
    });

    it.each(["top", "bottom"] as const)("vacío o solo espacios con title_position %s → invalid_qr_title", (position) => {
      for (const title_text of ["", "   "]) {
        expect(apiError(qrDesignSchema, { ...VALID_CUSTOM, title_position: position, title_text })).toEqual({
          code: "invalid_qr_title",
          field_errors: { title_text: "invalid_qr_title" },
        });
      }
    });

    const withControl = [
      "Hola\u0001\u000Bcarta",
      "a\u0000b",
      "a\tb",
      "a\nb",
      "a\u001Fb",
      "a\u007Fb",
      "a\u0080b",
      "a\u009Fb",
    ];
    it.each(withControl)(
      "caracteres de control en medio (%j) → invalid_qr_title",
      (title_text) => {
        expect(apiError(qrDesignSchema, { ...VALID_CUSTOM, title_text })).toEqual({
          code: "invalid_qr_title",
          field_errors: { title_text: "invalid_qr_title" },
        });
      },
    );

    it("acepta caracteres fuera del rango de control (tildes, ñ, €, U+00A0 en medio)", () => {
      const title_text = "Ñam\u00A0€ café";
      expect(qrDesignSchema.parse({ ...VALID_CUSTOM, title_text }).title_text).toBe(title_text);
    });

    it("el trim quita tabuladores y saltos de los extremos (válido)", () => {
      expect(qrDesignSchema.parse({ ...VALID_CUSTOM, title_text: "\t\nCarta\r\n" }).title_text).toBe("Carta");
    });

    it.each([5, null])("title_text no string (%j) → invalid_qr_title", (value) => {
      expect(apiError(qrDesignSchema, { ...VALID_CUSTOM, title_text: value })).toEqual({
        code: "invalid_qr_title",
        field_errors: { title_text: "invalid_qr_title" },
      });
    });
  });

  describe("catálogos cerrados", () => {
    const enumFields = {
      module_style: QR_MODULE_STYLES,
      eye_frame_style: QR_EYE_FRAME_STYLES,
      eye_dot_style: QR_EYE_DOT_STYLES,
      title_position: QR_TITLE_POSITIONS,
      icon: QR_ICON_KINDS,
      icon_preset: QR_ICON_PRESETS,
    } as const;

    it.each(Object.entries(enumFields))("%s rechaza valores fuera de su catálogo", (field) => {
      for (const value of ["triangulo", "", null, 1]) {
        expect(apiError(qrDesignSchema, { ...DEFAULT_QR_DESIGN, [field]: value })).toEqual({
          code: "invalid_qr_design",
          field_errors: { [field]: "invalid_qr_design" },
        });
      }
    });

    it.each(Object.entries(enumFields).flatMap(([field, values]) => values.map((value) => [field, value] as const)))(
      "%s acepta el valor %s",
      (field, value) => {
        const input = { ...VALID_CUSTOM, [field]: value };
        expect(qrDesignSchema.parse(input)).toMatchObject({ [field]: value });
      },
    );

    it.each([2, 0, "1", null])("version %j → invalid_qr_design", (value) => {
      expect(apiError(qrDesignSchema, { ...DEFAULT_QR_DESIGN, version: value })).toEqual({
        code: "invalid_qr_design",
        field_errors: { version: "invalid_qr_design" },
      });
    });
  });

  describe("icon_size", () => {
    it.each([0.12, 0.3])("acepta %s (límites incluidos)", (value) => {
      expect(qrDesignSchema.parse({ ...VALID_CUSTOM, icon_size: value }).icon_size).toBe(value);
    });

    it.each([0.119, 0.301, NaN, Infinity, -Infinity, "0.2", null])(
      "rechaza %j con invalid_qr_design en icon_size",
      (value) => {
        expect(apiError(qrDesignSchema, { ...VALID_CUSTOM, icon_size: value })).toEqual({
          code: "invalid_qr_design",
          field_errors: { icon_size: "invalid_qr_design" },
        });
      },
    );
  });

  describe("claves", () => {
    it("rechaza una clave desconocida con invalid_qr_design", () => {
      expect(apiError(qrDesignSchema, { ...DEFAULT_QR_DESIGN, extra: true })).toMatchObject({
        code: "invalid_qr_design",
      });
    });

    it("rechaza una clave con otra capitalización (Foreground) con invalid_qr_design", () => {
      expect(apiError(qrDesignSchema, { ...DEFAULT_QR_DESIGN, Foreground: "#000000" })).toMatchObject({
        code: "invalid_qr_design",
      });
    });

    // Cada clave de DEFAULT_QR_DESIGN es obligatoria. Si el código esperado no coincide,
    // el valor real queda anotado en el informe de tests.
    const expectedCodeByKey: Record<keyof typeof DEFAULT_QR_DESIGN, string> = {
      version: "invalid_qr_design",
      foreground: "invalid_color",
      background: "invalid_color",
      module_style: "invalid_qr_design",
      eye_frame_style: "invalid_qr_design",
      eye_dot_style: "invalid_qr_design",
      title_text: "invalid_qr_title",
      title_position: "invalid_qr_design",
      icon: "invalid_qr_design",
      icon_preset: "invalid_qr_design",
      icon_size: "invalid_qr_design",
    };

    it.each(Object.keys(DEFAULT_QR_DESIGN) as (keyof typeof DEFAULT_QR_DESIGN)[])(
      "falta %s → error en esa clave",
      (key) => {
        const input: Record<string, unknown> = { ...DEFAULT_QR_DESIGN };
        delete input[key];
        expect(apiError(qrDesignSchema, input)).toEqual({
          code: expectedCodeByKey[key],
          field_errors: { [key]: expectedCodeByKey[key] },
        });
      },
    );
  });

  describe("contraste", () => {
    it("#B7B7B7 sobre blanco (contraste ≈ 2.0056) es válido", () => {
      expect(qrDesignSchema.parse({ ...DEFAULT_QR_DESIGN, foreground: "#B7B7B7" })).toMatchObject({
        foreground: "#B7B7B7",
      });
    });

    it("#B8B8B8 sobre blanco (contraste ≈ 1.9837) → qr_low_contrast en foreground", () => {
      expect(apiError(qrDesignSchema, { ...DEFAULT_QR_DESIGN, foreground: "#B8B8B8" })).toEqual({
        code: "qr_low_contrast",
        field_errors: { foreground: "qr_low_contrast" },
      });
    });

    it("el mismo caso en minúsculas también es qr_low_contrast", () => {
      expect(apiError(qrDesignSchema, { ...DEFAULT_QR_DESIGN, foreground: "#b8b8b8" })).toEqual({
        code: "qr_low_contrast",
        field_errors: { foreground: "qr_low_contrast" },
      });
    });

    it("fg blanco sobre bg #B8B8B8 (contraste < 2) → qr_low_contrast", () => {
      expect(
        apiError(qrDesignSchema, { ...DEFAULT_QR_DESIGN, foreground: "#FFFFFF", background: "#B8B8B8" }),
      ).toEqual({
        code: "qr_low_contrast",
        field_errors: { foreground: "qr_low_contrast" },
      });
    });
  });

  describe("refinement con entradas inválidas", () => {
    it("fg inválido con bg válido: solo invalid_color, sin qr_low_contrast", () => {
      const result = qrDesignSchema.safeParse({ ...DEFAULT_QR_DESIGN, foreground: "rojo" });
      expect(result.success).toBe(false);
      const codes = result.error?.issues.map((issue) => issue.message);
      expect(codes).toContain("invalid_color");
      expect(codes).not.toContain("qr_low_contrast");
    });

    it("bg inválido con fg válido: solo invalid_color, sin qr_low_contrast", () => {
      const result = qrDesignSchema.safeParse({ ...DEFAULT_QR_DESIGN, background: "#12" });
      expect(result.success).toBe(false);
      const codes = result.error?.issues.map((issue) => issue.message);
      expect(codes).toContain("invalid_color");
      expect(codes).not.toContain("qr_low_contrast");
    });

    it("ambos colores inválidos: solo invalid_color", () => {
      const result = qrDesignSchema.safeParse({ ...DEFAULT_QR_DESIGN, foreground: "rojo", background: "azul" });
      expect(result.success).toBe(false);
      const messages = result.error?.issues.map((issue) => issue.message) ?? [];
      expect(messages.length).toBeGreaterThan(0);
      expect(messages.every((message) => message === "invalid_color")).toBe(true);
    });

    it("título demasiado largo con contraste bajo: contiene invalid_qr_title en title_text", () => {
      const result = qrDesignSchema.safeParse({
        ...VALID_CUSTOM,
        title_text: "x".repeat(41),
        foreground: "#B8B8B8",
      });
      expect(result.success).toBe(false);
      const issues = result.error?.issues ?? [];
      expect(issues).toContainEqual(expect.objectContaining({ message: "invalid_qr_title", path: ["title_text"] }));
      // Anotación (no exigido por la spec): ¿aparece también qr_low_contrast?
      const alsoLowContrast = issues.some((issue) => issue.message === "qr_low_contrast");
      expect(typeof alsoLowContrast).toBe("boolean");
    });
  });

  describe("cuerpo que no es un objeto", () => {
    it.each(["hola", 1, null, [], true, undefined])("%j → validation_failed sin lanzar", (input) => {
      let error: ReturnType<typeof apiError> | undefined;
      expect(() => {
        error = apiError(qrDesignSchema, input);
      }).not.toThrow();
      expect(error?.code).toBe("validation_failed");
    });
  });
});
