import type { MenuFont } from "@cartela/shared/business";
import type { ComponentType } from "react";

import type { MenuTemplateGround } from "@/lib/menu-colors";

import type { MenuTemplateProps, MenuThumbnailProps } from "./types";

/*
 * Manifiesto de una plantilla de carta: todo lo que el resto de la web necesita saber de ella
 * sin cargar su código. Cada carpeta de `templates/` exporta por defecto su manifiesto (o un
 * array, si es una familia de variantes como `lista/`) y `catalog.ts` las enumera.
 * Guía para añadir una plantilla: ./README.md.
 */

/**
 * Versión del contrato de props (`MenuTemplateProps` y `MenuThumbnailProps`, types.ts). Se sube
 * cuando cambian de forma incompatible: las plantillas que declaren otra versión no compilan.
 */
export const MENU_TEMPLATE_CONTRACT = 1;

/** Patrón del id de una plantilla (= `templates.id` en la BD). */
export const MENU_TEMPLATE_ID_PATTERN = /^[a-z][a-z0-9-]{1,31}$/;

export type MenuTemplateManifest = {
  /** = `templates.id` en la BD. Minúsculas, dígitos y guiones (`MENU_TEMPLATE_ID_PATTERN`). */
  id: string;
  /** Nombre por defecto si no hay catálogo de la API (el catálogo manda). */
  name: string;
  /** Una línea, en castellano (respaldo; el catálogo de la API manda). */
  description: string;
  /** Paleta base fija: tono y fondo `#RRGGBB` (specs/plantillas-carta-v2/spec.md §4.1). */
  ground: MenuTemplateGround;
  /** Tipografía de los títulos cuando el negocio no elige otra (`font_family` nulo). */
  headingFont: MenuFont;
  /** Versión del contrato de props que implementa: `MENU_TEMPLATE_CONTRACT`. */
  contract: typeof MENU_TEMPLATE_CONTRACT;
  /** Plantilla de respaldo (id desconocido, premium sin implementar…). Exactamente una. */
  isDefault?: true;
  /**
   * Carga la carta: `() => import("./index").then((m) => m.MiMenu)`. Importar el manifiesto no
   * carga la carta (thunk con import dinámico).
   */
  loadMenu: () => Promise<ComponentType<MenuTemplateProps>>;
  /** Carga la miniatura del selector del panel, igual que `loadMenu`. */
  loadThumbnail: () => Promise<ComponentType<MenuThumbnailProps>>;
};

/**
 * Declara el manifiesto de una plantilla. Identidad tipada: valida la forma y conserva el id
 * literal, del que sale la unión `MenuTemplateId` (lib/public-menu/template.ts).
 */
export function defineMenuTemplate<const M extends MenuTemplateManifest>(manifest: M): M {
  return manifest;
}
