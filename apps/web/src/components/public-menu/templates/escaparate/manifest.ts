import { defineMenuTemplate, MENU_TEMPLATE_CONTRACT } from "../define-template";

export default defineMenuTemplate({
  id: "escaparate",
  name: "Escaparate",
  description: "Las categorías en tarjetas grandes; cada una se abre a pantalla completa, como una app.",
  // Marfil cálido, cercano a una app.
  ground: { tone: "light", background: "#F6F3EE" },
  headingFont: "rounded",
  contract: MENU_TEMPLATE_CONTRACT,
  loadMenu: () => import("./index").then((m) => m.EscaparateMenu),
  loadThumbnail: () => import("./thumbnail").then((m) => m.EscaparateThumbnail),
});
