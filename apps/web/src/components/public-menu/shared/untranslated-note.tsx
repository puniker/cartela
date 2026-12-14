import type { AppLanguage } from "@cartela/shared/languages";
import { InfoIcon } from "lucide-react";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { MenuView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

/** Aviso de que algún texto sale en castellano por falta de traducción. Nunca en `es`. */
export function UntranslatedNote({
  view,
  lang,
  texts,
  className,
}: {
  view: Pick<MenuView, "hasFallback">;
  lang: AppLanguage;
  texts: Pick<MenuTexts, "untranslatedNote">;
  className?: string;
}) {
  if (!view.hasFallback || lang === "es") return null;
  return (
    <p className={cn("flex items-start gap-2 text-sm text-muted-foreground", className)}>
      <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>{texts.untranslatedNote}</span>
    </p>
  );
}
