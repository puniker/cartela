import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    // argon2 y SQLite en disco: los tests de integración tardan algo más que los unitarios.
    testTimeout: 20_000,
  },
});
