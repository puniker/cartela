import type { AllergenCode } from "@cartela/shared/allergens";

import { cn } from "@/lib/utils";

import { AllergenIcon } from "./allergen-icon";

/**
 * Alérgeno con icono + texto (el texto lo pone quien llama, en el idioma que toque,
 * a partir de `allergens.texts`). Sin estilos de color propios: hereda `currentColor`.
 */
export function AllergenBadge({
  code,
  label,
  className,
  iconClassName,
}: {
  code: AllergenCode;
  label: string;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <AllergenIcon code={code} className={iconClassName ?? "size-5 shrink-0"} />
      <span>{label}</span>
    </span>
  );
}

export type AllergenListItem = { code: AllergenCode; label: string };

/** Lista semántica de alérgenos (`<ul>` con nombre accesible). No pinta nada si está vacía. */
export function AllergenList({
  items,
  label = "Alérgenos",
  lang,
  className,
  itemClassName,
  iconClassName,
}: {
  items: readonly AllergenListItem[];
  /** Nombre accesible de la lista (en el idioma de la página). */
  label?: string;
  /** Idioma de los textos, si difiere del de la página. */
  lang?: string;
  className?: string;
  itemClassName?: string;
  iconClassName?: string;
}) {
  if (items.length === 0) return null;
  return (
    <ul aria-label={label} lang={lang} className={cn("flex flex-wrap gap-x-3 gap-y-1", className)}>
      {items.map((item) => (
        <li key={item.code} className={itemClassName}>
          <AllergenBadge code={item.code} label={item.label} iconClassName={iconClassName} />
        </li>
      ))}
    </ul>
  );
}
