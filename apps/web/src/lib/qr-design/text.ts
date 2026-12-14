/*
 * Texto de los QR y las plantillas imprimibles. Módulo puro (cliente y servidor).
 *
 * El PDF usa la Helvetica estándar de pdf-lib (codificación WinAnsi, sin fuentes incrustadas)
 * y las miniaturas SVG la misma familia, así que el ajuste del texto (tamaño, cortes de línea,
 * «…») se calcula una sola vez aquí con las métricas AFM de Helvetica y Helvetica-Bold (las
 * mismas que usa pdf-lib) y da el mismo resultado en las dos salidas.
 */

/** Puntos tipográficos → milímetros (1 pt = 1/72 in). */
export const PT_TO_MM = 25.4 / 72;

/**
 * Caracteres que XML 1.0 no admite ni escapados: controles C0 salvo tabulador, salto de línea
 * y retorno de carro; U+FFFE y U+FFFF; y surrogates sueltos (UTF-16 mal formado).
 */
const XML_INVALID_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** Quita los caracteres prohibidos en XML 1.0 (con ellos el `.svg` no se puede abrir). No lanza. */
export function stripXmlInvalidChars(value: string): string {
  return value.replace(XML_INVALID_CHARS, "");
}

/**
 * Escapa texto para un nodo de texto o un atributo XML/SVG entre comillas dobles. Antes quita
 * los caracteres que XML 1.0 prohíbe (`stripXmlInvalidChars`).
 */
export function escapeXml(value: string): string {
  return stripXmlInvalidChars(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// -----------------------------------------------------------------------------
// WinAnsi
// -----------------------------------------------------------------------------

/** Puntos de código de los bytes 0x80–0x9F de WinAnsi (`-1` = sin carácter). */
const WIN_ANSI_HIGH = [
  8364, -1, 8218, 402, 8222, 8230, 8224, 8225, 710, 8240, 352, 8249, 338, -1, 381, -1, -1, 8216, 8217, 8220, 8221,
  8226, 8211, 8212, 732, 8482, 353, 8250, 339, -1, 382, 376,
];

/** Punto de código Unicode → byte WinAnsi (solo caracteres imprimibles). */
const WIN_ANSI_CODE = new Map<number, number>();
for (let cp = 32; cp <= 126; cp++) WIN_ANSI_CODE.set(cp, cp);
WIN_ANSI_HIGH.forEach((cp, i) => {
  if (cp !== -1) WIN_ANSI_CODE.set(cp, 0x80 + i);
});
for (let cp = 0xa0; cp <= 0xff; cp++) WIN_ANSI_CODE.set(cp, cp);

/** Sustituciones explícitas antes de descomponer (lo que la descomposición no resuelve bien). */
const WIN_ANSI_REPLACEMENTS: Record<string, string> = {
  "ŀ": "l·", // ela geminada catalana (U+0140)
  "Ŀ": "L·",
  "‐": "-",
  "‑": "-",
  "‒": "-",
  "−": "-",
  "′": "'",
  "″": '"',
  " ": " ",
  " ": " ",
  " ": " ",
  " ": " ",
  " ": " ",
  " ": " ",
  "\t": " ",
  "\n": " ",
  "\r": " ",
};

/**
 * Texto apto para la Helvetica estándar del PDF (WinAnsi). Nunca lanza: cada carácter que no
 * se puede codificar se sustituye (`ŀ` → `l·`, guiones y espacios tipográficos → ASCII), se
 * reduce a su letra base si es una letra con diacrítico (`ő` → `o`) o se omite (emoji, CJK…).
 */
export function toWinAnsiText(text: string): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (WIN_ANSI_CODE.has(cp)) {
      out += ch;
      continue;
    }
    const replacement = WIN_ANSI_REPLACEMENTS[ch];
    if (replacement !== undefined) {
      out += replacement;
      continue;
    }
    // Letra base sin las marcas combinables (ő → o, ș → s); si sigue sin codificarse, fuera.
    for (const part of ch.normalize("NFKD")) {
      const partCp = part.codePointAt(0)!;
      if (WIN_ANSI_CODE.has(partCp)) out += part;
    }
  }
  return out;
}

/**
 * Título del QR para el PNG (`next/og`): los mismos caracteres que el PDF (`toWinAnsiText`:
 * emoji y grafemas fuera de WinAnsi se omiten), sin el guion blando (U+00AD), único carácter
 * WinAnsi que no está en la Geist de `next/og`. Así satori tiene todos los glifos y nunca pide
 * fuentes ni emojis a un CDN externo. No lanza.
 */
export function toPngTitleText(text: string): string {
  return toWinAnsiText(text).replace(/­/g, "");
}

// -----------------------------------------------------------------------------
// Métricas de Helvetica (AFM, unidades de 1/1000 em), bytes WinAnsi 32–255
// -----------------------------------------------------------------------------

// prettier-ignore
const HELVETICA = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,0,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,500,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
// prettier-ignore
const HELVETICA_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,0,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,556,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];

export type FontWeight = "regular" | "bold";

/**
 * Ancho de `text` en em con Helvetica (o Helvetica-Bold), sin interletraje (pdf-lib no lo
 * aplica al dibujar). Los caracteres no WinAnsi miden lo que su sustitución en `toWinAnsiText`;
 * `letterSpacing` (en em) se suma entre caracteres.
 */
export function measureText(text: string, weight: FontWeight, letterSpacing = 0): number {
  const table = weight === "bold" ? HELVETICA_BOLD : HELVETICA;
  const safe = toWinAnsiText(text);
  let width = 0;
  let count = 0;
  for (const ch of safe) {
    const code = WIN_ANSI_CODE.get(ch.codePointAt(0)!) ?? 32;
    width += table[code - 32] ?? 556;
    count++;
  }
  return width / 1000 + Math.max(0, count - 1) * letterSpacing;
}

// -----------------------------------------------------------------------------
// Ajuste de texto
// -----------------------------------------------------------------------------

const ELLIPSIS = "…";

/** Recorta `text` y añade «…» hasta que quepa en `maxEm` (en em). */
function truncateToWidth(text: string, weight: FontWeight, maxEm: number, letterSpacing: number): string {
  const chars = Array.from(text.trimEnd());
  while (chars.length > 0 && measureText(chars.join("").trimEnd() + ELLIPSIS, weight, letterSpacing) > maxEm) {
    chars.pop();
  }
  return chars.join("").trimEnd() + ELLIPSIS;
}

/** Corta en líneas por palabras (y una palabra demasiado larga, por caracteres). */
function wrapWords(text: string, weight: FontWeight, maxEm: number, letterSpacing: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  const fits = (value: string) => measureText(value, weight, letterSpacing) <= maxEm;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (fits(candidate)) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    // Palabra que no cabe sola: se parte por caracteres.
    let rest = word;
    while (!fits(rest)) {
      const chars = Array.from(rest);
      if (chars.length <= 1) break;
      let take = chars.length - 1;
      while (take > 1 && !fits(chars.slice(0, take).join(""))) take--;
      lines.push(chars.slice(0, take).join(""));
      rest = chars.slice(take).join("");
    }
    line = rest;
  }
  if (line) lines.push(line);
  return lines;
}

export type FittedText = { lines: string[]; sizePt: number };

/**
 * Ajusta un texto a un ancho: prueba de `maxPt` a `minPt` en pasos de 1 pt hasta que quepa en
 * `maxLines` líneas; si ni al mínimo cabe, corta la última línea con «…». El texto se pasa
 * por `toWinAnsiText` (lo que se mide es lo que se dibuja). Determinista.
 */
export function fitText(options: {
  text: string;
  weight: FontWeight;
  maxWidthMm: number;
  maxPt: number;
  minPt: number;
  maxLines: number;
  letterSpacing?: number;
}): FittedText {
  const { weight, maxWidthMm, maxPt, minPt, maxLines, letterSpacing = 0 } = options;
  const text = toWinAnsiText(options.text).replace(/\s+/g, " ").trim();
  if (!text) return { lines: [], sizePt: maxPt };
  const maxEmAt = (pt: number) => maxWidthMm / (pt * PT_TO_MM);

  for (let pt = maxPt; pt >= minPt; pt--) {
    const lines = wrapWords(text, weight, maxEmAt(pt), letterSpacing);
    if (lines.length <= maxLines) return { lines, sizePt: pt };
  }
  const lines = wrapWords(text, weight, maxEmAt(minPt), letterSpacing);
  const kept = lines.slice(0, maxLines - 1);
  kept.push(truncateToWidth(lines.slice(maxLines - 1).join(" "), weight, maxEmAt(minPt), letterSpacing));
  return { lines: kept, sizePt: minPt };
}

/**
 * Dirección corta de la carta en una línea: se reduce hasta `minPt` y, si aún no cabe, se parte
 * en dos líneas por la última `/` (si alguna sigue sin caber, se corta con «…»).
 */
export function fitAddress(options: { text: string; maxWidthMm: number; maxPt: number; minPt: number }): FittedText {
  const { maxWidthMm, maxPt, minPt } = options;
  const text = toWinAnsiText(options.text).trim();
  const maxEmAt = (pt: number) => maxWidthMm / (pt * PT_TO_MM);
  for (let pt = maxPt; pt >= minPt; pt--) {
    if (measureText(text, "regular") <= maxEmAt(pt)) return { lines: [text], sizePt: pt };
  }
  const slash = text.lastIndexOf("/");
  const parts = slash > 0 && slash < text.length - 1 ? [text.slice(0, slash + 1), text.slice(slash + 1)] : [text];
  const maxEm = maxEmAt(minPt);
  return {
    lines: parts.map((part) => (measureText(part, "regular") <= maxEm ? part : truncateToWidth(part, "regular", maxEm, 0))),
    sizePt: minPt,
  };
}
