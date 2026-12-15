import { defineMenuTemplate, MENU_TEMPLATE_CONTRACT } from "../define-template";

/*
 * Noche (bar de copas): portada con el índice de categorías a pantalla completa; cada categoría
 * es una vista con fichas de foto grande y cada bebida, una ficha a pantalla completa con
 * anterior/siguiente. Big Shoulders + Hanken Grotesk. Siempre oscura (paleta fija, no un tema):
 * fondo berenjena muy oscuro; el color del local hace de latón de acento.
 * Diseño: design/rediseno/export/07-carta-publica (g6R8G, z50FyT, e2S5lP, CBj0V).
 */
export default defineMenuTemplate({
  id: "noche",
  name: "Noche",
  description: "Bar de copas: índice de categorías, fichas con foto grande y siempre oscura.",
  ground: { tone: "dark", background: "#14101C" },
  headingFont: "sans",
  // Paleta oscura fija: sin fondo editable.
  editable: { primary: true, accent: true, background: false, fonts: ["serif", "rounded", "sans"] },
  contract: MENU_TEMPLATE_CONTRACT,
  loadMenu: () => import("./index").then((m) => m.NocheMenu),
  loadThumbnail: () => import("./thumbnail").then((m) => m.NocheThumbnail),
});
