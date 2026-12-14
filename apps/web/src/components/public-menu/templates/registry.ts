import { lazy, type ComponentType, type LazyExoticComponent } from "react";

import { MENU_TEMPLATE_MANIFESTS, type MenuTemplateId } from "@/lib/public-menu/template";

import type { MenuTemplateProps } from "./types";

/**
 * Plantilla → componente de carta, cargado con `manifest.loadMenu()` (sin imports estáticos de
 * plantillas: ningún fichero común conoce ids). Lo usan `PublicMenu` (servidor, `/c/...`) y,
 * a través de él, el host de la vista previa (cliente, bajo `<Suspense>`).
 *
 * Ojo: en `/c` esto NO separa el JS de las demás plantillas (Turbopack mete en la página todo
 * módulo `"use client"` alcanzable desde el servidor, también por `import()`); lo que lo separa
 * es la regla de islas de cada plantilla (README.md). En la vista previa sí reduce el bundle.
 */

type MenuTemplateComponent = LazyExoticComponent<ComponentType<MenuTemplateProps>>;

/**
 * Un `lazy` por plantilla, creado al cargar el módulo (no carga nada hasta pintarse). Estable
 * entre renders. Se indexa con un id ya resuelto (`resolveMenuTemplate`: no implementada o
 * desconocida → la de por defecto); al ser un objeto de módulo, React (y la regla
 * `react-hooks/static-components`) lo ven como un componente estático.
 */
export const MENU_TEMPLATE_COMPONENTS: Readonly<Record<MenuTemplateId, MenuTemplateComponent>> = Object.fromEntries(
  MENU_TEMPLATE_MANIFESTS.map((manifest) => [
    manifest.id,
    lazy(() => manifest.loadMenu().then((Menu) => ({ default: Menu }))),
  ]),
) as Record<MenuTemplateId, MenuTemplateComponent>;
