import { notFound, redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/api-error";

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/api/server", () => ({ apiFetch, isApiError: () => false }));

import { HOME_VISITS_TIMEOUT_MS, getVisitStats, getVisitStatsOrNull } from "./data";

const BID = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";

beforeEach(() => {
  apiFetch.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getVisitStats", () => {
  it("pide el mes indicado con el timeout por defecto de apiFetch", async () => {
    apiFetch.mockResolvedValue({ month: "2026-08" });
    await getVisitStats(BID, "2026-08");
    expect(apiFetch).toHaveBeenCalledWith(`/v1/businesses/${BID}/visits?month=2026-08`, {});
  });
});

describe("getVisitStatsOrNull (Inicio)", () => {
  it("usa un timeout corto para no bloquear Inicio", async () => {
    apiFetch.mockResolvedValue({ month: "2026-12" });
    await expect(getVisitStatsOrNull(BID)).resolves.toEqual({ month: "2026-12" });
    expect(HOME_VISITS_TIMEOUT_MS).toBeLessThanOrEqual(2000);
    expect(apiFetch).toHaveBeenCalledWith(`/v1/businesses/${BID}/visits`, { timeoutMs: HOME_VISITS_TIMEOUT_MS });
  });

  it("si la API falla o no responde a tiempo devuelve null (Inicio sin la tarjeta)", async () => {
    apiFetch.mockRejectedValue(Object.assign(new Error("network_error"), { status: 0 }));
    await expect(getVisitStatsOrNull(BID)).resolves.toBeNull();
  });
});

describe("getVisitStatsOrNull: errores de la API", () => {
  it("devuelve null cuando la API responde 500", async () => {
    apiFetch.mockRejectedValue(new ApiError(500, "unexpected_response"));
    await expect(getVisitStatsOrNull(BID)).resolves.toBeNull();
  });

  it("devuelve null cuando la API responde 403", async () => {
    apiFetch.mockRejectedValue(new ApiError(403, "not_owner"));
    await expect(getVisitStatsOrNull(BID)).resolves.toBeNull();
  });

  it("relanza el error de redirect() de next/navigation (sesión caducada) en vez de tragárselo", async () => {
    apiFetch.mockImplementation(() => {
      redirect("/login");
    });
    await expect(getVisitStatsOrNull(BID)).rejects.toMatchObject({ digest: expect.stringContaining("NEXT_REDIRECT") });
  });

  it("relanza el error de notFound() de next/navigation en vez de tragárselo", async () => {
    apiFetch.mockImplementation(() => {
      notFound();
    });
    await expect(getVisitStatsOrNull(BID)).rejects.toMatchObject({ digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK") });
  });
});
