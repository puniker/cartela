import { LanguagesIcon, UtensilsIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type MenuTab = "dishes" | "languages";

export type MenuTabsProps = {
  /** Pestaña de la página actual. */
  active: MenuTab;
  /** Destino de «Platos» (p. ej. `/panel/carta`). */
  dishesHref: string;
  /** Destino de «Idiomas» (p. ej. `/panel/carta?pestana=idiomas`). */
  languagesHref: string;
  /** Número de platos (contador de «Platos»). Sin él no se pinta el contador. */
  dishCount?: number;
  /** Platos a los que les falta traducción («N sin traducir»). Con 0 o sin él no se pinta. */
  untranslatedCount?: number;
  className?: string;
};

/**
 * «Pestañas Carta» de «02 · Sistema»: Platos · Idiomas con subrayado de 3 px en `primary`.
 * Son enlaces (navegación entre vistas de /panel/carta), no un `tablist`: la activa lleva
 * `aria-current="page"`. Altura táctil de 44 px.
 */
export function MenuTabs({
  active,
  dishesHref,
  languagesHref,
  dishCount,
  untranslatedCount,
  className,
}: MenuTabsProps) {
  return (
    <nav aria-label="Secciones de la carta" className={cn("border-b", className)}>
      <ul className="-mb-px flex gap-6">
        <li>
          <MenuTabLink href={dishesHref} active={active === "dishes"} icon={<UtensilsIcon aria-hidden="true" />}>
            Platos
            {dishCount !== undefined ? (
              <span className="inline-flex h-5.5 items-center rounded-full bg-muted px-2 text-xs font-bold text-muted-foreground tabular-nums">
                {dishCount}
                <span className="sr-only">{dishCount === 1 ? " plato" : " platos"}</span>
              </span>
            ) : null}
          </MenuTabLink>
        </li>
        <li>
          <MenuTabLink href={languagesHref} active={active === "languages"} icon={<LanguagesIcon aria-hidden="true" />}>
            Idiomas
            {untranslatedCount ? (
              <span className="inline-flex h-5.5 items-center rounded-full bg-warning-soft px-2 text-xs font-bold whitespace-nowrap text-warning-foreground tabular-nums">
                {untranslatedCount} sin traducir
              </span>
            ) : null}
          </MenuTabLink>
        </li>
      </ul>
    </nav>
  );
}

function MenuTabLink({
  href,
  active,
  icon,
  children,
}: {
  href: string;
  active: boolean;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex h-11 items-center gap-2 px-0.5 text-base whitespace-nowrap transition-colors [&>svg]:size-4.5 [&>svg]:shrink-0",
        "after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-full",
        active
          ? "font-bold text-foreground after:bg-primary"
          : "font-semibold text-muted-foreground after:bg-transparent hover:text-foreground",
      )}
    >
      {icon}
      {children}
    </Link>
  );
}
