const priceFormatter = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Precio en euros con formato es-ES ("12,50 €"). `null` significa "según mercado":
 * devuelve `null` para que la vista ponga el texto en el idioma que toque.
 */
export function formatPrice(price: number | string | null | undefined): string | null {
  if (price === null || price === undefined || price === "") return null;
  const value = typeof price === "string" ? Number(price) : price;
  if (!Number.isFinite(value)) return null;
  // Intl usa U+00A0 entre número y símbolo; lo dejamos así (no parte la línea).
  return priceFormatter.format(value);
}

/** Valor para un <input> de precio en el panel ("12,5" → "12,50"; null → ""). */
export function priceToInput(price: number | string | null | undefined): string {
  if (price === null || price === undefined || price === "") return "";
  const value = typeof price === "string" ? Number(price) : price;
  if (!Number.isFinite(value)) return "";
  return value.toFixed(2).replace(".", ",");
}

export type ParsedPrice = { ok: true; value: number | null } | { ok: false; error: string };

/**
 * Interpreta lo que escribe el usuario: "12,50", "12.50", "12", "1.234,50", "12 €".
 * Vacío → `null` ("según mercado"). Máximo 2 decimales, >= 0 y < 100 000 000 (numeric(10,2)).
 */
export function parsePriceInput(raw: string | null | undefined): ParsedPrice {
  const input = (raw ?? "").replace(/€/g, "").replace(/\s| /g, "");
  if (input === "") return { ok: true, value: null };

  let normalized = input;
  if (input.includes(",")) {
    // Formato español: los puntos son separadores de miles.
    normalized = input.replace(/\./g, "").replace(",", ".");
  } else if ((input.match(/\./g) ?? []).length > 1) {
    normalized = input.replace(/\./g, "");
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return { ok: false, error: "Escribe un precio válido, por ejemplo 12,50 (máximo 2 decimales)." };
  }
  const value = Number(normalized);
  if (value >= 100_000_000) {
    return { ok: false, error: "El precio es demasiado alto." };
  }
  return { ok: true, value: Math.round(value * 100) / 100 };
}

/** Fecha corta en castellano ("12 nov 2026"). */
export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" }).format(
    typeof value === "string" ? new Date(value) : value,
  );
}
