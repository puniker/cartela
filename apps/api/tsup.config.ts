import { defineConfig } from "tsup";

/**
 * Bundle de producción: `dist/main.js` (ESM). `@cartela/shared` es TypeScript fuente
 * (paquete "just in time"), así que va DENTRO del bundle; el resto de dependencias de
 * runtime (`dependencies`) se quedan externas y se instalan en la imagen.
 */
export default defineConfig({
  entry: ["src/main.ts"],
  format: ["esm"],
  platform: "node",
  target: "node24",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  splitting: false,
  noExternal: ["@cartela/shared"],
});
