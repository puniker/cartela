import { defineMenuTemplate, MENU_TEMPLATE_CONTRACT } from "../define-template";

/*
 * Mañana (cafetería y zumos): rejilla de tarjetas a 2 columnas, chips de categoría con icono y
 * ficha de plato en hoja inferior. Nunito ExtraBold + Hanken Grotesk. Fondo salvia muy claro; el
 * color del local hace de acento (sin foto, la tarjeta pone el nombre sobre un bloque de ese color).
 * Diseño: design/rediseno/export/07-carta-publica (QDXBj, HTDpD, zyKg6).
 */
export default defineMenuTemplate({
  id: "manana",
  name: "Mañana",
  description: "Cafetería y zumos: tarjetas en rejilla, chips con icono y ficha en hoja inferior.",
  ground: { tone: "light", background: "#F3F7EF" },
  headingFont: "rounded",
  editable: { primary: true, accent: true, background: true, fonts: ["serif", "rounded", "sans"] },
  contract: MENU_TEMPLATE_CONTRACT,
  loadMenu: () => import("./index").then((m) => m.MananaMenu),
  loadThumbnail: () => import("./thumbnail").then((m) => m.MananaThumbnail),
});
