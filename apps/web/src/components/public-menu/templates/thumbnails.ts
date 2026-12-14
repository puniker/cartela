import { lazy, type ComponentType, type LazyExoticComponent } from "react";

import { MENU_TEMPLATE_MANIFESTS, type MenuTemplateId } from "@/lib/public-menu/template";

import type { MenuThumbnailProps } from "./types";

/**
 * Plantilla → miniatura estática del selector de plantillas del panel (D10: sin iframes),
 * cargada con `manifest.loadThumbnail()`. Separado de registry.ts para que el panel no cargue las
 * cartas. Las miniaturas no importan islas ni CSS propio de la plantilla. Va bajo `<Suspense>`.
 */

type MenuThumbnailComponent = LazyExoticComponent<ComponentType<MenuThumbnailProps>>;

/** Un `lazy` por plantilla, estable entre renders; se indexa con un id implementado (ver registry.ts). */
export const MENU_THUMBNAIL_COMPONENTS: Readonly<Record<MenuTemplateId, MenuThumbnailComponent>> = Object.fromEntries(
  MENU_TEMPLATE_MANIFESTS.map((manifest) => [
    manifest.id,
    lazy(() => manifest.loadThumbnail().then((Thumbnail) => ({ default: Thumbnail }))),
  ]),
) as Record<MenuTemplateId, MenuThumbnailComponent>;
