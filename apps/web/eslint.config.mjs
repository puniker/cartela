import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // `@cartela/shared` (raíz) y `@cartela/shared/schemas` arrastran zod: solo tipos.
    // Los valores salen de los subpaths puros (`/languages`, `/slug`, `/auth`, `/images`...),
    // así zod nunca llega al JS de cliente aunque un módulo se importe desde un componente.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@cartela/shared",
              message: "Incluye zod. Usa `import type` o un subpath puro (@cartela/shared/languages, /slug, /auth...).",
              allowTypeImports: true,
            },
            {
              name: "@cartela/shared/schemas",
              message: "Incluye zod. Usa `import type` o un subpath puro (@cartela/shared/languages, /slug, /auth...).",
              allowTypeImports: true,
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    // Carpetas de otros equipos (UI/UX): no forman parte del bundle.
    "design/**",
  ]),
]);

export default eslintConfig;
