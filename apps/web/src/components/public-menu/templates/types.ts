import type { MenuFont } from "@cartela/shared/business";
import type { AppLanguage } from "@cartela/shared/languages";

import type { MenuColors } from "@/lib/menu-colors";
import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { PublicMenuBusiness } from "@/lib/public-menu/types";
import type { MenuView } from "@/lib/public-menu/view-model";

/*
 * Contrato de plantilla (specs/plantillas-carta-v2/spec.md §3). Toda plantilla es un componente
 * UNIVERSAL: sin "use client" en la raíz, síncrono, sin datos propios ni imports server-only.
 * Se pinta en el servidor en `/c/...` y dentro del host de cliente de la vista previa.
 */

/** Props de la carta de una plantilla (`manifest.loadMenu`, registry.ts). */
export type MenuTemplateProps = {
  /** Nombre, slug, ubicación, idiomas activos… */
  business: PublicMenuBusiness;
  /** Idioma de la carta. */
  lang: AppLanguage;
  /** `buildMenuView(menu, lang, catálogo de alérgenos)`: textos con fallback, precios y alérgenos. */
  view: MenuView;
  /** `getMenuTexts(lang)`. */
  texts: MenuTexts;
  /** Un solo juego (§4), ya derivado con la plantilla. */
  colors: MenuColors;
  /** Tipografía efectiva de los títulos (`resolveMenuFont`). */
  font: MenuFont;
  /** URL pública del logo o `blob:` en la vista previa; `null` sin logo. */
  logoUrl: string | null;
};

/** Props de la miniatura de una plantilla en el selector del panel (`manifest.loadThumbnail`, thumbnails.ts). */
export type MenuThumbnailProps = {
  /** Derivados CON ESTA plantilla. */
  colors: MenuColors;
  font: MenuFont;
  name: string;
  logoUrl: string | null;
};
