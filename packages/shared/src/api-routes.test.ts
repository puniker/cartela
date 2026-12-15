import { describe, expect, it } from "vitest";

import { API_ROUTE_PATTERNS, apiRoutes, buildPath } from "./api-routes";

describe("api-routes", () => {
  it("las funciones rellenan los patrones que registra la API", () => {
    expect(apiRoutes.businessMenu("b1")).toBe("/v1/businesses/b1/menu");
    expect(apiRoutes.menuImportProposal("b1")).toBe("/v1/businesses/b1/menu/import/proposal");
    expect(apiRoutes.menuImport("b1")).toBe("/v1/businesses/b1/menu/import");
    expect(apiRoutes.category("b1", "c1")).toBe("/v1/businesses/b1/categories/c1");
    expect(apiRoutes.categoryDishesOrder("b1", "c1")).toBe("/v1/businesses/b1/categories/c1/dishes/order");
    expect(apiRoutes.dishImage("b1", "d1")).toBe("/v1/businesses/b1/dishes/d1/image");
    expect(apiRoutes.dishDuplicate("b1", "d1")).toBe("/v1/businesses/b1/dishes/d1/duplicate");
    expect(apiRoutes.businessDailyReset("b1")).toBe("/v1/businesses/b1/daily-reset");
    expect(apiRoutes.qrDesign("b1")).toBe("/v1/businesses/b1/qr-design");
    expect(apiRoutes.upload("tk")).toBe("/v1/uploads/tk");
    expect(apiRoutes.publicMenu("bar-pepe")).toBe("/v1/public/menus/bar-pepe");
    expect(apiRoutes.publicMenuVisits("bar-pepe")).toBe("/v1/public/menus/bar-pepe/visits");
    expect(apiRoutes.me()).toBe(API_ROUTE_PATTERNS.me);
  });

  it("codifica los parámetros", () => {
    expect(apiRoutes.publicMenu("a/b?c")).toBe("/v1/public/menus/a%2Fb%3Fc");
  });

  it("disponibilidad de slug con query", () => {
    expect(apiRoutes.slugAvailability({ slug: "bar pepe" })).toBe("/v1/slugs/availability?slug=bar%20pepe");
    expect(apiRoutes.slugAvailability({ slug: "bar", business_id: "b1" })).toBe(
      "/v1/slugs/availability?slug=bar&business_id=b1",
    );
  });

  it("visitas del local, con mes opcional", () => {
    expect(apiRoutes.businessVisits("b1")).toBe("/v1/businesses/b1/visits");
    expect(apiRoutes.businessVisits("b1", { month: "2026-12" })).toBe("/v1/businesses/b1/visits?month=2026-12");
  });

  it("buildPath falla si falta un parámetro", () => {
    expect(() => buildPath(API_ROUTE_PATTERNS.dish, { businessId: "b1" } as never)).toThrow(/dishId/);
  });

  it("todas las rutas de negocio cuelgan de /v1 salvo health y files", () => {
    for (const [name, pattern] of Object.entries(API_ROUTE_PATTERNS)) {
      if (name === "health" || name === "files") continue;
      expect(pattern.startsWith("/v1/")).toBe(true);
    }
  });
});
