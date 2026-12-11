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

function operation(path: string, method: "get" | "patch"): Node {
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
  });
});
