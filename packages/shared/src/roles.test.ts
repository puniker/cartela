import { describe, expect, it } from "vitest";

import { PERMISSIONS, can, type MemberRole } from "./roles";

describe("can() (matriz del plan §4)", () => {
  it("admin puede todo", () => {
    for (const permission of PERMISSIONS) expect(can("admin", permission)).toBe(true);
  });

  it("staff: ver negocio, carta y visitas, editar carta y QR; nunca ajustes ni equipo", () => {
    expect(can("staff", "business:read")).toBe(true);
    expect(can("staff", "menu:read")).toBe(true);
    expect(can("staff", "menu:write")).toBe(true);
    expect(can("staff", "qr:write")).toBe(true);
    expect(can("staff", "visits:read")).toBe(true);
    expect(can("staff", "business:update")).toBe(false);
    expect(can("staff", "team:manage")).toBe(false);
  });

  it("importar la carta desde foto (menu:import) es solo del admin", () => {
    expect(can("admin", "menu:import")).toBe(true);
    expect(can("staff", "menu:import")).toBe(false);
  });

  it("un rol desconocido en tiempo de ejecución no tiene permisos", () => {
    expect(can("owner" as MemberRole, "business:read")).toBe(false);
    expect(can("toString" as MemberRole, "business:read")).toBe(false);
  });
});
