import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { loadConfig } from "../../src/config";

const base = {
  DATABASE_PATH: "/data/db/cartela.db",
  STORAGE_DIR: "/data/files",
  API_PUBLIC_URL: "https://api.cartela.test/",
  WEB_BASE_URL: "https://cartela.test",
  API_INTERNAL_SECRET: "x".repeat(32),
};

describe("loadConfig", () => {
  it("valores por defecto y normalización", () => {
    const config = loadConfig({ ...base, RESEND_API_KEY: "", GOOGLE_CLIENT_ID: "" });
    expect(config).toMatchObject({
      nodeEnv: "development",
      host: "0.0.0.0",
      port: 4000,
      apiPublicUrl: "https://api.cartela.test",
      corsOrigins: ["https://cartela.test"],
      trustProxy: false,
      sessionTtlDays: 30,
      resend: null,
      google: null,
      emailOutboxDir: null,
      webRevalidateUrl: "https://cartela.test/api/revalidate",
      dailyResetJobEnabled: true,
    });
  });

  it("webhook de revalidación y tarea del reinicio diario configurables", () => {
    const config = loadConfig({
      ...base,
      WEB_REVALIDATE_URL: "https://interno.cartela.test/api/revalidate/",
      DAILY_RESET_JOB_ENABLED: "false",
    });
    expect(config.webRevalidateUrl).toBe("https://interno.cartela.test/api/revalidate");
    expect(config.dailyResetJobEnabled).toBe(false);
    expect(() => loadConfig({ ...base, WEB_REVALIDATE_URL: "no-es-url" })).toThrow("WEB_REVALIDATE_URL");
    expect(() => loadConfig({ ...base, DAILY_RESET_JOB_ENABLED: "quizá" })).toThrow("DAILY_RESET_JOB_ENABLED");
  });

  it("IA de importar carta: solo activa con AI_BASE_URL, AI_API_KEY y AI_MODEL", () => {
    expect(loadConfig({ ...base }).ai).toBeNull();
    expect(loadConfig({ ...base, AI_BASE_URL: "https://ai.test/v1/", AI_API_KEY: "", AI_MODEL: "chat" }).ai).toBeNull();
    expect(loadConfig({ ...base, AI_BASE_URL: "https://ai.test/v1/", AI_API_KEY: "k", AI_MODEL: "chat" }).ai).toEqual({
      baseUrl: "https://ai.test/v1",
      apiKey: "k",
      model: "chat",
    });
  });

  it(".env.example declara las variables de IA sin secreto y la web no conoce AI_API_KEY", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
    const example = readFileSync(path.join(root, "apps/api/.env.example"), "utf8");
    expect(example).toMatch(/^AI_BASE_URL=https?:\/\/\S+$/m);
    expect(example).toMatch(/^AI_API_KEY=$/m);
    expect(example).toMatch(/^AI_MODEL=\S+$/m);

    const webSrc = path.join(root, "apps/web");
    const hits = readdirSync(webSrc, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(tsx?|mjs|json|ts)$/.test(file) && !/node_modules|\.next/.test(file))
      .filter((file) => readFileSync(path.join(webSrc, file), "utf8").includes("AI_API_KEY"));
    expect(hits).toEqual([]);
  });

  it("TRUST_PROXY: booleano, nº de saltos o lista", () => {
    expect(loadConfig({ ...base, TRUST_PROXY: "true" }).trustProxy).toBe(true);
    expect(loadConfig({ ...base, TRUST_PROXY: "1" }).trustProxy).toBe(1);
    expect(loadConfig({ ...base, TRUST_PROXY: "10.0.0.1, 10.0.0.0/8" }).trustProxy).toEqual(["10.0.0.1", "10.0.0.0/8"]);
  });

  it("CORS_ORIGINS explícito y credenciales opcionales completas", () => {
    const config = loadConfig({
      ...base,
      CORS_ORIGINS: "https://a.test, https://b.test/",
      RESEND_API_KEY: "re_x",
      EMAIL_FROM: "Cartela <hola@cartela.test>",
      GOOGLE_CLIENT_ID: "id",
      GOOGLE_CLIENT_SECRET: "secret",
    });
    expect(config.corsOrigins).toEqual(["https://a.test", "https://b.test"]);
    expect(config.resend).toEqual({ apiKey: "re_x", from: "Cartela <hola@cartela.test>" });
    expect(config.google).toEqual({ clientId: "id", clientSecret: "secret" });
  });

  it.each([
    [{ API_INTERNAL_SECRET: "corta" }, "API_INTERNAL_SECRET"],
    [{ DATABASE_PATH: undefined }, "DATABASE_PATH"],
    [{ WEB_BASE_URL: "no-es-url" }, "WEB_BASE_URL"],
    [{ API_PUBLIC_URL: "ftp://api.test" }, "API_PUBLIC_URL"],
    [{ RESEND_API_KEY: "re_x" }, "EMAIL_FROM"],
    [{ GOOGLE_CLIENT_ID: "id" }, "GOOGLE_CLIENT_ID"],
    [{ PORT: "99999" }, "PORT"],
  ])("falla al arrancar si la configuración no es válida (%j)", (override, variable) => {
    expect(() => loadConfig({ ...base, ...override })).toThrow(variable);
  });
});
