import { DEFAULT_QR_DESIGN, type QrDesign } from "@cartela/shared/qr";
import type { QrDesignResponse } from "@cartela/shared/schemas";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/api-error";
import { ERROR_MESSAGES, GENERIC_ERROR, NETWORK_ERROR } from "@/lib/errors";
import { buildQrDesignPayload } from "@/lib/qr-design/editor-state";

const mocks = vi.hoisted(() => ({
  getMembershipFor: vi.fn(),
  putQrDesign: vi.fn(),
  revalidateMenu: vi.fn(),
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ getMembershipFor: mocks.getMembershipFor }));
vi.mock("@/lib/qr-design/api", () => ({ putQrDesign: mocks.putQrDesign, getQrDesign: vi.fn() }));
vi.mock("@/lib/api/server", async () => {
  const m = await import("@/lib/api/api-error");
  return { isApiError: m.isApiError, ApiError: m.ApiError };
});
vi.mock("@/lib/menu/revalidate", () => ({ revalidateMenu: mocks.revalidateMenu }));
vi.mock("next/cache", () => ({
  revalidateTag: mocks.revalidateTag,
  revalidatePath: mocks.revalidatePath,
  updateTag: mocks.updateTag,
}));

import { saveQrDesignAction } from "./actions";

const BID = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
const DESIGN: QrDesign = {
  ...DEFAULT_QR_DESIGN,
  foreground: "#1a2b3c",
  background: "#fbf7ee",
  module_style: "rounded",
  title_text: "  Escanea para ver la carta  ",
  title_position: "top",
  icon: "preset",
  icon_preset: "copa",
  icon_size: 0.25,
};

const MEMBERSHIP = {
  role: "staff",
  business: { id: BID, slug: "bar-pepe", name: "Bar Pepe", logo_path: null },
  user: { id: "u-1", email: "staff@example.test", display_name: "Personal" },
};

function formWith(entries: Record<string, string>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(entries)) form.set(key, value);
  return form;
}

function validForm(design: QrDesign = DESIGN): FormData {
  return formWith({ business_id: BID, design: JSON.stringify(buildQrDesignPayload(design)) });
}

const RESPONSE: QrDesignResponse = {
  design: buildQrDesignPayload(DESIGN),
  updated_at: "2026-12-11T10:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getMembershipFor.mockResolvedValue(MEMBERSHIP);
  mocks.putQrDesign.mockResolvedValue(RESPONSE);
});

describe("saveQrDesignAction: éxito", () => {
  it("comprueba el permiso qr:write del negocio indicado", async () => {
    await saveQrDesignAction(null, validForm());
    expect(mocks.getMembershipFor).toHaveBeenCalledWith(BID, { permission: "qr:write" });
  });

  it("envía el diseño a la API con exactamente las 11 claves", async () => {
    await saveQrDesignAction(null, validForm());
    expect(mocks.putQrDesign).toHaveBeenCalledTimes(1);
    const [businessId, payload] = mocks.putQrDesign.mock.calls[0]!;
    expect(businessId).toBe(BID);
    expect(Object.keys(payload).sort()).toHaveLength(11);
    expect(payload.foreground).toBe("#1A2B3C");
    expect(payload.title_text).toBe("Escanea para ver la carta");
  });

  it("devuelve el diseño normalizado por la API tal cual", async () => {
    const result = await saveQrDesignAction(null, validForm());
    expect(result).toEqual({ ok: true, data: RESPONSE });
  });

  it("no revalida la carta pública (revalidateMenu, revalidateTag, updateTag)", async () => {
    await saveQrDesignAction(null, validForm());
    expect(mocks.revalidateMenu).not.toHaveBeenCalled();
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });

  it("solo revalida /panel (el inicio pinta el QR guardado), nunca la carta pública", async () => {
    await saveQrDesignAction(null, validForm());
    expect(mocks.revalidatePath).toHaveBeenCalledTimes(1);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/panel");
  });

  it("si la API falla no revalida nada", async () => {
    mocks.putQrDesign.mockRejectedValueOnce(new ApiError(400, "qr_low_contrast", { foreground: "qr_low_contrast" }));
    const result = await saveQrDesignAction(null, validForm());
    expect(result.ok).toBe(false);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(mocks.revalidateMenu).not.toHaveBeenCalled();
  });

  it("un campo extra en el JSON no llega a la API: sigue habiendo 11 claves", async () => {
    const form = formWith({
      business_id: BID,
      design: JSON.stringify({ ...buildQrDesignPayload(DESIGN), hack: 1 }),
    });
    const result = await saveQrDesignAction(null, form);
    expect(result.ok).toBe(true);
    const [, payload] = mocks.putQrDesign.mock.calls[0]!;
    expect(Object.keys(payload)).toHaveLength(11);
    expect(payload).not.toHaveProperty("hack");
  });
});

describe("saveQrDesignAction: identificador y permisos", () => {
  it.each([
    ["ausente", {} as Record<string, string>],
    ["no es un UUID", { business_id: "no-es-uuid", design: "{}" }],
  ])("business_id %s → not_member y sin llamar a la API", async (_label, entries) => {
    const result = await saveQrDesignAction(null, formWith(entries));
    expect(result).toEqual({ ok: false, error: ERROR_MESSAGES.not_member });
    expect(mocks.putQrDesign).not.toHaveBeenCalled();
  });

  it("sin permiso (getMembershipFor → null) → not_member y sin llamar a la API", async () => {
    mocks.getMembershipFor.mockResolvedValueOnce(null);
    const result = await saveQrDesignAction(null, validForm());
    expect(result).toEqual({ ok: false, error: ERROR_MESSAGES.not_member });
    expect(mocks.putQrDesign).not.toHaveBeenCalled();
  });
});

describe("saveQrDesignAction: diseño no válido", () => {
  it("design ausente → invalid_qr_design", async () => {
    const result = await saveQrDesignAction(null, formWith({ business_id: BID }));
    expect(result).toEqual({ ok: false, error: ERROR_MESSAGES.invalid_qr_design });
    expect(mocks.putQrDesign).not.toHaveBeenCalled();
  });

  it("JSON roto → invalid_qr_design", async () => {
    const result = await saveQrDesignAction(null, formWith({ business_id: BID, design: "{" }));
    expect(result).toEqual({ ok: false, error: ERROR_MESSAGES.invalid_qr_design });
    expect(mocks.putQrDesign).not.toHaveBeenCalled();
  });
});

describe("saveQrDesignAction: errores de la API", () => {
  it("validation_failed con errores por campo → el primer mensaje de campo y fieldErrors", async () => {
    mocks.putQrDesign.mockRejectedValueOnce(
      new ApiError(400, "validation_failed", { foreground: "invalid_color", title_text: "invalid_qr_title" }),
    );
    const result = await saveQrDesignAction(null, validForm());
    expect(result).toEqual({
      ok: false,
      error: ERROR_MESSAGES.invalid_color,
      fieldErrors: {
        foreground: ERROR_MESSAGES.invalid_color,
        title_text: ERROR_MESSAGES.invalid_qr_title,
      },
    });
    expect(result.ok ? "" : result.error).not.toBe(ERROR_MESSAGES.validation_failed);
  });

  it("qr_low_contrast con su campo → mensaje propio y fieldErrors.foreground", async () => {
    mocks.putQrDesign.mockRejectedValueOnce(new ApiError(400, "qr_low_contrast", { foreground: "qr_low_contrast" }));
    const result = await saveQrDesignAction(null, validForm());
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("debería fallar");
    expect(result.error).toBe(ERROR_MESSAGES.qr_low_contrast);
    expect(result.fieldErrors?.foreground).toBe(ERROR_MESSAGES.qr_low_contrast);
  });

  it("validation_failed sin errores por campo → mensaje general y sin fieldErrors", async () => {
    mocks.putQrDesign.mockRejectedValueOnce(new ApiError(400, "validation_failed"));
    const result = await saveQrDesignAction(null, validForm());
    expect(result).toEqual({ ok: false, error: ERROR_MESSAGES.validation_failed, fieldErrors: undefined });
    expect(result).toHaveProperty("fieldErrors", undefined);
  });

  it("not_member de la API (404) → mensaje de not_member", async () => {
    mocks.putQrDesign.mockRejectedValueOnce(new ApiError(404, "not_member"));
    const result = await saveQrDesignAction(null, validForm());
    expect(result).toEqual({ ok: false, error: ERROR_MESSAGES.not_member, fieldErrors: undefined });
  });

  it("fallo de red (ApiError network_error) → mensaje de red", async () => {
    mocks.putQrDesign.mockRejectedValueOnce(new ApiError(0, "network_error"));
    const result = await saveQrDesignAction(null, validForm());
    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("debería fallar");
    expect(result.error).toBe(NETWORK_ERROR);
  });

  it("un Error genérico → mensaje genérico", async () => {
    mocks.putQrDesign.mockRejectedValueOnce(new Error("boom"));
    const result = await saveQrDesignAction(null, validForm());
    expect(result).toEqual({ ok: false, error: GENERIC_ERROR });
  });
});
