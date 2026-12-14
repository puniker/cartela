import { describe, expect, it } from "vitest";

import { ERROR_CODES, ERROR_HTTP_STATUS, isApiErrorBody, isErrorCode, issuesToApiError } from "./errors";

describe("códigos de error", () => {
  it("lista exacta del plan §6.3", () => {
    expect(ERROR_CODES).toEqual([
      "not_authenticated", "not_owner", "not_member", "invalid_name", "invalid_location", "invalid_email",
      "email_exists", "account_exists_unverified", "slug_taken", "slug_invalid", "slug_reserved", "premium_template", "template_not_found",
      "invalid_languages", "invalid_color", "invalid_font", "invalid_price", "translations_invalid", "invalid_ids",
      "category_not_found", "dish_not_found", "invalid_allergen", "invalid_qr_design", "invalid_qr_title",
      "qr_low_contrast", "invalid_path", "invalid_image_type",
      "image_too_large", "upload_invalid", "invalid_credentials", "email_not_confirmed", "weak_password",
      "token_invalid", "oauth_unavailable", "oauth_failed", "rate_limited", "validation_failed",
      "ai_unavailable", "import_nothing_found", "import_too_many_images", "import_too_large", "forbidden_client", "not_found", "internal",
    ]);
  });

  it("todos tienen un estado HTTP de error", () => {
    for (const code of ERROR_CODES) {
      expect(ERROR_HTTP_STATUS[code]).toBeGreaterThanOrEqual(400);
    }
    expect(ERROR_HTTP_STATUS.not_member).toBe(404);
    expect(ERROR_HTTP_STATUS.not_owner).toBe(403);
    expect(ERROR_HTTP_STATUS.invalid_credentials).toBe(401);
    expect(ERROR_HTTP_STATUS.email_not_confirmed).toBe(403);
    expect(ERROR_HTTP_STATUS.email_exists).toBe(409);
    expect(ERROR_HTTP_STATUS.account_exists_unverified).toBe(409);
    expect(ERROR_HTTP_STATUS.rate_limited).toBe(429);
    expect(ERROR_HTTP_STATUS.internal).toBe(500);
    expect(ERROR_HTTP_STATUS.ai_unavailable).toBe(502);
    expect(ERROR_HTTP_STATUS.import_nothing_found).toBe(422);
    expect(ERROR_HTTP_STATUS.import_too_many_images).toBe(400);
    expect(ERROR_HTTP_STATUS.import_too_large).toBe(413);
    expect(ERROR_HTTP_STATUS.invalid_qr_design).toBe(400);
    expect(ERROR_HTTP_STATUS.invalid_qr_title).toBe(400);
    expect(ERROR_HTTP_STATUS.qr_low_contrast).toBe(400);
  });

  it("isErrorCode", () => {
    expect(isErrorCode("slug_taken")).toBe(true);
    expect(isErrorCode("invitation_expired")).toBe(false);
    expect(isErrorCode(undefined)).toBe(false);
  });

  it("isApiErrorBody", () => {
    expect(isApiErrorBody({ error: { code: "not_found", message: "x" } })).toBe(true);
    expect(isApiErrorBody({ error: { code: "otro", message: "x" } })).toBe(false);
    expect(isApiErrorBody({ error: "not_found" })).toBe(false);
    expect(isApiErrorBody(null)).toBe(false);
  });
});

describe("issuesToApiError", () => {
  it("usa el código del primer issue y guarda un error por campo", () => {
    expect(
      issuesToApiError([
        { path: ["name"], message: "invalid_name" },
        { path: ["slug"], message: "slug_reserved" },
        { path: ["slug"], message: "slug_invalid" },
        { path: ["translations", "es", "name"], message: "translations_invalid" },
      ]),
    ).toEqual({
      code: "invalid_name",
      field_errors: { name: "invalid_name", slug: "slug_reserved", "translations.es.name": "translations_invalid" },
    });
  });

  it("los mensajes que no son códigos cuentan como validation_failed", () => {
    expect(issuesToApiError([{ path: [], message: "Invalid input" }])).toEqual({
      code: "validation_failed",
      field_errors: { _: "validation_failed" },
    });
  });

  it("sin issues → validation_failed", () => {
    expect(issuesToApiError([])).toEqual({ code: "validation_failed", field_errors: {} });
  });
});
