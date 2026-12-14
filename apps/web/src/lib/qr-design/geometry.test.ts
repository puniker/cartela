import { DEFAULT_QR_DESIGN, QR_ICON_SIZE_MAX, type QrDesign } from "@cartela/shared/qr";
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";

import { buildQrGeometry, QR_UNITS_PER_MODULE, type QrGeometry } from "./geometry";
import { alignmentPatternCenters, createQrMatrix, QR_QUIET_ZONE } from "./matrix";
import { normalizeSvgPath } from "./path";

const U = QR_UNITS_PER_MODULE;
const Q = QR_QUIET_ZONE;
const URL_CARTA = "https://carta.example.test/c/bar-pepe";

function design(overrides: Partial<QrDesign> = {}): QrDesign {
  return { ...DEFAULT_QR_DESIGN, ...overrides };
}

/** Reconstruye los módulos dibujados (fila, columna) a partir de `modulesPath`. */
function drawnModules(geometry: QrGeometry, style: QrDesign["module_style"]): Set<string> {
  const out = new Set<string>();
  const symbolTop = geometry.symbol.y / U; // en módulos
  const path = geometry.modulesPath;
  if (!path) return out;

  if (style === "dots") {
    // Círculo: M(cx + r) cy → x = (Q + c + 1)·U, y = (symbolTop + Q + r + 0,5)·U.
    for (const m of path.matchAll(/M(-?[\d.]+) (-?[\d.]+)c/g)) {
      const x = Number(m[1]);
      const y = Number(m[2]);
      const col = Math.round((x - 5) / U - 0.5 - Q);
      const row = Math.round((y - 5) / U - symbolTop - Q);
      out.add(`${row},${col}`);
    }
    return out;
  }

  // square y rounded: un subpath por tramo horizontal de 1 módulo de alto.
  for (const sub of path.split("Z")) {
    const m = /^M(-?[\d.]+) (-?[\d.]+)/.exec(sub);
    const h = /H(-?[\d.]+)/.exec(sub);
    if (!m || !h) continue;
    const x = Number(m[1]);
    const y = Number(m[2]);
    const xEnd = Number(h[1]);
    const row = Math.round(y / U - symbolTop - Q);
    const first = Math.floor(x / U) - Q;
    const last = Math.ceil(xEnd / U) - Q - 1;
    for (let col = first; col <= last; col++) out.add(`${row},${col}`);
  }
  return out;
}

/** Zonas que el icono nunca puede tapar (sin contar los patrones de alineación interiores). */
function inReservedZone(row: number, col: number, n: number, version: number): boolean {
  if ((row < 8 && col < 8) || (row < 8 && col >= n - 8) || (row >= n - 8 && col < 8)) return true; // ojos + separadores
  if (row === 6 || col === 6) return true; // temporización
  if (row === 8 && (col <= 8 || col >= n - 8)) return true; // formato horizontal
  if (col === 8 && (row <= 8 || row >= n - 7)) return true; // formato vertical
  if (version >= 7) {
    if (row <= 5 && col >= n - 11 && col <= n - 9) return true; // versión
    if (col <= 5 && row >= n - 11 && row <= n - 9) return true;
  }
  if (Math.abs(row - (n - 7)) <= 2 && Math.abs(col - (n - 7)) <= 2) return true; // alineación inferior derecha
  return false;
}

type Analysis = {
  geometry: QrGeometry;
  n: number;
  drawn: Set<string>;
  darkNonEye: Set<string>;
  excavated: Set<string>;
  /** Radio (Chebyshev, desde el centro) de la zona excavada observada; -1 si no hay excavación. */
  radius: number;
};

/** Comprueba la geometría contra la matriz de `qrcode` y devuelve lo observado. */
function analyze(url: string, d: QrDesign): Analysis {
  const geometry = buildQrGeometry(url, d, { hasLogo: true });
  const qr = QRCode.create(url, { errorCorrectionLevel: geometry.ecc });
  const n = qr.modules.size;
  const middle = (n - 1) / 2;
  const isEye = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

  const darkNonEye = new Set<string>();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!isEye(r, c) && qr.modules.get(r, c) === 1) darkNonEye.add(`${r},${c}`);
    }
  }
  const drawn = drawnModules(geometry, d.module_style);
  const excavated = new Set([...darkNonEye].filter((key) => !drawn.has(key)));
  let radius = -1;
  for (const key of excavated) {
    const [r, c] = key.split(",").map(Number) as [number, number];
    radius = Math.max(radius, Math.abs(r - middle), Math.abs(c - middle));
  }
  return { geometry, n, drawn, darkNonEye, excavated, radius };
}

function expectGeometryMatchesMatrix(url: string, d: QrDesign) {
  const { geometry, n, drawn, darkNonEye, excavated, radius } = analyze(url, d);
  const qr = QRCode.create(url, { errorCorrectionLevel: geometry.ecc });
  const middle = (n - 1) / 2;
  const isEye = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const matrix = createQrMatrix(url, d);

  // a) Mismo tamaño y versión que la matriz real.
  expect(geometry.modules).toBe(qr.modules.size);
  expect(geometry.version).toBe(qr.version);

  // b) Todo lo dibujado es oscuro y está fuera de los ojos.
  for (const key of drawn) {
    const [r, c] = key.split(",").map(Number) as [number, number];
    expect(r >= 0 && c >= 0 && r < n && c < n).toBe(true);
    expect(isEye(r, c)).toBe(false);
    expect(qr.modules.get(r, c)).toBe(1);
  }

  // c) Todo oscuro fuera de los ojos está dibujado, salvo lo excavado (nada sin icono).
  for (const key of darkNonEye) {
    if (!excavated.has(key)) expect(drawn.has(key)).toBe(true);
  }
  if (geometry.icon === null) {
    expect(excavated.size).toBe(0);
  } else {
  }

  // d) Lo excavado es un cuadrado centrado en (n-1)/2 y ninguno toca zonas protegidas.
  if (geometry.icon) expect(radius).toBeGreaterThanOrEqual(0); // el icono tapa algún módulo oscuro
  if (radius >= 0) {
    for (const key of darkNonEye) {
      const [r, c] = key.split(",").map(Number) as [number, number];
      const inside = Math.max(Math.abs(r - middle), Math.abs(c - middle)) <= radius;
      if (inside) expect(excavated.has(key)).toBe(true);
    }
  }
  for (const key of excavated) {
    const [r, c] = key.split(",").map(Number) as [number, number];
    expect(inReservedZone(r, c, n, qr.version)).toBe(false);
    expect(matrix.isProtected(r, c)).toBe(false);
  }

  // e) Área excavada y tamaño del icono acotados por el 30 % del lado.
  if (radius >= 0) expect(2 * radius + 1).toBeLessThanOrEqual(0.3 * n + 3);
  if (geometry.icon) expect(geometry.icon.size / U).toBeLessThanOrEqual(0.3 * n + 0.01);

  return { geometry, n, radius };
}

/** Puntos (x, y) de los segmentos del path de los ojos, en unidades del lienzo. */
function eyeBoxes(geometry: QrGeometry) {
  const n = geometry.modules;
  const boxes = [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ].map(([row, col]) => ({
    x0: (Q + col!) * U,
    x1: (Q + col! + 7) * U,
    y0: geometry.symbol.y + (Q + row!) * U,
    y1: geometry.symbol.y + (Q + row! + 7) * U,
  }));
  return boxes;
}

const EPS = 0.01;

describe("alignmentPatternCenters (ISO/IEC 18004, anexo E)", () => {
  it.each([
    [1, []],
    [2, [6, 18]],
    [7, [6, 22, 38]],
    [14, [6, 26, 46, 66]],
    [16, [6, 26, 50, 74]],
    [22, [6, 26, 50, 74, 98]],
    [32, [6, 34, 60, 86, 112, 138]],
    [36, [6, 24, 50, 76, 102, 128, 154]],
    [40, [6, 30, 58, 86, 114, 142, 170]],
  ])("la versión %i tiene los centros %j", (version, centers) => {
    expect(alignmentPatternCenters(version)).toEqual(centers);
  });
});

describe("buildQrGeometry: determinismo y tamaño", () => {
  it("dos construcciones con la misma entrada son iguales", () => {
    const d = design({ module_style: "dots", icon: "preset" });
    expect(buildQrGeometry(URL_CARTA, d, { hasLogo: false })).toEqual(buildQrGeometry(URL_CARTA, d, { hasLogo: false }));
  });

  it.each([
    ["sin icono", design({ icon: "none" }), "Q"],
    ["diseño por defecto, con el símbolo de Cartela", DEFAULT_QR_DESIGN, "H"],
  ] as const)("el lado del símbolo y la versión coinciden con qrcode (%s)", (_name, d, ecc) => {
    const g = buildQrGeometry(URL_CARTA, d, { hasLogo: false });
    const qr = QRCode.create(URL_CARTA, { errorCorrectionLevel: ecc });
    expect(g.modules).toBe(qr.modules.size);
    expect(g.version).toBe(qr.version);
    expect(g.ecc).toBe(ecc);
  });

  it("el diseño por defecto lleva el icono cartela", () => {
    expect(buildQrGeometry(URL_CARTA, DEFAULT_QR_DESIGN, { hasLogo: false }).icon).toMatchObject({ kind: "preset", preset: "cartela" });
  });
});

describe("decodificabilidad de la geometría (sin decodificador)", () => {
  const LONG_URL = `https://carta.example.test/c/${"a".repeat(45)}`;

  const cases: [string, string, QrDesign][] = [
    ["sin icono (Q)", URL_CARTA, design({ icon: "none" })],
    ["por defecto (H, símbolo de Cartela)", URL_CARTA, DEFAULT_QR_DESIGN],
    [
      "dots + marcos y centros circulares + preset 0,25",
      URL_CARTA,
      design({ module_style: "dots", eye_frame_style: "circle", eye_dot_style: "circle", icon: "preset", icon_size: 0.25 }),
    ],
    ["rounded + preset 0,30", URL_CARTA, design({ module_style: "rounded", icon: "preset", icon_size: 0.3 })],
    ["URL larga (versión ≥ 7) con icono 0,30", LONG_URL, design({ icon: "preset", icon_size: 0.3 })],
  ];

  describe.each(cases)("%s", (_name, url, base) => {
    it("la versión de la URL de este caso es la esperada", () => {
      if (url === LONG_URL) expect(buildQrGeometry(url, base, { hasLogo: false }).version).toBeGreaterThanOrEqual(7);
    });

    it.each([
      ["sin título", "none" as const],
      ["con título arriba", "top" as const],
    ])("cumple a)–f) %s", (_label, position) => {
      const d = design({ ...base, title_text: position === "none" ? "" : "Carta", title_position: position });
      const { geometry } = expectGeometryMatchesMatrix(url, d);
      if (position === "top") expect(geometry.symbol.y).toBeGreaterThan(0);
      else expect(geometry.symbol.y).toBe(0);

      // f) Los ojos están en las tres esquinas y no hay ningún punto fuera de sus cajas.
      expect(geometry.eyesPath.length).toBeGreaterThan(0);
      const points = normalizeSvgPath(geometry.eyesPath).flatMap((seg) =>
        seg.op === "Z" ? [] : [{ x: seg.x, y: seg.y }],
      );
      const boxes = eyeBoxes(geometry);
      const inBox = (p: { x: number; y: number }, b: (typeof boxes)[number]) =>
        p.x >= b.x0 - EPS && p.x <= b.x1 + EPS && p.y >= b.y0 - EPS && p.y <= b.y1 + EPS;
      for (const p of points) expect(boxes.some((b) => inBox(p, b))).toBe(true);
      for (const b of boxes) expect(points.some((p) => inBox(p, b))).toBe(true);
    });
  });

  it("el icono de la URL larga (versión ≥ 7) existe y respeta las zonas protegidas", () => {
    const g = expectGeometryMatchesMatrix(LONG_URL, design({ icon: "preset", icon_size: 0.3 })).geometry;
    expect(g.icon).not.toBeNull();
    expect(g.version).toBeGreaterThanOrEqual(7);
  });
});

describe("límites del icono", () => {
  it.each([0.12, 0.22, 0.3])("icon_size %s: icon.size/10 ≤ icon_size·n + 0,01", (size) => {
    const g = buildQrGeometry(URL_CARTA, design({ icon: "preset", icon_size: size }), { hasLogo: false });
    expect(g.icon).not.toBeNull();
    expect(g.icon!.size / U).toBeLessThanOrEqual(size * g.modules + 0.01);
  });

  it("un icon_size fuera de rango (0,5) se limita a 0,30", () => {
    const clamped = buildQrGeometry(URL_CARTA, design({ icon: "preset", icon_size: 0.5 }), { hasLogo: false });
    const max = buildQrGeometry(URL_CARTA, design({ icon: "preset", icon_size: QR_ICON_SIZE_MAX }), { hasLogo: false });
    expect(clamped).toEqual(max);
    expect(clamped.icon!.size / U).toBeLessThanOrEqual(0.3 * clamped.modules + 0.01);
  });

  it("versión 1 con icono al 0,30 se reduce por la temporización (icon < 0,30·21)", () => {
    const { geometry, n } = expectGeometryMatchesMatrix("ABC", design({ icon: "preset", icon_size: 0.3 }));
    expect(n).toBe(21);
    expect(geometry.version).toBe(1);
    expect(geometry.icon).not.toBeNull();
    expect(geometry.icon!.size / U).toBeLessThan(0.3 * 21);
  });

  it.each([3, 20, 40, 60, 90, 150])("barrido: URL de %i caracteres con 0,12, 0,25 y 0,30", (length) => {
    const url = "x".repeat(length);
    for (const size of [0.12, 0.25, 0.3]) {
      const { geometry, n } = expectGeometryMatchesMatrix(url, design({ icon: "preset", icon_size: size }));
      expect(geometry.icon).not.toBeNull();
      expect(geometry.icon!.size / U).toBeLessThanOrEqual(size * n + 0.01);
    }
  });

  it("icon logo sin logo → icon null y ECC H", () => {
    const g = buildQrGeometry(URL_CARTA, design({ icon: "logo" }), { hasLogo: false });
    expect(g.icon).toBeNull();
    expect(g.ecc).toBe("H");
  });

  it("icon logo con logo → kind logo", () => {
    const g = buildQrGeometry(URL_CARTA, design({ icon: "logo" }), { hasLogo: true });
    expect(g.icon?.kind).toBe("logo");
  });

  it("la placa contiene la caja del icono", () => {
    const g = buildQrGeometry(URL_CARTA, design({ icon: "preset", icon_size: 0.25 }), { hasLogo: false });
    const { icon } = g;
    expect(icon).not.toBeNull();
    const { plate } = icon!;
    expect(plate.x).toBeLessThanOrEqual(icon!.x + EPS);
    expect(plate.y).toBeLessThanOrEqual(icon!.y + EPS);
    expect(plate.x + plate.size).toBeGreaterThanOrEqual(icon!.x + icon!.size - EPS);
    expect(plate.y + plate.size).toBeGreaterThanOrEqual(icon!.y + icon!.size - EPS);
  });
});
