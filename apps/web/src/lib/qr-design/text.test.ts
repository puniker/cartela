import { describe, expect, it } from "vitest";

import { escapeXml, fitAddress, fitText, measureText, PT_TO_MM, stripXmlInvalidChars, toWinAnsiText } from "./text";

const mm = (text: string, weight: "regular" | "bold", sizePt: number) => measureText(text, weight) * sizePt * PT_TO_MM;

describe("toWinAnsiText", () => {
  it("deja intacto el texto ya codificable (Col·legi)", () => {
    expect(toWinAnsiText("Col·legi")).toBe("Col·legi");
  });

  it("sustituye la ela geminada ŀ por l·", () => {
    expect(toWinAnsiText("Coŀlegi")).toBe("Col·legi");
  });

  it("sustituye Ŀ por L·", () => {
    expect(toWinAnsiText("ĿL")).toBe("L·L");
  });

  it("mantiene el Latin-1 (Bodegón Ñandú)", () => {
    expect(toWinAnsiText("Bodegón Ñandú")).toBe("Bodegón Ñandú");
  });

  it("reduce las letras con diacrítico a su base (Őrség → Orség)", () => {
    expect(toWinAnsiText("Őrség")).toBe("Orség");
  });

  it("reduce Ș a S (Ștefan → Stefan)", () => {
    expect(toWinAnsiText("Ștefan")).toBe("Stefan");
  });

  it("omite los emoji y conserva los espacios (Bar 🍺 Pepe → Bar  Pepe)", () => {
    expect(toWinAnsiText("Bar 🍺 Pepe")).toBe("Bar  Pepe");
  });

  it("mantiene los símbolos que sí están en WinAnsi (€ – — “x” …)", () => {
    expect(toWinAnsiText("€ – — “x” …")).toBe("€ – — “x” …");
  });

  it("convierte tabulador y saltos de línea en espacios", () => {
    expect(toWinAnsiText("a\tb\nc")).toBe("a b c");
  });

  it("los caracteres CJK se omiten", () => {
    expect(toWinAnsiText("寿司")).toBe("");
  });

  it("un surrogate suelto no lanza y se omite", () => {
    expect(() => toWinAnsiText("a\uD83Db")).not.toThrow();
    expect(toWinAnsiText("a\uD83Db")).toBe("ab");
  });

  it("barrido de code points: nunca lanza y cada carácter del resultado mide > 0 o es un espacio", () => {
    const codePoints: number[] = [];
    for (let i = 0; i < 2000; i++) {
      const cp = Math.floor((i * 0x2ffff) / 2000);
      if (cp >= 0xd800 && cp <= 0xdfff) continue;
      codePoints.push(cp);
    }
    const text = codePoints.map((cp) => String.fromCodePoint(cp)).join("");
    let result = "";
    expect(() => {
      result = toWinAnsiText(text);
    }).not.toThrow();
    expect(result.length).toBeGreaterThan(0);
    for (const ch of result) {
      expect(ch === " " || measureText(ch, "regular") > 0, JSON.stringify(ch)).toBe(true);
    }
  });
});

describe("measureText", () => {
  it("la cadena vacía mide 0", () => {
    expect(measureText("", "regular")).toBe(0);
  });

  it("AB mide lo mismo que A + B", () => {
    expect(measureText("AB", "regular")).toBeCloseTo(measureText("A", "regular") + measureText("B", "regular"), 10);
  });

  it("en negrita no mide menos que en regular (Bar Pepe)", () => {
    expect(measureText("Bar Pepe", "bold")).toBeGreaterThanOrEqual(measureText("Bar Pepe", "regular"));
  });

  it("el interletraje suma (n − 1) veces el valor: 4 caracteres con 0,1 suman 0,3 em", () => {
    const base = measureText("abcd", "regular");
    expect(measureText("abcd", "regular", 0.1)).toBeCloseTo(base + 0.3, 10);
  });

  it("ŀ mide igual que l· (lo que se dibuja)", () => {
    expect(measureText("ŀ", "regular")).toBe(measureText("l·", "regular"));
  });

  it("un emoji mide 0", () => {
    expect(measureText("🍺", "regular")).toBe(0);
  });
});

describe("fitText", () => {
  it("un texto corto cabe en una línea al tamaño máximo", () => {
    const fitted = fitText({ text: "Bar Pepe", weight: "bold", maxWidthMm: 89, maxPt: 14, minPt: 11, maxLines: 2 });
    expect(fitted).toEqual({ lines: ["Bar Pepe"], sizePt: 14 });
  });

  it("un nombre largo cabe en como mucho 2 líneas, con un tamaño entre el mínimo y el máximo", () => {
    const fitted = fitText({
      text: "Restaurante Asador Los Hermanos García de la Sierra Norte",
      weight: "bold",
      maxWidthMm: 89,
      maxPt: 14,
      minPt: 11,
      maxLines: 2,
    });
    expect(fitted.lines.length).toBeLessThanOrEqual(2);
    expect(fitted.sizePt).toBeGreaterThanOrEqual(11);
    expect(fitted.sizePt).toBeLessThanOrEqual(14);
  });

  it("cada línea cabe en el ancho al tamaño elegido", () => {
    const fitted = fitText({
      text: "Restaurante Asador Los Hermanos García de la Sierra Norte",
      weight: "bold",
      maxWidthMm: 89,
      maxPt: 14,
      minPt: 11,
      maxLines: 2,
    });
    for (const line of fitted.lines) expect(mm(line, "bold", fitted.sizePt)).toBeLessThanOrEqual(89 + 1e-6);
  });

  it("un nombre de 200 caracteres se queda en 2 líneas al mínimo y la última acaba en «…»", () => {
    const text = "Palabra ".repeat(24) + "Palabras";
    expect(text.length).toBe(200);
    const fitted = fitText({ text, weight: "bold", maxWidthMm: 89, maxPt: 14, minPt: 11, maxLines: 2 });
    expect(fitted.lines).toHaveLength(2);
    expect(fitted.sizePt).toBe(11);
    expect(fitted.lines.at(-1)!.endsWith("…")).toBe(true);
    for (const line of fitted.lines) expect(mm(line, "bold", fitted.sizePt)).toBeLessThanOrEqual(89 + 1e-6);
  });

  it("una palabra sin espacios muy larga se parte por caracteres", () => {
    const word = "Supercalifragilisticoexpialidocious".repeat(2);
    const fitted = fitText({ text: word, weight: "bold", maxWidthMm: 40, maxPt: 14, minPt: 11, maxLines: 12 });
    expect(fitted.lines.length).toBeGreaterThan(1);
    expect(fitted.lines.join("")).toBe(word);
    for (const line of fitted.lines) expect(mm(line, "bold", fitted.sizePt)).toBeLessThanOrEqual(40 + 1e-6);
  });

  it("texto vacío → sin líneas", () => {
    expect(fitText({ text: "", weight: "bold", maxWidthMm: 89, maxPt: 14, minPt: 11, maxLines: 2 }).lines).toEqual([]);
  });

  it("texto solo de emoji → sin líneas", () => {
    expect(fitText({ text: "🍺🍷", weight: "bold", maxWidthMm: 89, maxPt: 14, minPt: 11, maxLines: 2 }).lines).toEqual([]);
  });

  it("es determinista", () => {
    const options = { text: "Restaurante Asador Los Hermanos", weight: "bold" as const, maxWidthMm: 60, maxPt: 14, minPt: 11, maxLines: 2 };
    expect(fitText(options)).toEqual(fitText(options));
  });
});

describe("fitAddress", () => {
  it("una dirección corta cabe en una línea", () => {
    const fitted = fitAddress({ text: "carta.example.test/c/bar-pepe", maxWidthMm: 89, maxPt: 9, minPt: 7 });
    expect(fitted.lines).toEqual(["carta.example.test/c/bar-pepe"]);
    expect(fitted.sizePt).toBe(9);
  });

  it("una dirección larga que no cabe ni al mínimo se parte en 2 líneas por la última «/»", () => {
    const text = "carta.example.test/c/bar-pepe-restaurante";
    const fitted = fitAddress({ text, maxWidthMm: 30, maxPt: 9, minPt: 7 });
    expect(fitted.lines).toHaveLength(2);
    expect(fitted.lines[0]!.endsWith("/")).toBe(true);
    expect(fitted.lines.join("")).toBe(text);
    expect(fitted.sizePt).toBe(7);
  });

  it("sin «/» y demasiado larga → una línea terminada en «…»", () => {
    const fitted = fitAddress({ text: "a".repeat(120), maxWidthMm: 40, maxPt: 9, minPt: 7 });
    expect(fitted.lines).toHaveLength(1);
    expect(fitted.lines[0]!.endsWith("…")).toBe(true);
    expect(fitted.sizePt).toBe(7);
  });

  it("todas las líneas caben en el ancho", () => {
    const fitted = fitAddress({ text: "carta.example.test/c/bar-pepe-restaurante-de-la-sierra", maxWidthMm: 30, maxPt: 9, minPt: 7 });
    for (const line of fitted.lines) expect(mm(line, "regular", fitted.sizePt)).toBeLessThanOrEqual(30 + 1e-6);
  });
});

describe("escapeXml", () => {
  it("escapa & < > \" '", () => {
    expect(escapeXml(`& < > " '`)).toBe("&amp; &lt; &gt; &quot; &#39;");
  });

  it("no escapa dos veces: &amp; → &amp;amp;", () => {
    expect(escapeXml("&amp;")).toBe("&amp;amp;");
  });
});

describe("stripXmlInvalidChars", () => {
  it("quita los controles C0 salvo \\t, \\n y \\r", () => {
    expect(stripXmlInvalidChars("a\u0000b\u0001c\u0008d\u000Be\u000Cf\u001Fg")).toBe("abcdefg");
    expect(stripXmlInvalidChars("a\tb\nc\rd")).toBe("a\tb\nc\rd");
  });

  it("quita U+FFFE, U+FFFF y los surrogates sueltos", () => {
    expect(stripXmlInvalidChars("a\uFFFEb\uFFFFc")).toBe("abc");
    expect(stripXmlInvalidChars("a\uD800b")).toBe("ab");
    expect(stripXmlInvalidChars("a\uDC00b")).toBe("ab");
    expect(stripXmlInvalidChars("x\uD83Cy\uDF77z")).toBe("xyz");
  });

  it("conserva texto válido, incluidos los pares de surrogates (emoji) y ŀ", () => {
    expect(stripXmlInvalidChars("Bar 🍷 ŀ «€»")).toBe("Bar 🍷 ŀ «€»");
  });

  it("escapeXml los quita antes de escapar", () => {
    expect(escapeXml("<a\u0001&\uFFFF>")).toBe("&lt;a&amp;&gt;");
  });
});
