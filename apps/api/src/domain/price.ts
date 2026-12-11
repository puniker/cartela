/**
 * Precio: la BD guarda céntimos (`price_cents`) y la API expone euros con 2 decimales.
 * El esquema de `shared` ya garantiza ≥ 0 y como mucho 2 decimales.
 */
export function eurosToCents(euros: number | null): number | null {
  return euros === null ? null : Math.round(euros * 100);
}

export function centsToEuros(cents: number | null): number | null {
  return cents === null ? null : cents / 100;
}
