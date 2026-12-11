import { ERROR_CODES } from "@cartela/shared/errors";
import { describe, expect, it } from "vitest";

import { ApiError, apiErrorFromBody } from "./api/api-error";
import {
  ERROR_MESSAGES,
  GENERIC_ERROR,
  GOOGLE_UNAVAILABLE,
  mapApiError,
  mapFieldErrors,
  messageForCode,
  NETWORK_ERROR,
  NOT_CONFIGURED_ERROR,
} from "./errors";

describe("ERROR_MESSAGES", () => {
  it.each([...ERROR_CODES])("el código %s tiene mensaje en castellano", (code) => {
    expect(ERROR_MESSAGES[code].length).toBeGreaterThan(10);
  });

  it("no hay mensajes de códigos que no existan en el contrato", () => {
    expect(Object.keys(ERROR_MESSAGES).sort()).toEqual([...ERROR_CODES].sort());
  });

  it("los textos visibles hablan de administrador, no de dueño", () => {
    expect(ERROR_MESSAGES.not_owner).toMatch(/administrador/);
    for (const message of Object.values(ERROR_MESSAGES)) expect(message).not.toMatch(/dueño/i);
  });
});

describe("mapApiError", () => {
  it("traduce por code de un ApiError", () => {
    expect(mapApiError(new ApiError(409, "slug_taken"))).toBe(ERROR_MESSAGES.slug_taken);
    expect(mapApiError(new ApiError(401, "invalid_credentials"))).toBe("Email o contraseña incorrectos.");
    expect(mapApiError(new ApiError(403, "email_not_confirmed"))).toMatch(/confirmado/);
    expect(mapApiError(new ApiError(429, "rate_limited"))).toMatch(/demasiados intentos/);
    expect(mapApiError(new ApiError(400, "weak_password"))).toMatch(/al menos 8 caracteres/);
  });

  it("Google sin configurar da un mensaje amable", () => {
    expect(mapApiError(new ApiError(503, "oauth_unavailable"))).toBe(GOOGLE_UNAVAILABLE);
  });

  it("traduce cualquier objeto con code (p. ej. desde el cliente)", () => {
    expect(mapApiError({ code: "dish_not_found" })).toBe(ERROR_MESSAGES.dish_not_found);
  });

  it("errores internos del cliente", () => {
    expect(mapApiError(new ApiError(0, "network_error"))).toBe(NETWORK_ERROR);
    expect(mapApiError(new ApiError(0, "not_configured"))).toBe(NOT_CONFIGURED_ERROR);
    expect(mapApiError(new ApiError(502, "unexpected_response"))).toBe(GENERIC_ERROR);
    expect(mapApiError(new ApiError(500, "internal"))).toBe(GENERIC_ERROR);
  });

  it("error desconocido o vacío → mensaje genérico", () => {
    expect(mapApiError(new Error("boom"))).toBe(GENERIC_ERROR);
    expect(mapApiError({ code: "algo_nuevo" })).toBe(GENERIC_ERROR);
    expect(mapApiError(null)).toBe(GENERIC_ERROR);
    expect(mapApiError(undefined)).toBe(GENERIC_ERROR);
    expect(messageForCode(null)).toBe(GENERIC_ERROR);
  });
});

describe("apiErrorFromBody", () => {
  it("lee el cuerpo de error del contrato con sus field_errors", () => {
    const error = apiErrorFromBody(400, {
      error: { code: "slug_invalid", message: "x", field_errors: { slug: "slug_invalid", name: "invalid_name" } },
    });
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.code).toBe("slug_invalid");
    expect(error.fieldErrors).toEqual({ slug: "slug_invalid", name: "invalid_name" });
  });

  it("un 401 sin cuerpo del contrato sigue siendo not_authenticated", () => {
    expect(apiErrorFromBody(401, null).code).toBe("not_authenticated");
  });

  it("un cuerpo que no es del contrato → unexpected_response", () => {
    expect(apiErrorFromBody(502, "<html>Bad gateway</html>").code).toBe("unexpected_response");
    expect(apiErrorFromBody(400, { error: { code: "inventado", message: "x" } }).code).toBe("unexpected_response");
  });
});

describe("mapFieldErrors", () => {
  it("traduce cada código y permite renombrar claves", () => {
    expect(mapFieldErrors({ slug: "slug_taken", "translations.es.name": "translations_invalid" }, { slug: "direccion" })).toEqual({
      direccion: ERROR_MESSAGES.slug_taken,
      "translations.es.name": ERROR_MESSAGES.translations_invalid,
    });
  });

  it("sin errores → objeto vacío", () => {
    expect(mapFieldErrors(undefined)).toEqual({});
  });
});
