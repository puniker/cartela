import { rmSync } from "node:fs";

import { pino } from "pino";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createContainer, type Container } from "../../src/container";
import { buildApp } from "../../src/http/app";
import { openDatabase } from "../../src/infrastructure/sqlite/database";
import { FakeOAuthProvider, MemoryEmailSender, TestClock, fastPasswordHasher } from "../helpers/fakes";
import { createMigratedDatabase, testConfig } from "../helpers/test-app";

/**
 * Documento OpenAPI en `/docs/json`. createTestApp desactiva las docs, así que aquí se monta
 * la misma API con `docs.enabled = true` y se comprueba el contrato del diseño de la carta.
 */

type Node = Record<string, unknown>;
const node = (value: unknown): Node => value as Node;

let app: FastifyInstance;
let container: Container;
let dir: string;
let doc: Node;

/** Resuelve un `$ref` a `#/components/schemas/X`; cualquier otro nodo se devuelve tal cual. */
function deref(current: Node): Node {
  const ref = current.$ref;
  if (typeof ref !== "string") return current;
  const name = ref.replace("#/components/schemas/", "");
  return node((node(node(doc.components).schemas) as Node)[name]);
}

/** Propiedades de un objeto, siguiendo `$ref` y uniones `anyOf`/`oneOf` (uniendo las ramas). */
function propertiesOf(schema: Node): Record<string, Node> {
  const resolved = deref(schema);
  const result: Record<string, Node> = {};
  for (const [key, value] of Object.entries(node(resolved.properties ?? {}))) {
    result[key] = deref(node(value));
  }
  for (const branchKey of ["anyOf", "oneOf"] as const) {
    for (const branch of (resolved[branchKey] as Node[] | undefined) ?? []) {
      Object.assign(result, propertiesOf(deref(branch)));
    }
  }
  return result;
}

function jsonSchema(response: unknown): Node {
  return node(node(node(node(response).content)["application/json"]).schema);
}

function operation(path: string, method: "get" | "patch" | "post" | "put"): Node {
  return node(node(node(doc.paths)[path])[method]);
}

describe("documentación OpenAPI (/docs/json)", () => {
  beforeAll(async () => {
    const created = createMigratedDatabase();
    dir = created.dir;
    const config = { ...testConfig(dir), docs: { enabled: true, credentials: null } };
    const logger = pino({ level: "silent" });
    const connection = openDatabase(created.databasePath);
    container = createContainer(config, logger, {
      connection,
      clock: new TestClock(),
      emails: new MemoryEmailSender(),
      oauth: new FakeOAuthProvider(),
      passwords: fastPasswordHasher(),
    });
    app = await buildApp({
      config,
      useCases: container.useCases,
      files: container.context.files,
      logger,
      validateResponses: true,
    });
    await app.ready();

    const response = await app.inject({ method: "GET", url: "/docs/json" });
    expect(response.statusCode).toBe(200);
    doc = response.json() as Node;
  });

  afterAll(async () => {
    await app?.close();
    await container?.close();
    rmSync(dir, { recursive: true, force: true });
  });

  describe("PATCH /v1/businesses/{businessId}: cuerpo", () => {
    const body = () => {
      const op = operation("/v1/businesses/{businessId}", "patch");
      return deref(jsonSchema(node(op.requestBody)));
    };

    it("documenta accent_color, background_color y font_family", () => {
      const props = propertiesOf(body());
      expect(Object.keys(props)).toEqual(expect.arrayContaining(["accent_color", "background_color", "font_family"]));
    });

    it("accent_color y background_color son #RRGGBB o null", () => {
      const props = propertiesOf(body());
      for (const key of ["accent_color", "background_color"] as const) {
        const variants = (props[key]?.anyOf as Node[]) ?? [];
        expect(variants).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ type: "string", pattern: "^#[0-9A-Fa-f]{6}$" }),
            expect.objectContaining({ type: "null" }),
          ]),
        );
      }
    });

    it("font_family es un enum serif/sans/rounded y admite null", () => {
      const font = propertiesOf(body()).font_family;
      const variants = (font?.anyOf as Node[]) ?? [];
      const values = variants.find((variant) => variant.type === "string");
      expect(values?.enum).toEqual(["serif", "sans", "rounded"]);
      expect(variants).toEqual(expect.arrayContaining([expect.objectContaining({ type: "null" })]));
    });
  });

  describe("PATCH /v1/businesses/{businessId}: respuestas", () => {
    it("400 documenta los códigos invalid_color e invalid_font", () => {
      const op = operation("/v1/businesses/{businessId}", "patch");
      const errorBody = deref(jsonSchema(node(node(op.responses)["400"])));
      const code = propertiesOf(errorBody).error?.properties;
      const codes = (node(code)?.code as Node | undefined)?.enum as string[] | undefined;
      expect(codes).toEqual(expect.arrayContaining(["invalid_color", "invalid_font"]));
    });

    it("200 devuelve business con los tres campos de diseño", () => {
      const op = operation("/v1/businesses/{businessId}", "patch");
      const business = propertiesOf(deref(jsonSchema(node(node(op.responses)["200"]))))["business"];
      expect(Object.keys(propertiesOf(node(business)))).toEqual(
        expect.arrayContaining(["accent_color", "background_color", "font_family"]),
      );
    });

    it("GET /v1/businesses/{businessId} (BusinessSummary) incluye los tres campos", () => {
      const op = operation("/v1/businesses/{businessId}", "get");
      const props = propertiesOf(deref(jsonSchema(node(node(op.responses)["200"]))));
      expect(Object.keys(props)).toEqual(expect.arrayContaining(["accent_color", "background_color", "font_family"]));
    });

    it("GET /v1/me: cada membresía incluye los tres campos en business", () => {
      const op = operation("/v1/me", "get");
      const memberships = propertiesOf(deref(jsonSchema(node(node(op.responses)["200"]))))["memberships"];
      const item = node(node(memberships).items);
      const business = propertiesOf(deref(item))["business"];
      expect(Object.keys(propertiesOf(node(business)))).toEqual(
        expect.arrayContaining(["accent_color", "background_color", "font_family"]),
      );
    });

    it("GET /v1/public/menus/{slug}: la business de status ok incluye los tres campos", () => {
      const op = operation("/v1/public/menus/{slug}", "get");
      const schema = deref(jsonSchema(node(node(op.responses)["200"])));
      const okBranch = ((schema.oneOf as Node[]) ?? []).map(deref).find((branch) => {
        const status = propertiesOf(branch).status;
        return status?.const === "ok";
      });
      expect(okBranch).toBeDefined();
      const business = propertiesOf(node(okBranch))["business"];
      expect(Object.keys(propertiesOf(node(business)))).toEqual(
        expect.arrayContaining(["accent_color", "background_color", "font_family"]),
      );
    });

    it("GET /v1/public/menus/{slug}: platos con is_available y rama unpublished con los datos mínimos", () => {
      const op = operation("/v1/public/menus/{slug}", "get");
      const schema = deref(jsonSchema(node(node(op.responses)["200"])));
      const branch = (status: string) =>
        ((schema.oneOf as Node[]) ?? []).map(deref).find((candidate) => propertiesOf(candidate).status?.const === status);

      const categories = propertiesOf(node(branch("ok")))["categories"];
      const dishes = propertiesOf(deref(node(node(categories).items)))["dishes"];
      const dishProps = Object.keys(propertiesOf(deref(node(node(dishes).items))));
      expect(dishProps).toContain("is_available");
      expect(dishProps).not.toContain("sold_out_at");

      const unpublished = propertiesOf(node(branch("unpublished")))["business"];
      expect(Object.keys(propertiesOf(node(unpublished))).sort()).toEqual(
        ["default_language", "id", "logo_path", "name", "primary_color"].sort(),
      );
    });
  });

  describe("rediseño v4: agotados, reinicio diario y duplicar", () => {
    const responseProps = (path: string, method: "get" | "post" | "put", status: string) =>
      propertiesOf(deref(jsonSchema(node(node(operation(path, method).responses)[status]))));

    it("Dish incluye sold_out_at y BusinessSummary daily_reset_enabled", () => {
      expect(Object.keys(responseProps("/v1/businesses/{businessId}/dishes/{dishId}", "get", "200"))).toContain("sold_out_at");
      expect(Object.keys(responseProps("/v1/businesses/{businessId}", "get", "200"))).toContain("daily_reset_enabled");
    });

    it("POST …/duplicate: 201 con el plato y 404 dish_not_found", () => {
      const path = "/v1/businesses/{businessId}/dishes/{dishId}/duplicate";
      expect(Object.keys(responseProps(path, "post", "201"))).toEqual(expect.arrayContaining(["id", "sold_out_at"]));
      const notFound = propertiesOf(responseProps(path, "post", "404").error as Node).code;
      expect(notFound?.enum).toEqual(expect.arrayContaining(["dish_not_found", "not_member"]));
    });

    it("PUT …/daily-reset: cuerpo { daily_reset_enabled } y 200 BusinessSummary", () => {
      const op = operation("/v1/businesses/{businessId}/daily-reset", "put");
      expect(Object.keys(propertiesOf(deref(jsonSchema(node(op.requestBody)))))).toEqual(["daily_reset_enabled"]);
      expect(Object.keys(responseProps("/v1/businesses/{businessId}/daily-reset", "put", "200"))).toContain(
        "daily_reset_enabled",
      );
    });
  });

  describe("visitas de la carta", () => {
    const visitsPath = "/v1/businesses/{businessId}/visits";
    const recordPath = "/v1/public/menus/{slug}/visits";
    const errorCodes = (path: string, method: "get" | "post", status: string) =>
      (propertiesOf(
        propertiesOf(deref(jsonSchema(node(node(operation(path, method).responses)[status])))).error as Node,
      ).code?.enum ?? []) as string[];

    it("POST …/visits: cuerpo { source, device_language }, 204 y errores 400/404/429", () => {
      const op = operation(recordPath, "post");
      expect(op.tags).toEqual(["Visitas"]);
      expect(op.security).toEqual([{ internalKey: [] }]);
      const body = propertiesOf(deref(jsonSchema(node(op.requestBody))));
      expect(Object.keys(body).sort()).toEqual(["device_language", "source"]);
      expect(body.source?.enum).toEqual(["qr", "link"]);
      expect(Object.keys(node(op.responses))).toEqual(expect.arrayContaining(["204", "400", "403", "404", "429", "500"]));
      expect(errorCodes(recordPath, "post", "404")).toEqual(["not_found"]);
      expect(errorCodes(recordPath, "post", "400")).toEqual(["validation_failed"]);
    });

    it("GET …/visits: query month, sesión y 200 VisitStats con los tres periodos", () => {
      const op = operation(visitsPath, "get");
      expect(op.security).toEqual([{ internalKey: [], bearerAuth: [] }]);
      const parameters = (op.parameters as Node[]).map((parameter) => `${String(parameter.in)}:${String(parameter.name)}`);
      expect(parameters).toEqual(expect.arrayContaining(["path:businessId", "query:month"]));

      const props = propertiesOf(deref(jsonSchema(node(node(op.responses)["200"]))));
      expect(Object.keys(props).sort()).toEqual(
        [
          "business_created_at",
          "comparison",
          "current",
          "days_in_month",
          "first_visit_at",
          "generated_at",
          "is_current_month",
          "month",
          "previous_month_daily",
          "timezone",
        ].sort(),
      );
      expect(Object.keys(propertiesOf(node(props.current))).sort()).toEqual(
        ["by_weekday_hour", "daily", "from", "languages", "sources", "to", "total", "unknown_language_visits"].sort(),
      );
      expect(errorCodes(visitsPath, "get", "400")).toEqual(["validation_failed"]);
      expect(errorCodes(visitsPath, "get", "404")).toEqual(["not_member"]);
      expect(errorCodes(visitsPath, "get", "401")).toEqual(["not_authenticated"]);
    });
  });
});
