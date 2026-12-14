import * as folders from "./catalog";
import type { MenuTemplateManifest } from "./define-template";

/*
 * Todos los manifiestos de `catalog.ts`, aplanados (una carpeta exporta un manifiesto o un array
 * de variantes). Sin React ni código de las cartas: los loaders son thunks con import dinámico.
 *
 * Orden: el de las claves del namespace de `catalog.ts`, que en ES es ALFABÉTICO por nombre de
 * export (no el de las líneas). No importa: el orden visible lo da la BD (`templates.position`).
 */

type FolderExport = (typeof folders)[keyof typeof folders];
type Flatten<T> = T extends readonly (infer U)[] ? U : T;
/** Falla al compilar si algo de `catalog.ts` no es un manifiesto. */
type Manifest<T extends MenuTemplateManifest> = T;

/** Manifiesto de una plantilla implementada, con su id literal. */
export type ImplementedMenuTemplate = Manifest<Flatten<FolderExport>>;

export const MENU_TEMPLATE_MANIFESTS: readonly ImplementedMenuTemplate[] = (
  Object.values(folders) as readonly FolderExport[]
).flat();
