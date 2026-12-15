import { defineMenuTemplate, MENU_TEMPLATE_CONTRACT } from "../define-template";

/*
 * Mantel (restaurante): lista larga de lectura con pestañas de categoría fijas arriba, puntos
 * guía hasta el precio y foto pequeña opcional a la derecha. Fraunces + Hanken Grotesk.
 * Diseño: design/rediseno/export/07-carta-publica (ecEiO, gl1GR, xmNco, lrgDd).
 * Plantilla de respaldo (`isDefault`): negocios con una plantilla sin implementar.
 */
export default defineMenuTemplate({
  id: "mantel",
  name: "Mantel",
  description: "Restaurante: lista larga con pestañas de categoría y foto pequeña opcional.",
  ground: { tone: "light", background: "#FFFFFF" },
  headingFont: "serif",
  editable: { primary: true, accent: true, background: true, fonts: ["serif", "rounded", "sans"] },
  contract: MENU_TEMPLATE_CONTRACT,
  isDefault: true,
  loadMenu: () => import("./index").then((m) => m.MantelMenu),
  loadThumbnail: () => import("./thumbnail").then((m) => m.MantelThumbnail),
});
