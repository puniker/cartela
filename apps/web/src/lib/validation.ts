import { BUSINESS_NAME_MAX_LENGTH, LOCATION_MAX_LENGTH } from "@cartela/shared/business";

/** Validación compartida (cliente y servidor) de los datos básicos del local, con mensajes de la UI. */
export function validateBusinessBasics(input: { name: string; location?: string | null }): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  if (!name) errors.name = "Escribe el nombre del local.";
  else if (name.length > BUSINESS_NAME_MAX_LENGTH) errors.name = `Máximo ${BUSINESS_NAME_MAX_LENGTH} caracteres.`;
  if ((input.location ?? "").trim().length > LOCATION_MAX_LENGTH) {
    errors.location = `Máximo ${LOCATION_MAX_LENGTH} caracteres.`;
  }
  return errors;
}
