import { defineMenuTemplate, MENU_TEMPLATE_CONTRACT } from "../define-template";

export default defineMenuTemplate({
  id: "deslizable",
  name: "Deslizable",
  description: "Un plato por pantalla sobre fondo oscuro; se pasan deslizando con el dedo.",
  // Negro cálido.
  ground: { tone: "dark", background: "#0F0E0D" },
  headingFont: "sans",
  contract: MENU_TEMPLATE_CONTRACT,
  loadMenu: () => import("./index").then((m) => m.DeslizableMenu),
  loadThumbnail: () => import("./thumbnail").then((m) => m.DeslizableThumbnail),
});
