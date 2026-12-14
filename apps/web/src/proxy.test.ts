import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { SESSION_COOKIE } from "@/lib/cookies";

import { proxy } from "./proxy";

function request(path: string, withSession = false) {
  const req = new NextRequest(new URL(path, "https://cartela.example"));
  if (withSession) req.cookies.set(SESSION_COOKIE, "token");
  return req;
}

describe("proxy: rutas protegidas", () => {
  it.each(["/vista-previa", "/vista-previa/x", "/panel", "/panel/diseno", "/onboarding"])(
    "%s sin sesión → /login con next",
    (path) => {
      const response = proxy(request(path));
      expect(response.status).toBe(307);
      const location = new URL(response.headers.get("location") ?? "");
      expect(location.pathname).toBe("/login");
      expect(location.searchParams.get("next")).toBe(path);
    },
  );

  it.each(["/vista-previa", "/vista-previa/x", "/panel/diseno"])("%s con cookie de sesión → sigue", (path) => {
    const response = proxy(request(path, true));
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each(["/", "/vista-previa-otra", "/vistaprevia"])("%s no está protegida", (path) => {
    expect(proxy(request(path)).headers.get("location")).toBeNull();
  });
});

describe("proxy: webhook de revalidación", () => {
  it("/api/revalidate pasa sin sesión, sin redirección ni rewrite (lo autentica la X-Internal-Key)", () => {
    const req = new NextRequest(new URL("/api/revalidate", "https://cartela.example"), { method: "POST" });
    const response = proxy(req);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
