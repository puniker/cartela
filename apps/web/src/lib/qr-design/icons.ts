import type { QrIconPreset } from "@cartela/shared/qr";

/*
 * Iconos predefinidos del centro del QR. Módulo puro.
 *
 * Los trazos son los de Lucide (https://lucide.dev), copiados de `lucide-react` 1.72.0
 * (`dist/esm/icons/*.mjs`), bajo licencia ISC:
 *
 *   ISC License
 *   Copyright (c) 2026 Lucide Icons and Contributors
 *
 *   Permission to use, copy, modify, and/or distribute this software for any purpose with or
 *   without fee is hereby granted, provided that the above copyright notice and this
 *   permission notice appear in all copies.
 *
 *   THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO
 *   THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT
 *   SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR
 *   ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF
 *   CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE
 *   OR PERFORMANCE OF THIS SOFTWARE.
 *
 * Se dibujan como en Lucide: caja de 24 × 24, sin relleno, trazo de 2 con extremos y uniones
 * redondeados (`QR_ICON_STROKE`), en el color de los módulos. En la rejilla del editor se
 * usan los componentes de `lucide-react` (`QR_ICON_PRESET_LUCIDE`).
 *
 * Excepción: `cartela`, el símbolo de la marca (`public/brand/cartela-symbol.svg`, anillo en C
 * + cuadrado), va relleno (`qrIconPaint`) en una sola tinta, el color de los módulos. Es el
 * mismo trazado que el SVG de la marca (caja de 100) llevado a la caja de 24 con 2 de margen
 * por lado (x' = 2 + 0,2·x), como el área útil de los iconos de Lucide.
 */

/** Lado de la caja de los iconos de Lucide. */
export const QR_ICON_VIEWBOX = 24;

/** Trazo de los iconos de Lucide (en unidades de la caja de 24). */
export const QR_ICON_STROKE = { width: 2, linecap: "round", linejoin: "round" } as const;

/** Cómo se pinta un icono: con trazo (`QR_ICON_STROKE`, sin relleno) o relleno (sin trazo). */
export type QrIconPaint = "stroke" | "fill";

export function qrIconPaint(preset: QrIconPreset): QrIconPaint {
  return preset === "cartela" ? "fill" : "stroke";
}

/** Paths (`d`) de cada icono, en el orden de Lucide (o de la marca, en `cartela`). */
export const QR_ICON_PATHS: Readonly<Record<QrIconPreset, readonly string[]>> = {
  // public/brand/cartela-symbol.svg (anillo en C y cuadrado), relleno
  cartela: [
    "M22 9.6V8A6 6 0 0 0 16 2H8A6 6 0 0 0 2 8v8a6 6 0 0 0 6 6h8a6 6 0 0 0 6-6v-1.6h-4.4v1.2a2 2 0 0 1-2 2H8.4a2 2 0 0 1-2-2V8.4a2 2 0 0 1 2-2h7.2a2 2 0 0 1 2 2v1.2z",
    "M10.8 9.6h2.4a1.2 1.2 0 0 1 1.2 1.2v2.4a1.2 1.2 0 0 1-1.2 1.2h-2.4a1.2 1.2 0 0 1-1.2-1.2v-2.4a1.2 1.2 0 0 1 1.2-1.2z",
  ],
  // utensils-crossed
  cubiertos: [
    "m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8",
    "M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7",
    "m2.1 21.8 6.4-6.3",
    "m19 5-7 7",
  ],
  // wine
  copa: ["M8 22h8", "M7 10h10", "M12 15v7", "M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z"],
  // coffee
  cafe: [
    "M10 2v2",
    "M14 2v2",
    "M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1",
    "M6 2v2",
  ],
  // beer
  cerveza: [
    "M17 11h1a3 3 0 0 1 0 6h-1",
    "M9 12v6",
    "M13 12v6",
    "M14 7.5c-1 0-1.44.5-3 .5s-2-.5-3-.5-1.72.5-2.5.5a2.5 2.5 0 0 1 0-5c.78 0 1.57.5 2.5.5S9.44 2 11 2s2 1.5 3 1.5 1.72-.5 2.5-.5a2.5 2.5 0 0 1 0 5c-.78 0-1.5-.5-2.5-.5Z",
    "M5 8v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8",
  ],
  // martini
  coctel: [
    "M12 12 4.207 4.207A.707.707 0 0 1 4.707 3h14.586a.707.707 0 0 1 .5 1.207z",
    "M12 12v10",
    "M7 22h10",
  ],
  // book-open
  carta: [
    "M12 5v16",
    "M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z",
  ],
  // pizza
  pizza: [
    "m12 14-1 1",
    "m13.75 18.25-1.25 1.42",
    "M17.775 5.654a15.68 15.68 0 0 0-12.121 12.12",
    "M18.8 9.3a1 1 0 0 0 2.1 7.7",
    "M21.964 20.732a1 1 0 0 1-1.232 1.232l-18-5a1 1 0 0 1-.695-1.232A19.68 19.68 0 0 1 15.732 2.037a1 1 0 0 1 1.232.695z",
  ],
  // chef-hat
  "gorro-chef": [
    "M10 11v5",
    "M14 11v5",
    "M6 12.65c0-.457-.316-.844-.727-1.041A4 4 0 017.52 4.034a1.53 1.53 0 001.367-.547 4 4 0 016.225 0 1.53 1.53 0 001.367.547 4 4 0 012.248 7.575c-.411.197-.727.584-.727 1.04V19a2 2 0 01-2 2H8a2 2 0 01-2-2z",
    "M6 16h12",
  ],
  // ice-cream-cone
  helado: ["m7 11 4.08 10.35a1 1 0 0 0 1.84 0L17 11", "M17 7A5 5 0 0 0 7 7", "M17 7a2 2 0 0 1 0 4H7a2 2 0 0 1 0-4"],
  // croissant
  cruasan: [
    "M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487",
    "M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132",
    "M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42",
    "M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14",
    "M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676",
  ],
};

/** Nombre visible de cada icono (ux.md §3.4). */
export const QR_ICON_PRESET_LABELS: Readonly<Record<QrIconPreset, string>> = {
  cartela: "Cartela",
  cubiertos: "Cubiertos",
  copa: "Copa",
  cafe: "Café",
  cerveza: "Cerveza",
  coctel: "Cóctel",
  carta: "Carta",
  pizza: "Pizza",
  "gorro-chef": "Gorro de chef",
  helado: "Helado",
  cruasan: "Cruasán",
};

/**
 * Componente de `lucide-react` equivalente (para la rejilla de iconos del editor). El símbolo de
 * Cartela no es de Lucide: en el editor se usa `LogoSymbol` (`components/brand/logo`).
 */
export const QR_ICON_PRESET_LUCIDE: Readonly<Record<Exclude<QrIconPreset, "cartela">, string>> = {
  cubiertos: "UtensilsCrossed",
  copa: "Wine",
  cafe: "Coffee",
  cerveza: "Beer",
  coctel: "Martini",
  carta: "BookOpen",
  pizza: "Pizza",
  "gorro-chef": "ChefHat",
  helado: "IceCreamCone",
  cruasan: "Croissant",
};
