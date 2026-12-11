import { qrErrorCorrectionLevel, type QrDesign } from "@cartela/shared/qr";
import QRCode from "qrcode";

/*
 * Matriz del QR (módulos oscuros y patrones de función). Módulo puro: válido en cliente
 * (vista previa del editor) y en servidor (descargas). `qrcode` solo calcula la matriz; el
 * dibujo es nuestro (`geometry.ts` y `render-svg.ts`).
 */

/**
 * Zona de silencio en módulos. 4 es lo que pide la norma (ISO/IEC 18004) y lo que necesitan
 * los lectores con fondos impresos alrededor (carteles, portamenús).
 */
export const QR_QUIET_ZONE = 4;

/**
 * Opciones de `qrcode` para el QR sin diseño (resumen del panel). La zona de silencio es la
 * misma que la del editor.
 */
export const QR_OPTIONS = {
  errorCorrectionLevel: "Q",
  margin: QR_QUIET_ZONE,
  color: { dark: "#000000", light: "#FFFFFF" },
} as const;

export type QrMatrix = {
  /** Lado del símbolo en módulos (sin zona de silencio). */
  size: number;
  version: number;
  ecc: "Q" | "H";
  /** `true` si el módulo (fila, columna) es oscuro. */
  isDark(row: number, col: number): boolean;
  /** Módulos de los tres ojos (7×7), que se dibujan aparte. */
  isEye(row: number, col: number): boolean;
  /**
   * Módulos que el icono central no puede tapar nunca: ojos y separadores, temporización,
   * información de formato y de versión y los patrones de alineación de los bordes (el de
   * abajo a la derecha es el que usan los lectores para corregir la perspectiva).
   */
  isProtected(row: number, col: number): boolean;
};

/**
 * Centros de los patrones de alineación (misma fórmula que la norma y que `qrcode`).
 * Versión 1: ninguno.
 */
export function alignmentPatternCenters(version: number): number[] {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const size = version * 4 + 17;
  const interval = size === 145 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2;
  const positions = [size - 7];
  for (let i = 1; i < count - 1; i++) positions[i] = positions[i - 1]! - interval;
  positions.push(6);
  return positions.reverse();
}

export function createQrMatrix(url: string, design: Pick<QrDesign, "icon">): QrMatrix {
  const ecc = qrErrorCorrectionLevel(design);
  const qr = QRCode.create(url, { errorCorrectionLevel: ecc });
  const { size, data, reservedBit } = qr.modules;

  // Patrones de alineación interiores (versión ≥ 7: uno queda en el centro exacto). Los
  // lectores habituales solo usan el más cercano a la esquina inferior derecha; si no se
  // permitiera taparlos, ningún QR de versión ≥ 7 podría llevar icono.
  const interior = new Uint8Array(size * size);
  const centers = alignmentPatternCenters(qr.version);
  const edge = (c: number) => c === 6 || c === size - 7;
  for (const r of centers) {
    for (const c of centers) {
      if (edge(r) || edge(c)) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) interior[(r + dr) * size + (c + dc)] = 1;
    }
  }

  const isEye = (row: number, col: number) =>
    (row < 7 && col < 7) || (row < 7 && col >= size - 7) || (row >= size - 7 && col < 7);

  return {
    size,
    version: qr.version,
    ecc,
    isDark: (row, col) => data[row * size + col] === 1,
    isEye,
    isProtected: (row, col) => {
      // Ojos + separador (8×8 en cada esquina) aunque `qrcode` no marque todo como reservado.
      if ((row < 8 && col < 8) || (row < 8 && col >= size - 8) || (row >= size - 8 && col < 8)) return true;
      const index = row * size + col;
      return reservedBit[index] === 1 && interior[index] === 0;
    },
  };
}
