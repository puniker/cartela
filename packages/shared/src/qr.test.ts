import { describe, expect, it } from "vitest";

import {
  DEFAULT_QR_DESIGN,
  assessQrLegibility,
  contrastRatio,
  qrErrorCorrectionLevel,
  relativeLuminance,
  type QrDesign,
} from "./qr";

/** Diseño por defecto con overrides; el resto de campos quedan como en `DEFAULT_QR_DESIGN`. */
function design(overrides: Partial<QrDesign>): QrDesign {
  return { ...DEFAULT_QR_DESIGN, ...overrides };
}

describe("qr", () => {
  it("ECC: H con icono, Q sin icono", () => {
    expect(qrErrorCorrectionLevel({ icon: "none" })).toBe("Q");
    expect(qrErrorCorrectionLevel({ icon: "logo" })).toBe("H");
    expect(qrErrorCorrectionLevel({ icon: "preset" })).toBe("H");
  });

  it("el diseño por defecto lleva el símbolo de Cartela en el centro (ECC H) y está congelado", () => {
    expect(DEFAULT_QR_DESIGN).toMatchObject({ icon: "preset", icon_preset: "cartela" });
    expect(qrErrorCorrectionLevel(DEFAULT_QR_DESIGN)).toBe("H");
    expect(Object.isFrozen(DEFAULT_QR_DESIGN)).toBe(true);
  });

  describe("relativeLuminance", () => {
    it("devuelve 0 para negro y 1 para blanco", () => {
      expect(relativeLuminance("#000000")).toBe(0);
      expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 10);
    });

    it.each([
      ["#FF0000", 0.2126],
      ["#00FF00", 0.7152],
      ["#0000FF", 0.0722],
      ["#808080", 0.2159],
    ])("el color %s tiene luminancia relativa ≈ %s", (hex, expected) => {
      expect(relativeLuminance(hex)).toBeCloseTo(expected, 4);
    });

    it("no distingue mayúsculas de minúsculas", () => {
      expect(relativeLuminance("#abcdef")).toBe(relativeLuminance("#ABCDEF"));
    });

    it.each([
      ["#FFF", "forma corta"],
      ["FFFFFF", "sin almohadilla"],
      ["#GGGGGG", "dígitos no hexadecimales"],
      ["", "cadena vacía"],
      [" #FFFFFF", "espacio al principio"],
      ["#FFFFFF ", "espacio al final"],
      ["#FFFFFFF", "siete dígitos"],
    ])("lanza RangeError con %j (%s)", (hex) => {
      expect(() => relativeLuminance(hex)).toThrow(RangeError);
    });
  });

  describe("contrastRatio", () => {
    it("negro sobre blanco da 21", () => {
      expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 10);
    });

    it("un color contra sí mismo da 1", () => {
      expect(contrastRatio("#1F4E79", "#1F4E79")).toBe(1);
      expect(contrastRatio("#000000", "#000000")).toBe(1);
    });

    it.each([
      ["#000000", "#FFFFFF"],
      ["#1F4E79", "#FFFFFF"],
      ["#B8B8B8", "#808080"],
      ["#FF0000", "#00FF00"],
    ])("es simétrica para %s y %s", (a, b) => {
      expect(contrastRatio(a, b)).toBe(contrastRatio(b, a));
    });

    it("#767676 sobre blanco ≈ 4.54 y #FF0000 sobre blanco ≈ 3.998", () => {
      expect(contrastRatio("#767676", "#FFFFFF")).toBeCloseTo(4.54, 2);
      expect(contrastRatio("#FF0000", "#FFFFFF")).toBeCloseTo(3.998, 2);
    });

    it("#777777 sobre blanco ≈ 4.48 y es igual en minúsculas", () => {
      expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
      expect(contrastRatio("#1f4e79", "#ffffff")).toBe(contrastRatio("#1F4E79", "#FFFFFF"));
    });

    it("el resultado está siempre en [1, 21]", () => {
      const samples = ["#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", "#808080", "#B8B8B8", "#1F4E79"];
      for (const a of samples) {
        for (const b of samples) {
          const ratio = contrastRatio(a, b);
          expect(ratio).toBeGreaterThanOrEqual(1);
          expect(ratio).toBeLessThanOrEqual(21);
        }
      }
    });

    it.each([
      ["#FFF", "#FFFFFF"],
      ["#FFFFFF", "FFFFFF"],
      ["#GGGGGG", "#000000"],
      ["#000000", ""],
    ])("lanza RangeError si alguno de los colores no es válido (%j, %j)", (a, b) => {
      expect(() => contrastRatio(a, b)).toThrow(RangeError);
    });
  });

  describe("assessQrLegibility", () => {
    it("el diseño por defecto está en ok, con contraste 21 y sin avisos", () => {
      expect(assessQrLegibility(DEFAULT_QR_DESIGN, { hasLogo: false })).toEqual({
        level: "ok",
        contrast: 21,
        issues: [],
      });
    });

    describe("cada código aislado", () => {
      it("low_contrast: contraste < 2 es error", () => {
        expect(assessQrLegibility(design({ foreground: "#B8B8B8" }), { hasLogo: false })).toEqual({
          level: "error",
          contrast: expect.closeTo(1.9837, 3),
          issues: [{ code: "low_contrast", severity: "error" }],
        });
      });

      it("contrast_below_recommended: contraste entre 2 y 4 es aviso", () => {
        expect(assessQrLegibility(design({ foreground: "#808080" }), { hasLogo: false })).toMatchObject({
          level: "warning",
          issues: [{ code: "contrast_below_recommended", severity: "warning" }],
        });
      });

      it("inverted: módulos más claros que el fondo es aviso (contraste 21)", () => {
        expect(
          assessQrLegibility(design({ foreground: "#FFFFFF", background: "#000000" }), { hasLogo: false }),
        ).toEqual({
          level: "warning",
          contrast: expect.closeTo(21, 10),
          issues: [{ code: "inverted", severity: "warning" }],
        });
      });

      it("icon_too_large: icono preset por encima de 0.25 es aviso", () => {
        expect(
          assessQrLegibility(design({ icon: "preset", icon_size: 0.3 }), { hasLogo: false }).issues,
        ).toEqual([{ code: "icon_too_large", severity: "warning" }]);
      });

      it("logo_missing: icono logo sin logo del negocio es aviso; con logo no sale", () => {
        expect(assessQrLegibility(design({ icon: "logo" }), { hasLogo: false })).toEqual({
          level: "warning",
          contrast: expect.closeTo(21, 10),
          issues: [{ code: "logo_missing", severity: "warning" }],
        });
        expect(assessQrLegibility(design({ icon: "logo" }), { hasLogo: true }).issues).toEqual([]);
      });
    });

    describe("exclusión y umbrales", () => {
      it("con contraste < 2 sale low_contrast y NO contrast_below_recommended", () => {
        const codes = assessQrLegibility(design({ foreground: "#B8B8B8" }), { hasLogo: false }).issues.map(
          (issue) => issue.code,
        );
        expect(codes).toContain("low_contrast");
        expect(codes).not.toContain("contrast_below_recommended");
      });

      it.each([
        ["#B7B7B7", "contrast_below_recommended", 2.0056],
        ["#B8B8B8", "low_contrast", 1.9837],
        ["#7F7F7F", undefined, 4.0041],
        ["#808080", "contrast_below_recommended", 3.9494],
      ])("foreground %s sobre blanco: aviso %s (contraste ≈ %s)", (foreground, code, ratio) => {
        const result = assessQrLegibility(design({ foreground }), { hasLogo: false });
        expect(result.contrast).toBeCloseTo(ratio, 3);
        if (code === undefined) {
          expect(result.level).toBe("ok");
          expect(result.issues).toEqual([]);
        } else {
          expect(result.issues.map((issue) => issue.code)).toEqual([code]);
        }
      });

      it("icono de 0.25 con preset no avisa; 0.2501 sí", () => {
        expect(assessQrLegibility(design({ icon: "preset", icon_size: 0.25 }), { hasLogo: false }).issues).toEqual(
          [],
        );
        expect(
          assessQrLegibility(design({ icon: "preset", icon_size: 0.2501 }), { hasLogo: false }).issues.map(
            (issue) => issue.code,
          ),
        ).toEqual(["icon_too_large"]);
      });

      it("con icon none no avisa del tamaño del icono aunque icon_size sea 0.3", () => {
        expect(assessQrLegibility(design({ icon: "none", icon_size: 0.3 }), { hasLogo: false }).issues).toEqual([]);
      });
    });

    describe("combinaciones", () => {
      it("emite todos los avisos a la vez y en el orden del código", () => {
        const result = assessQrLegibility(
          design({ foreground: "#FFFFFF", background: "#808080", icon: "logo", icon_size: 0.3 }),
          { hasLogo: false },
        );
        expect(result.level).toBe("warning");
        expect(result.issues.map((issue) => issue.code)).toEqual([
          "contrast_below_recommended",
          "inverted",
          "icon_too_large",
          "logo_missing",
        ]);
      });

      it("fg oscuro sobre negro: low_contrast e inverted a la vez, level error", () => {
        expect(assessQrLegibility(design({ foreground: "#222222", background: "#000000" }), { hasLogo: false })).toMatchObject(
          {
            level: "error",
            issues: [
              { code: "low_contrast", severity: "error" },
              { code: "inverted", severity: "warning" },
            ],
          },
        );
      });

      it("avisos de contraste y de icono sin low_contrast: level warning", () => {
        expect(
          assessQrLegibility(design({ foreground: "#888888", icon: "logo", icon_size: 0.3 }), { hasLogo: false }).issues.map(
            (issue) => issue.code,
          ),
        ).toEqual(["contrast_below_recommended", "icon_too_large", "logo_missing"]);
      });

      it("low_contrast junto a otros avisos da level error", () => {
        const result = assessQrLegibility(design({ foreground: "#B8B8B8", icon: "logo", icon_size: 0.3 }), {
          hasLogo: false,
        });
        expect(result.level).toBe("error");
        expect(result.issues.map((issue) => issue.code)).toEqual(["low_contrast", "icon_too_large", "logo_missing"]);
      });
    });

    describe("colores no válidos o iguales", () => {
      it("fg igual a bg: low_contrast con contraste 1 y sin inverted", () => {
        expect(assessQrLegibility(design({ foreground: "#123456", background: "#123456" }), { hasLogo: false })).toEqual(
          {
            level: "error",
            contrast: 1,
            issues: [{ code: "low_contrast", severity: "error" }],
          },
        );
      });

      it.each([
        ["#12", "#FFFFFF"],
        ["", "#FFFFFF"],
        ["rojo", "#FFFFFF"],
        ["#000000", "#12"],
        ["#000000", ""],
        ["#000000", "rojo"],
      ])("fg/bg inválidos (%j, %j) no lanzan, contraste 1, low_contrast y sin inverted", (foreground, background) => {
        let result: ReturnType<typeof assessQrLegibility> | undefined;
        expect(() => {
          result = assessQrLegibility(design({ foreground, background }), { hasLogo: false });
        }).not.toThrow();
        expect(result).toEqual({
          level: "error",
          contrast: 1,
          issues: [{ code: "low_contrast", severity: "error" }],
        });
      });

      it("los colores en minúsculas se evalúan igual que en mayúsculas", () => {
        const lower = assessQrLegibility(design({ foreground: "#ffffff", background: "#000000" }), { hasLogo: false });
        const upper = assessQrLegibility(design({ foreground: "#FFFFFF", background: "#000000" }), { hasLogo: false });
        expect(lower).toEqual(upper);
        expect(lower.issues.map((issue) => issue.code)).toEqual(["inverted"]);
      });
    });
  });
});
