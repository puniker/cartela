import { afterEach, describe, expect, it, vi } from "vitest";

import { safeNextPath } from "@/lib/navigation";

import { resolvePostLoginPath } from "./post-login";

const SITE = "http://localhost:3000";

afterEach(() => {
  vi.unstubAllEnvs();
});

/** Contador de membresías falso (en la app consulta `GET /v1/me` con el token recién emitido). */
function counter(result: number | Error) {
  return vi.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
}

describe("resolvePostLoginPath sin next", () => {
  it("sin membresías → /onboarding", async () => {
    expect(await resolvePostLoginPath(null, counter(0))).toBe("/onboarding");
  });

  it("con al menos una membresía → /panel", async () => {
    expect(await resolvePostLoginPath(null, counter(2))).toBe("/panel");
  });

  it("consulta las membresías una sola vez", async () => {
    const count = counter(1);
    await resolvePostLoginPath(null, count);
    expect(count).toHaveBeenCalledTimes(1);
  });

  it("si la consulta falla → /panel (el panel decide el resto)", async () => {
    expect(await resolvePostLoginPath(null, counter(new Error("boom")))).toBe("/panel");
  });
});

describe("resolvePostLoginPath con next", () => {
  it("un next interno válido se respeta sin consultar membresías", async () => {
    const count = counter(0);
    expect(await resolvePostLoginPath("/panel/qr", count)).toBe("/panel/qr");
    expect(count).not.toHaveBeenCalled();
  });

  it("un next interno con query se respeta tal cual", async () => {
    expect(await resolvePostLoginPath("/panel/carta?tab=2", counter(0))).toBe("/panel/carta?tab=2");
  });

  it("una URL absoluta del propio sitio se convierte en ruta interna", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
    expect(await resolvePostLoginPath(`${SITE}/onboarding`, counter(3))).toBe("/onboarding");
  });

  it("el flujo real descarta un next externo (saneado con safeNextPath) y decide por membresías", async () => {
    const next = safeNextPath("https://evil.com/panel", { siteUrl: SITE });
    expect(next).toBeNull();
    expect(await resolvePostLoginPath(next, counter(0))).toBe("/onboarding");
  });

  it("el flujo real descarta //evil.com y decide por membresías", async () => {
    const next = safeNextPath("//evil.com");
    expect(await resolvePostLoginPath(next, counter(3))).toBe("/panel");
  });

  // Defensa en profundidad: resolvePostLoginPath sanea `next` aunque el llamador no lo haga.
  it("un next externo pasado directamente NO debe devolverse como destino", async () => {
    const destination = await resolvePostLoginPath("https://evil.com", counter(0));
    expect(["/panel", "/onboarding"]).toContain(destination);
  });

  it("un next de tipo //host pasado directamente NO debe devolverse como destino", async () => {
    const destination = await resolvePostLoginPath("//evil.com", counter(0));
    expect(destination.startsWith("//")).toBe(false);
  });
});
