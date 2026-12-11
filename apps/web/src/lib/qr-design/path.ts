/*
 * Paths SVG: construcción (formas del QR) y normalización (para el PDF). Módulo puro.
 *
 * - `PathBuilder` escribe paths solo con `M`, `H`, `V`, `L`, `C`, `c` y `Z` (sin arcos), con
 *   números redondeados a 2 decimales: el resultado es determinista y compacto.
 * - `normalizeSvgPath` convierte cualquier path SVG (también los de lucide, con arcos y flags
 *   compactados como `a2 2 0 0022 17`) en segmentos absolutos `M`/`L`/`C`/`Z`, que el PDF
 *   dibuja con operadores nativos.
 */

/** Constante de la aproximación de un cuarto de círculo con una cúbica. */
const KAPPA = 0.5522847498;

/** Número con 2 decimales como máximo, sin ceros sobrantes ni `-0`. */
export function formatNumber(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

export type CornerRadii = { tl: number; tr: number; br: number; bl: number };

/**
 * Constructor de paths. Las coordenadas de entrada se multiplican por `scale` (p. ej. 10
 * unidades por módulo del QR). `reverse` dibuja la figura en sentido antihorario: con la regla
 * de relleno `nonzero`, una figura invertida dentro de otra hace de hueco (marco de los ojos).
 */
export class PathBuilder {
  private readonly parts: string[] = [];

  constructor(private readonly scale = 1) {}

  private n(value: number): string {
    return formatNumber(value * this.scale);
  }

  get isEmpty(): boolean {
    return this.parts.length === 0;
  }

  toString(): string {
    return this.parts.join("");
  }

  rect(x: number, y: number, w: number, h: number, reverse = false): this {
    if (reverse) {
      this.parts.push(`M${this.n(x)} ${this.n(y)}V${this.n(y + h)}H${this.n(x + w)}V${this.n(y)}Z`);
    } else {
      this.parts.push(`M${this.n(x)} ${this.n(y)}H${this.n(x + w)}V${this.n(y + h)}H${this.n(x)}Z`);
    }
    return this;
  }

  /** Rectángulo con un radio por esquina (0 = esquina recta). */
  roundedRect(x: number, y: number, w: number, h: number, radii: CornerRadii | number, reverse = false): this {
    const r = typeof radii === "number" ? { tl: radii, tr: radii, br: radii, bl: radii } : radii;
    const max = Math.min(w, h) / 2;
    const tl = Math.min(r.tl, max);
    const tr = Math.min(r.tr, max);
    const br = Math.min(r.br, max);
    const bl = Math.min(r.bl, max);
    if (tl === 0 && tr === 0 && br === 0 && bl === 0) return this.rect(x, y, w, h, reverse);

    const n = (v: number) => this.n(v);
    const right = x + w;
    const bottom = y + h;
    const out: string[] = [];
    // Esquina de (x0, y0) a (x1, y1), con los puntos de control en la dirección de los lados.
    const corner = (radius: number, x0: number, y0: number, cx0: number, cy0: number, cx1: number, cy1: number, x1: number, y1: number) => {
      if (radius === 0) return;
      out.push(`C${n(x0 + (cx0 - x0) * KAPPA)} ${n(y0 + (cy0 - y0) * KAPPA)} ${n(x1 + (cx1 - x1) * KAPPA)} ${n(y1 + (cy1 - y1) * KAPPA)} ${n(x1)} ${n(y1)}`);
    };

    if (!reverse) {
      out.push(`M${n(x + tl)} ${n(y)}H${n(right - tr)}`);
      corner(tr, right - tr, y, right, y, right, y, right, y + tr);
      out.push(`V${n(bottom - br)}`);
      corner(br, right, bottom - br, right, bottom, right, bottom, right - br, bottom);
      out.push(`H${n(x + bl)}`);
      corner(bl, x + bl, bottom, x, bottom, x, bottom, x, bottom - bl);
      out.push(`V${n(y + tl)}`);
      corner(tl, x, y + tl, x, y, x, y, x + tl, y);
    } else {
      out.push(`M${n(x + tl)} ${n(y)}`);
      corner(tl, x + tl, y, x, y, x, y, x, y + tl);
      out.push(`V${n(bottom - bl)}`);
      corner(bl, x, bottom - bl, x, bottom, x, bottom, x + bl, bottom);
      out.push(`H${n(right - br)}`);
      corner(br, right - br, bottom, right, bottom, right, bottom, right, bottom - br);
      out.push(`V${n(y + tr)}`);
      corner(tr, right, y + tr, right, y, right, y, right - tr, y);
    }
    out.push("Z");
    this.parts.push(out.join(""));
    return this;
  }

  /** Círculo con cuatro cúbicas relativas (compacto: los puntos sueltos son miles). */
  circle(cx: number, cy: number, r: number, reverse = false): this {
    const n = (v: number) => this.n(v);
    const k = r * KAPPA;
    const s = reverse ? -1 : 1;
    // Empieza en el punto más a la derecha; sentido horario (en pantalla) salvo `reverse`.
    this.parts.push(
      `M${n(cx + r)} ${n(cy)}` +
        `c${n(0)} ${n(s * k)} ${n(k - r)} ${n(s * r)} ${n(-r)} ${n(s * r)}` +
        `c${n(-k)} ${n(0)} ${n(-r)} ${n(s * (k - r))} ${n(-r)} ${n(-s * r)}` +
        `c${n(0)} ${n(-s * k)} ${n(r - k)} ${n(-s * r)} ${n(r)} ${n(-s * r)}` +
        `c${n(k)} ${n(0)} ${n(r)} ${n(s * (r - k))} ${n(r)} ${n(s * r)}Z`,
    );
    return this;
  }
}

// -----------------------------------------------------------------------------
// Normalización (para el PDF)
// -----------------------------------------------------------------------------

export type PathSegment =
  | { op: "M"; x: number; y: number }
  | { op: "L"; x: number; y: number }
  | { op: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { op: "Z" };

const ARG_COUNT: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Tokeniza un path SVG; en los arcos, los flags pueden ir pegados (`0022` = 0, 0, 22). */
function tokenize(d: string): { cmd: string; args: number[] }[] {
  const commands: { cmd: string; args: number[] }[] = [];
  const number = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;
  let i = 0;
  let current: { cmd: string; args: number[] } | null = null;
  while (i < d.length) {
    const ch = d[i]!;
    if (/[MmLlHhVvCcSsQqTtAaZz]/.test(ch)) {
      current = { cmd: ch, args: [] };
      commands.push(current);
      i++;
      continue;
    }
    if (/[\s,]/.test(ch)) {
      i++;
      continue;
    }
    if (!current) throw new Error("Path SVG no válido: empieza sin comando");
    const isArc = current.cmd === "A" || current.cmd === "a";
    const position = current.args.length % 7;
    if (isArc && (position === 3 || position === 4) && (ch === "0" || ch === "1")) {
      current.args.push(ch === "1" ? 1 : 0);
      i++;
      continue;
    }
    const match = number.exec(d.slice(i));
    if (!match) throw new Error(`Path SVG no válido cerca de "${d.slice(i, i + 10)}"`);
    current.args.push(Number(match[0]));
    i += match[0].length;
  }
  return commands;
}

/** Arco SVG (parametrización por extremos) → cúbicas, según la nota de implementación de SVG 1.1 (F.6). */
function arcToCubics(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  angle: number,
  largeArc: number,
  sweep: number,
  x2: number,
  y2: number,
): PathSegment[] {
  if (x1 === x2 && y1 === y2) return [];
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0) return [{ op: "L", x: x2, y: y2 }];
  const phi = (angle * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy;
  const yp = -sin * dx + cos * dy;
  const lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const sign = largeArc === sweep ? -1 : 1;
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  const coef = sign * Math.sqrt(Math.max(0, num / den));
  const cxp = (coef * rx * yp) / ry;
  const cyp = (-coef * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;

  const vectorAngle = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    const value = Math.acos(Math.min(1, Math.max(-1, dot / len)));
    return ux * vy - uy * vx < 0 ? -value : value;
  };
  const theta1 = vectorAngle(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let delta = vectorAngle((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;

  const parts = Math.ceil(Math.abs(delta) / (Math.PI / 2));
  const step = delta / parts;
  const t = (4 / 3) * Math.tan(step / 4);
  const point = (a: number) => {
    const ex = rx * Math.cos(a);
    const ey = ry * Math.sin(a);
    return { x: cos * ex - sin * ey + cx, y: sin * ex + cos * ey + cy };
  };
  const derivative = (a: number) => {
    const ex = -rx * Math.sin(a);
    const ey = ry * Math.cos(a);
    return { x: cos * ex - sin * ey, y: sin * ex + cos * ey };
  };
  const segments: PathSegment[] = [];
  for (let i = 0; i < parts; i++) {
    const a1 = theta1 + i * step;
    const a2 = a1 + step;
    const p1 = point(a1);
    const p2 = i === parts - 1 ? { x: x2, y: y2 } : point(a2);
    const d1 = derivative(a1);
    const d2 = derivative(a2);
    segments.push({
      op: "C",
      x1: p1.x + t * d1.x,
      y1: p1.y + t * d1.y,
      x2: p2.x - t * d2.x,
      y2: p2.y - t * d2.y,
      x: p2.x,
      y: p2.y,
    });
  }
  return segments;
}

/** Cualquier path SVG → segmentos absolutos `M`/`L`/`C`/`Z`. Lanza si el path no es válido. */
export function normalizeSvgPath(d: string): PathSegment[] {
  const out: PathSegment[] = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  // Último punto de control (para S y T).
  let lastCubic: { x: number; y: number } | null = null;
  let lastQuad: { x: number; y: number } | null = null;

  for (const { cmd, args } of tokenize(d)) {
    const upper = cmd.toUpperCase();
    const relative = cmd !== upper;
    const count = ARG_COUNT[upper]!;
    if (upper === "Z") {
      out.push({ op: "Z" });
      x = startX;
      y = startY;
      lastCubic = lastQuad = null;
      continue;
    }
    if (args.length === 0 || args.length % count !== 0) throw new Error(`Path SVG no válido: argumentos de ${cmd}`);
    for (let i = 0; i < args.length; i += count) {
      const a = args.slice(i, i + count);
      const ox = relative ? x : 0;
      const oy = relative ? y : 0;
      let nextCubic: { x: number; y: number } | null = null;
      let nextQuad: { x: number; y: number } | null = null;
      switch (upper) {
        case "M": {
          x = a[0]! + ox;
          y = a[1]! + oy;
          // Pares extra tras un M son L implícitos.
          if (i === 0) {
            out.push({ op: "M", x, y });
            startX = x;
            startY = y;
          } else {
            out.push({ op: "L", x, y });
          }
          break;
        }
        case "L":
          x = a[0]! + ox;
          y = a[1]! + oy;
          out.push({ op: "L", x, y });
          break;
        case "H":
          x = a[0]! + ox;
          out.push({ op: "L", x, y });
          break;
        case "V":
          y = a[0]! + oy;
          out.push({ op: "L", x, y });
          break;
        case "C": {
          const seg = { op: "C" as const, x1: a[0]! + ox, y1: a[1]! + oy, x2: a[2]! + ox, y2: a[3]! + oy, x: a[4]! + ox, y: a[5]! + oy };
          out.push(seg);
          nextCubic = { x: seg.x2, y: seg.y2 };
          x = seg.x;
          y = seg.y;
          break;
        }
        case "S": {
          const x1: number = lastCubic ? 2 * x - lastCubic.x : x;
          const y1: number = lastCubic ? 2 * y - lastCubic.y : y;
          const seg: Extract<PathSegment, { op: "C" }> = { op: "C", x1, y1, x2: a[0]! + ox, y2: a[1]! + oy, x: a[2]! + ox, y: a[3]! + oy };
          out.push(seg);
          nextCubic = { x: seg.x2, y: seg.y2 };
          x = seg.x;
          y = seg.y;
          break;
        }
        case "Q":
        case "T": {
          const qx: number = upper === "Q" ? a[0]! + ox : lastQuad ? 2 * x - lastQuad.x : x;
          const qy: number = upper === "Q" ? a[1]! + oy : lastQuad ? 2 * y - lastQuad.y : y;
          const ex: number = (upper === "Q" ? a[2]! : a[0]!) + ox;
          const ey: number = (upper === "Q" ? a[3]! : a[1]!) + oy;
          out.push({
            op: "C",
            x1: x + (2 / 3) * (qx - x),
            y1: y + (2 / 3) * (qy - y),
            x2: ex + (2 / 3) * (qx - ex),
            y2: ey + (2 / 3) * (qy - ey),
            x: ex,
            y: ey,
          });
          nextQuad = { x: qx, y: qy };
          x = ex;
          y = ey;
          break;
        }
        case "A": {
          const ex = a[5]! + ox;
          const ey = a[6]! + oy;
          out.push(...arcToCubics(x, y, a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, ex, ey));
          x = ex;
          y = ey;
          break;
        }
      }
      lastCubic = nextCubic;
      lastQuad = nextQuad;
    }
  }
  return out;
}
