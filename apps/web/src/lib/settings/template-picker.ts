/**
 * Qué muestra la galería de plantillas de «Diseño de la carta» a partir del catálogo de la API
 * (tabla `templates`) y de las plantillas implementadas en la web (manifiestos). Puro: se prueba
 * sin React. Spec rediseno-v4 D5 y D6.
 *
 * - La BD manda en disponibilidad, `is_premium`, orden, nombre y descripción: se itera el
 *   catálogo en su orden. Una plantilla implementada que no está en el catálogo no aparece.
 * - «Disponibles»: las gratuitas. Solo se pueden elegir si la web las sabe pintar
 *   (`implemented`); si no (catálogo por delante de la web), se muestran con una miniatura
 *   genérica y deshabilitadas, para que la galería no se rompa.
 * - «Más plantillas · Próximamente»: las `is_premium`. Se pueden «ver» (aviso en la vista
 *   previa), nunca aplicar. Sin precios ni planes.
 */
import { isMenuTemplateId, type MenuTemplateId } from "@/lib/public-menu/template";

import type { TemplateOption } from "./validation";

export type AvailableTemplate = {
  option: TemplateOption;
  /** Id implementado (hay miniatura y carta), o `null` si la web aún no la sabe pintar. */
  implemented: MenuTemplateId | null;
};

export type TemplateGallery = {
  available: AvailableTemplate[];
  comingSoon: TemplateOption[];
};

export function templateGallery(catalog: readonly TemplateOption[]): TemplateGallery {
  const available: AvailableTemplate[] = [];
  const comingSoon: TemplateOption[] = [];
  for (const option of catalog) {
    if (option.is_premium) comingSoon.push(option);
    else available.push({ option, implemented: isMenuTemplateId(option.id) ? option.id : null });
  }
  return { available, comingSoon };
}

/** Nombre visible de una plantilla: el del catálogo o, si no está, el id tal cual. */
export function templateNameOf(catalog: readonly Pick<TemplateOption, "id" | "name">[] | null, id: string): string {
  return catalog?.find((t) => t.id === id)?.name ?? id;
}
