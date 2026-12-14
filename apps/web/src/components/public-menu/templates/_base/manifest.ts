import { defineMenuTemplate, MENU_TEMPLATE_CONTRACT } from "../define-template";

/*
 * Plantilla de partida: NO está en ../catalog.ts (no se registra). Al copiarla, borra este
 * comentario y cambia el id (= `templates.id` de la migración), el nombre, la descripción, la
 * paleta, la tipografía y los nombres de los exports (BaseMenu, BaseThumbnail…; ../README.md).
 */
export default defineMenuTemplate({
  id: "base",
  name: "Base",
  description: "Plantilla de partida: una lista sencilla para copiar y adaptar.",
  ground: { tone: "light", background: "#FFFFFF" },
  headingFont: "sans",
  contract: MENU_TEMPLATE_CONTRACT,
  loadMenu: () => import("./index").then((m) => m.BaseMenu),
  loadThumbnail: () => import("./thumbnail").then((m) => m.BaseThumbnail),
});
