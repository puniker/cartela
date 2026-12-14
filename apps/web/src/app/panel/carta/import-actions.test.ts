import type { ImportProposal } from "@cartela/shared/schemas";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/api-error";
import { ERROR_MESSAGES } from "@/lib/errors";
import type { ImportActionInput } from "@/lib/menu-editor/import-review";

const mocks = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  revalidateMenu: vi.fn(),
  refresh: vi.fn(),
  cookieValue: "token-de-sesion" as string | undefined,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (mocks.cookieValue ? { value: mocks.cookieValue } : undefined) }),
}));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));
vi.mock("@/lib/api/server", () => ({ apiFetch: mocks.apiFetch }));
vi.mock("@/lib/menu/revalidate", () => ({ revalidateMenu: mocks.revalidateMenu }));

import { importMenuAction, proposeMenuImportAction } from "./import-actions";

const BID = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";

const PROPOSAL: ImportProposal = {
  language: "es",
  truncated: false,
  categories: [{ name: "Raciones", dishes: [{ name: "Croquetas", description: null, price_cents: 950, allergens: ["milk"] }] }],
};

const INPUT: ImportActionInput = {
  language: "en",
  categories: [{ name: "Starters", dishes: [{ name: "Croquettes", description: null, price_cents: 950, allergens: ["milk"] }] }],
};

function photo(name: string, type = "image/jpeg", size = 100) {
  return new File([new Uint8Array(size)], name, { type });
}

function formWith(...files: File[]) {
  const form = new FormData();
  for (const file of files) form.append("images", file);
  return form;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cookieValue = "token-de-sesion";
});

describe("proposeMenuImportAction", () => {
  it("reenvía las fotos a la API en multipart, es solo lectura (sin revalidar ni refrescar)", async () => {
    mocks.apiFetch.mockResolvedValue(PROPOSAL);
    const result = await proposeMenuImportAction(BID, formWith(photo("foto-1.jpg"), photo("foto-2.jpg")));

    expect(result).toEqual({ ok: true, data: PROPOSAL });
    expect(mocks.apiFetch).toHaveBeenCalledTimes(1);
    const [path, init] = mocks.apiFetch.mock.calls[0]!;
    expect(path).toBe(`/v1/businesses/${BID}/menu/import/proposal`);
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).getAll("images")).toHaveLength(2);
    expect(init.timeoutMs).toBeGreaterThan(60_000);
    expect(mocks.revalidateMenu).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("rechaza más de 6 fotos, tipos no admitidos y fotos de más de 5 MB en castellano, sin llamar a la API", async () => {
    const seven = Array.from({ length: 7 }, (_, i) => photo(`f${i}.jpg`));
    expect(await proposeMenuImportAction(BID, formWith(...seven))).toEqual({
      ok: false,
      error: ERROR_MESSAGES.import_too_many_images,
    });
    const svg = await proposeMenuImportAction(BID, formWith(photo("a.svg", "image/svg+xml")));
    expect(svg).toEqual({ ok: false, error: "Alguna foto no es válida. Usa imágenes PNG, JPG o WebP." });
    const big = await proposeMenuImportAction(BID, formWith(photo("a.jpg", "image/jpeg", 5 * 1024 * 1024 + 1)));
    expect(big).toEqual({ ok: false, error: "Alguna foto pesa demasiado. Quita alguna e inténtalo de nuevo." });
    const none = await proposeMenuImportAction(BID, new FormData());
    expect(none.ok).toBe(false);
    expect(mocks.apiFetch).not.toHaveBeenCalled();
  });

  it.each([
    ["ai_unavailable", 502, ERROR_MESSAGES.ai_unavailable],
    ["import_nothing_found", 422, ERROR_MESSAGES.import_nothing_found],
    ["not_owner", 403, "No tienes permiso para importar la carta."],
  ] as const)("error de la API %s → mensaje en castellano", async (code, status, message) => {
    mocks.apiFetch.mockRejectedValue(new ApiError(status, code));
    expect(await proposeMenuImportAction(BID, formWith(photo("a.jpg")))).toEqual({ ok: false, error: message });
    expect(mocks.revalidateMenu).not.toHaveBeenCalled();
  });

  it("sin conexión con la API se trata como ai_unavailable", async () => {
    mocks.apiFetch.mockRejectedValue(new ApiError(0, "network_error"));
    expect(await proposeMenuImportAction(BID, formWith(photo("a.jpg")))).toEqual({
      ok: false,
      error: ERROR_MESSAGES.ai_unavailable,
    });
  });

  it("sin sesión o con id de negocio inválido no llama a la API", async () => {
    mocks.cookieValue = undefined;
    expect((await proposeMenuImportAction(BID, formWith(photo("a.jpg")))).ok).toBe(false);
    mocks.cookieValue = "token";
    expect((await proposeMenuImportAction("no-uuid", formWith(photo("a.jpg")))).ok).toBe(false);
    expect(mocks.apiFetch).not.toHaveBeenCalled();
  });
});

describe("importMenuAction (sustituye la carta)", () => {
  const RESULT = { categories_deleted: 4, dishes_deleted: 23, categories_created: 1, dishes_created: 1 };

  it("con confirmación llama a la API con confirm_replace: true, revalida la carta y refresca", async () => {
    mocks.apiFetch.mockResolvedValue(RESULT);
    const result = await importMenuAction(BID, INPUT, true);

    expect(result).toEqual({ ok: true, data: RESULT });
    const [path, init] = mocks.apiFetch.mock.calls[0]!;
    expect(path).toBe(`/v1/businesses/${BID}/menu/import`);
    expect(init.method).toBe("POST");
    expect(init.body).toEqual({ language: "en", confirm_replace: true, categories: INPUT.categories });
    expect(mocks.revalidateMenu).toHaveBeenCalledWith(BID);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("sin confirmación explícita no llama a la API", async () => {
    const result = await importMenuAction(BID, INPUT, false);
    expect(result.ok).toBe(false);
    expect(mocks.apiFetch).not.toHaveBeenCalled();
    expect(mocks.revalidateMenu).not.toHaveBeenCalled();
  });

  it("datos no válidos (alérgeno desconocido, demasiado grande) se rechazan antes de llamar", async () => {
    const bad = { ...INPUT, categories: [{ name: "A", dishes: [{ name: "X", description: null, price_cents: null, allergens: ["kryptonita" as never] }] }] };
    expect(await importMenuAction(BID, bad, true)).toEqual({ ok: false, error: ERROR_MESSAGES.invalid_allergen });
    const huge = { ...INPUT, categories: Array.from({ length: 41 }, () => INPUT.categories[0]!) };
    expect(await importMenuAction(BID, huge, true)).toEqual({ ok: false, error: ERROR_MESSAGES.import_too_large });
    expect(mocks.apiFetch).not.toHaveBeenCalled();
  });

  it("si la API falla no revalida y devuelve el error (la carta anterior sigue intacta)", async () => {
    mocks.apiFetch.mockRejectedValue(new ApiError(403, "not_owner"));
    expect(await importMenuAction(BID, INPUT, true)).toEqual({ ok: false, error: "No tienes permiso para importar la carta." });
    expect(mocks.revalidateMenu).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
