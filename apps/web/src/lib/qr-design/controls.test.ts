import { DEFAULT_QR_DESIGN, type QrDesign } from "@cartela/shared/qr";
import { describe, expect, it } from "vitest";

import {
  QR_DOT_SHAPES,
  QR_POSTER_SIZE_LABELS,
  qrCenterChoiceOf,
  qrCenterOptions,
  qrDotShapeOf,
  qrTitleFieldValue,
  withCenterChoice,
  withDotShape,
  withTitleText,
} from "./controls";
import { QR_POSTER_IDS } from "./posters";

const base: QrDesign = { ...DEFAULT_QR_DESIGN };

describe("forma de los puntos", () => {
  it("aplica módulos y ojos a juego", () => {
    expect(withDotShape(base, "dots")).toMatchObject({ module_style: "dots", eye_frame_style: "circle", eye_dot_style: "circle" });
    expect(withDotShape(base, "rounded")).toMatchObject({
      module_style: "rounded",
      eye_frame_style: "rounded",
      eye_dot_style: "rounded",
    });
    expect(withDotShape({ ...base, module_style: "dots" }, "square")).toMatchObject({
      module_style: "square",
      eye_frame_style: "square",
      eye_dot_style: "square",
    });
  });

  it("marca la de los módulos aunque los ojos no casen", () => {
    expect(qrDotShapeOf({ ...base, module_style: "rounded" })).toBe("rounded");
  });

  it("tres formas con nombre en castellano", () => {
    expect(QR_DOT_SHAPES.map((s) => s.label)).toEqual(["Cuadrados", "Redondeados", "Puntos"]);
  });
});

describe("texto encima del código", () => {
  it("el campo muestra el título solo si se ve", () => {
    expect(qrTitleFieldValue({ title_position: "none", title_text: "Guardado" })).toBe("");
    expect(qrTitleFieldValue({ title_position: "top", title_text: "Carta" })).toBe("Carta");
  });

  it("con texto se muestra arriba (o donde estuviera)", () => {
    expect(withTitleText(base, "Carta · Menu")).toMatchObject({ title_text: "Carta · Menu", title_position: "top" });
    expect(withTitleText({ ...base, title_position: "bottom", title_text: "a" }, "b")).toMatchObject({
      title_text: "b",
      title_position: "bottom",
    });
  });

  it("vacío (o solo espacios) → sin título", () => {
    expect(withTitleText({ ...base, title_position: "top", title_text: "x" }, "  ")).toMatchObject({
      title_position: "none",
    });
  });

  it("recorta al máximo de caracteres", () => {
    expect(withTitleText(base, "x".repeat(60)).title_text).toHaveLength(40);
  });
});

describe("centro del código", () => {
  it("elección actual", () => {
    expect(qrCenterChoiceOf({ icon: "none", icon_preset: "copa" })).toBe("none");
    expect(qrCenterChoiceOf({ icon: "logo", icon_preset: "copa" })).toBe("logo");
    expect(qrCenterChoiceOf({ icon: "preset", icon_preset: "copa" })).toBe("copa");
  });

  it("opciones del diseño: Cartela, Cubiertos y Sin icono", () => {
    expect(qrCenterOptions({ icon: "none", icon_preset: "cubiertos" })).toEqual([
      { value: "cartela", label: "Cartela" },
      { value: "cubiertos", label: "Cubiertos" },
      { value: "none", label: "Sin icono" },
    ]);
  });

  it("el diseño por defecto marca Cartela, que ya está entre las opciones", () => {
    expect(qrCenterChoiceOf(DEFAULT_QR_DESIGN)).toBe("cartela");
    expect(qrCenterOptions(DEFAULT_QR_DESIGN).map((o) => o.value)).toEqual(["cartela", "cubiertos", "none"]);
  });

  it("conserva la del diseño guardado si es otra (logo o un icono anterior)", () => {
    const withLogo = qrCenterOptions({ icon: "logo", icon_preset: "cubiertos" });
    expect(withLogo.at(-2)).toEqual({ value: "logo", label: "Tu logo" });
    const withCopa = qrCenterOptions({ icon: "preset", icon_preset: "copa" });
    expect(withCopa.at(-2)).toEqual({ value: "copa", label: "Copa" });
    expect(withCopa.at(-1)).toEqual({ value: "none", label: "Sin icono" });
  });

  it("aplica la elección", () => {
    expect(withCenterChoice(base, "cubiertos")).toMatchObject({ icon: "preset", icon_preset: "cubiertos" });
    expect(withCenterChoice({ ...base, icon: "none" }, "cartela")).toMatchObject({ icon: "preset", icon_preset: "cartela" });
    expect(withCenterChoice({ ...base, icon: "preset" }, "none")).toMatchObject({ icon: "none" });
    expect(withCenterChoice(base, "logo")).toMatchObject({ icon: "logo" });
  });
});

describe("QR_POSTER_SIZE_LABELS", () => {
  it("un tamaño por cartel", () => {
    expect(Object.keys(QR_POSTER_SIZE_LABELS).sort()).toEqual([...QR_POSTER_IDS].sort());
  });
});
