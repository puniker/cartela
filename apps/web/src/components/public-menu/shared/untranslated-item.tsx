import type { AppLanguage } from "@cartela/shared/languages";
import { LanguagesIcon } from "lucide-react";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { DishView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

/**
 * Aviso de un plato sin traducir («Sin traducir · se muestra en castellano», diseño xmNco): su
 * nombre o descripción salen en castellano (con `lang="es"`, `langOf`). Nunca en `es`.
 */
export function UntranslatedItem({
  dish,
  lang,
  texts,
  className,
}: {
  dish: Pick<DishView, "hasFallback">;
  lang: AppLanguage;
  texts: Pick<MenuTexts, "untranslatedItem">;
  className?: string;
}) {
  if (!dish.hasFallback || lang === "es") return null;
  return (
    <p className={cn("flex items-center gap-1.5 text-[12.5px] text-muted-foreground italic", className)}>
      <LanguagesIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <span>{texts.untranslatedItem}</span>
    </p>
  );
}
