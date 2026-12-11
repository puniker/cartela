import { describe, expect, it } from "vitest";

import { firstParam, safeNextPath, withNext } from "./navigation";

describe("safeNextPath", () => {
  it("acepta rutas internas", () => {
    expect(safeNextPath("/panel/carta")).toBe("/panel/carta");
    expect(safeNextPath("/invitacion/abc?x=1")).toBe("/invitacion/abc?x=1");
  });

  it("rechaza redirecciones abiertas", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "panel", "/\t/evil.com", ""]) {
      expect(safeNextPath(bad)).toBeNull();
    }
  });

  it("acepta URL absolutas solo del propio sitio", () => {
    const siteUrl = "http://localhost:3000";
    expect(safeNextPath("http://localhost:3000/invitacion/abc", { siteUrl })).toBe("/invitacion/abc");
    expect(safeNextPath("https://evil.com/panel", { siteUrl })).toBeNull();
    expect(safeNextPath("http://localhost:3000/", { siteUrl })).toBeNull();
  });

  it("desenvuelve /auth/callback?next=", () => {
    expect(safeNextPath("/auth/callback?next=%2Finvitacion%2Fabc")).toBe("/invitacion/abc");
    expect(safeNextPath("http://localhost:3000/auth/callback?next=/onboarding", { siteUrl: "http://localhost:3000" })).toBe(
      "/onboarding",
    );
  });

  it("withNext solo añade destinos válidos", () => {
    expect(withNext("/login", "/panel/qr")).toBe("/login?next=%2Fpanel%2Fqr");
    expect(withNext("/login", "//evil.com")).toBe("/login");
  });
});

describe("safeNextPath: entradas vacías y rutas raíz", () => {
  it("null, undefined, cadena vacía y solo espacios → null", () => {
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
    expect(safeNextPath("")).toBeNull();
    expect(safeNextPath("   ")).toBeNull();
  });

  it("'/' no aporta destino → null", () => {
    expect(safeNextPath("/")).toBeNull();
  });

  it("conserva ruta, query y hash", () => {
    expect(safeNextPath("/panel")).toBe("/panel");
    expect(safeNextPath("/panel/carta?tab=2#ficha")).toBe("/panel/carta?tab=2#ficha");
  });
});

describe("safeNextPath: rechazo de redirecciones abiertas", () => {
  it.each([
    ["//evil.com", "barra doble"],
    ["/\\evil.com", "barra + barra invertida"],
    ["\\\\evil.com", "dos barras invertidas"],
    ["https://evil.com", "URL absoluta externa"],
    ["javascript:alert(1)", "esquema javascript"],
    ["panel", "ruta relativa"],
  ])("rechaza %j (%s)", (input) => {
    expect(safeNextPath(input)).toBeNull();
  });

  it("rechaza caracteres de control reales (tab, CR, LF)", () => {
    expect(safeNextPath("/\t/evil.com")).toBeNull();
    expect(safeNextPath("/\r\nSet-Cookie:x=1")).toBeNull();
    expect(safeNextPath("/panel\n//evil.com")).toBeNull();
  });

  it("'/%0d%0a' (codificado, sin control reales) queda como ruta interna inofensiva", () => {
    // No es una cabecera ni una redirección externa: el navegador no decodifica el path.
    expect(safeNextPath("/%0d%0a")).toBe("/%0d%0a");
  });
});

describe("safeNextPath: URL absolutas", () => {
  const siteUrl = "http://localhost:3000";

  it("URL absoluta del propio sitio con siteUrl → path", () => {
    expect(safeNextPath("http://localhost:3000/panel?x=1", { siteUrl })).toBe("/panel?x=1");
  });

  it("URL absoluta del propio sitio sin siteUrl → null", () => {
    expect(safeNextPath("http://localhost:3000/panel")).toBeNull();
  });

  it("mismo host y otro puerto → null", () => {
    expect(safeNextPath("http://localhost:4000/panel", { siteUrl })).toBeNull();
  });

  it("mismo host con otro esquema → null", () => {
    expect(safeNextPath("https://localhost:3000/panel", { siteUrl })).toBeNull();
  });
});

describe("safeNextPath: desenvolver /auth/callback y /auth/confirm", () => {
  it("/auth/callback?next=%2Fpanel%2Fequipo → /panel/equipo", () => {
    expect(safeNextPath("/auth/callback?next=%2Fpanel%2Fequipo")).toBe("/panel/equipo");
  });

  it("/auth/confirm?next=https%3A%2F%2Fevil.com → null", () => {
    expect(safeNextPath("/auth/confirm?next=https%3A%2F%2Fevil.com")).toBeNull();
  });

  it("/auth/callback sin next → null", () => {
    expect(safeNextPath("/auth/callback")).toBeNull();
  });
});

describe("withNext", () => {
  it("sin query añade ?next=", () => {
    expect(withNext("/login", "/panel")).toBe("/login?next=%2Fpanel");
  });

  it("con query existente añade &next=", () => {
    expect(withNext("/login?error=enlace", "/panel")).toBe("/login?error=enlace&next=%2Fpanel");
  });

  it("con next inválido o vacío devuelve la ruta sin tocar", () => {
    expect(withNext("/login?error=enlace", "https://evil.com")).toBe("/login?error=enlace");
    expect(withNext("/login", null)).toBe("/login");
    expect(withNext("/login", undefined)).toBe("/login");
  });
});

describe("firstParam", () => {
  it("cadena → la cadena", () => {
    expect(firstParam("/panel")).toBe("/panel");
  });

  it("array → primer elemento", () => {
    expect(firstParam(["/a", "/b"])).toBe("/a");
  });

  it("undefined o array vacío → undefined", () => {
    expect(firstParam(undefined)).toBeUndefined();
    expect(firstParam([])).toBeUndefined();
  });
});
