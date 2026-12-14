import { QR_ICON_PRESETS } from "@cartela/shared/qr";
import { describe, expect, it } from "vitest";

import { QR_ICON_PATHS, QR_ICON_PRESET_LABELS } from "./icons";
import { formatNumber, normalizeSvgPath, PathBuilder, type PathSegment } from "./path";

function ops(segments: PathSegment[]) {
  return segments.map((s) => s.op);
}

function endPoint(segments: PathSegment[]) {
  const last = segments.at(-1)!;
  if (last.op === "Z") throw new Error("el último segmento es Z");
  return { x: last.x, y: last.y };
}

describe("formatNumber", () => {
  it("redondea a 2 decimales como máximo", () => {
    expect(formatNumber(1.234)).toBe("1.23");
    expect(formatNumber(1.006)).toBe("1.01");
  });

  it("nunca devuelve -0", () => {
    expect(formatNumber(-0.001)).toBe("0");
    expect(formatNumber(-0)).toBe("0");
  });

  it("1,005 se redondea como lo hace el coma flotante (1)", () => {
    expect(formatNumber(1.005)).toBe("1");
  });

  it("los enteros no llevan decimales", () => {
    expect(formatNumber(10)).toBe("10");
    expect(formatNumber(-2.5)).toBe("-2.5");
  });
});

describe("PathBuilder", () => {
  it("rect escribe M, H, V, H, Z con escala 10", () => {
    expect(new PathBuilder(10).rect(1, 2, 3, 4).toString()).toBe("M10 20H40V60H10Z");
  });

  it("rect invertido dibuja en sentido contrario", () => {
    expect(new PathBuilder(10).rect(1, 2, 3, 4, true).toString()).toBe("M10 20V60H40V20Z");
  });

  it("roundedRect con radios 0 es igual que rect", () => {
    const rounded = new PathBuilder(10).roundedRect(1, 2, 3, 4, 0).toString();
    expect(rounded).toBe(new PathBuilder(10).rect(1, 2, 3, 4).toString());
    const perCorner = new PathBuilder(10).roundedRect(1, 2, 3, 4, { tl: 0, tr: 0, br: 0, bl: 0 }).toString();
    expect(perCorner).toBe(rounded);
  });

  it("roundedRect con radio > 0 usa cúbicas y termina en Z", () => {
    const path = new PathBuilder(10).roundedRect(0, 0, 4, 4, 1).toString();
    expect(path).toContain("C");
    expect(path.endsWith("Z")).toBe(true);
    expect(normalizeSvgPath(path).filter((s) => s.op === "C")).toHaveLength(4);
  });

  it("circle empieza en el punto más a la derecha, M(cx+r) cy", () => {
    expect(new PathBuilder(10).circle(5, 5, 2).toString()).toMatch(/^M70 50c/);
  });

  it("circle invertido sigue siendo un único subpath cerrado", () => {
    const path = new PathBuilder(10).circle(5, 5, 2, true).toString();
    expect(path.match(/M/g)).toHaveLength(1);
    expect(path.endsWith("Z")).toBe(true);
  });
});

describe("normalizeSvgPath: comandos absolutos y relativos", () => {
  it("M, h, v, H, z se convierten en M/L/L/L/Z absolutos", () => {
    expect(normalizeSvgPath("M10 10 h5 v5 H10 z")).toEqual([
      { op: "M", x: 10, y: 10 },
      { op: "L", x: 15, y: 10 },
      { op: "L", x: 15, y: 15 },
      { op: "L", x: 10, y: 15 },
      { op: "Z" },
    ]);
  });

  it("m1 1 2 2 → M(1,1) y L(3,3): los pares extra tras m son l relativos", () => {
    expect(normalizeSvgPath("m1 1 2 2")).toEqual([
      { op: "M", x: 1, y: 1 },
      { op: "L", x: 3, y: 3 },
    ]);
  });

  it("tras Z el punto actual vuelve al inicio del subpath", () => {
    const segments = normalizeSvgPath("M5 5 L10 5 Z l1 0");
    expect(segments.at(-1)).toEqual({ op: "L", x: 6, y: 5 });
  });

  it("C relativo: los puntos se suman al punto actual", () => {
    expect(normalizeSvgPath("M10 10 c1 2 3 4 5 6")).toEqual([
      { op: "M", x: 10, y: 10 },
      { op: "C", x1: 11, y1: 12, x2: 13, y2: 14, x: 15, y: 16 },
    ]);
  });

  it("S relativo: refleja el segundo control anterior respecto al punto actual", () => {
    const segments = normalizeSvgPath("M0 0 C1 1 2 2 3 3 s1 2 3 4");
    expect(segments[2]).toEqual({ op: "C", x1: 4, y1: 4, x2: 4, y2: 5, x: 6, y: 7 });
  });

  it("S sin C previo usa el punto actual como primer control", () => {
    const segments = normalizeSvgPath("M2 2 s1 1 2 2");
    expect(segments[1]).toEqual({ op: "C", x1: 2, y1: 2, x2: 3, y2: 3, x: 4, y: 4 });
  });

  it("Q relativo se convierte en cúbica equivalente", () => {
    const curve = normalizeSvgPath("M0 0 q5 0 10 10")[1]!;
    expect(curve.op).toBe("C");
    if (curve.op !== "C") throw new Error("se esperaba C");
    expect(curve.x1).toBeCloseTo(10 / 3, 6);
    expect(curve.y1).toBeCloseTo(0, 6);
    expect(curve.x2).toBeCloseTo(20 / 3, 6);
    expect(curve.y2).toBeCloseTo(10 / 3, 6);
    expect(curve.x).toBe(10);
    expect(curve.y).toBe(10);
  });

  it("T relativo refleja el control de la Q anterior", () => {
    const segments = normalizeSvgPath("M0 0 Q5 0 10 0 t10 0");
    const last = segments[2]!;
    expect(last.op).toBe("C");
    if (last.op !== "C") throw new Error("se esperaba C");
    // Control reflejado de (5,0) respecto a (10,0) → (15,0); fin en (20,0).
    expect(last.x).toBe(20);
    expect(last.y).toBe(0);
    expect(last.x1).toBeCloseTo(10 + (2 / 3) * 5, 6);
    expect(last.x2).toBeCloseTo(20 - (2 / 3) * 5, 6);
  });

  it("T sin Q previa usa el punto actual como control", () => {
    const segments = normalizeSvgPath("M0 0 t10 0");
    const curve = segments[1]!;
    expect(curve.op).toBe("C");
    if (curve.op !== "C") throw new Error("se esperaba C");
    // Control inicial = punto actual (0,0); el de salida es (10,0) reflejado sobre el fin: 10 − 2/3·10.
    expect(curve.x1).toBe(0);
    expect(curve.y1).toBe(0);
    expect(curve.x2).toBeCloseTo(10 - (2 / 3) * 10, 6);
    expect(curve.x).toBe(10);
    expect(curve.y).toBe(0);
  });
});

describe("normalizeSvgPath: arcos", () => {
  it("arco compactado (flags pegados) no lanza y equivale al arco separado", () => {
    const compact = normalizeSvgPath("M2 17a2 2 0 0022 17");
    const spaced = normalizeSvgPath("M2 17a2 2 0 0 0 22 17");
    expect(compact).toEqual(spaced);
    expect(endPoint(compact)).toEqual({ x: 24, y: 34 });
  });

  it("arco con flags pegados a la coordenada (a2 2 0 1122 17)", () => {
    expect(normalizeSvgPath("M0 0a2 2 0 1122 17")).toEqual(normalizeSvgPath("M0 0a2 2 0 1 1 22 17"));
  });

  it("flags seguidos de un decimal (a1 1 0 01.5.5)", () => {
    const segments = normalizeSvgPath("M0 0a1 1 0 01.5.5");
    expect(endPoint(segments)).toEqual({ x: 0.5, y: 0.5 });
  });

  it("semicírculo: 2 cúbicas, termina en (10, 0) y el punto medio está a radio 5 del centro (5, 0)", () => {
    const segments = normalizeSvgPath("M0 0 A5 5 0 0 1 10 0");
    const curves = segments.filter((s): s is Extract<PathSegment, { op: "C" }> => s.op === "C");
    expect(curves).toHaveLength(2);
    expect(curves[1]!.x).toBeCloseTo(10, 9);
    expect(curves[1]!.y).toBeCloseTo(0, 9);
    const mid = curves[0]!;
    expect(Math.hypot(mid.x - 5, mid.y - 0)).toBeGreaterThanOrEqual(5 - 0.01);
    expect(Math.hypot(mid.x - 5, mid.y - 0)).toBeLessThanOrEqual(5 + 0.01);
  });

  it("arco con extremos iguales no produce segmentos", () => {
    expect(normalizeSvgPath("M0 0A5 5 0 0 1 0 0")).toEqual([{ op: "M", x: 0, y: 0 }]);
  });

  it("arco con radio 0 se dibuja como línea", () => {
    expect(normalizeSvgPath("M0 0 A0 5 0 0 1 10 0")).toEqual([
      { op: "M", x: 0, y: 0 },
      { op: "L", x: 10, y: 0 },
    ]);
  });
});

describe("normalizeSvgPath: entradas inválidas", () => {
  it.each(["10 10", "M10", "Mx"])("el path %j lanza", (d) => {
    expect(() => normalizeSvgPath(d)).toThrow();
  });
});

describe("iconos predefinidos", () => {
  it("cada preset de shared tiene paths y etiqueta", () => {
    for (const preset of QR_ICON_PRESETS) {
      expect(QR_ICON_PATHS[preset], preset).toBeDefined();
      expect(QR_ICON_PATHS[preset].length, preset).toBeGreaterThan(0);
      expect(QR_ICON_PRESET_LABELS[preset], preset).toBeTruthy();
    }
  });

  it.each(QR_ICON_PRESETS)("los paths de %s se normalizan sin lanzar, con segmentos y dentro de la caja de 24", (preset) => {
    for (const d of QR_ICON_PATHS[preset]) {
      const segments = normalizeSvgPath(d);
      expect(segments.length, d).toBeGreaterThan(0);
      for (const seg of segments) {
        if (seg.op === "Z") continue;
        const points = seg.op === "C" ? [seg.x1, seg.x2, seg.x] : [seg.x];
        const ys = seg.op === "C" ? [seg.y1, seg.y2, seg.y] : [seg.y];
        for (const v of [...points, ...ys]) {
          expect(v).toBeGreaterThanOrEqual(-1);
          expect(v).toBeLessThanOrEqual(25);
        }
      }
    }
  });

  it("el primer segmento de cada icono es un M", () => {
    for (const preset of QR_ICON_PRESETS) {
      expect(ops(normalizeSvgPath(QR_ICON_PATHS[preset][0]!))[0]).toBe("M");
    }
  });
});
