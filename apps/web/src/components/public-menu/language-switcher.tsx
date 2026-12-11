import type { AppLanguage } from "@cartela/shared/languages";

import { LanguageFlag } from "@/components/flags";
import { getMenuLanguageName } from "@/lib/public-menu/menu-i18n";
import { menuPath } from "@/lib/public-menu/routing";
import { cn } from "@/lib/utils";

/**
 * Selector de idioma sin JS: una fila de enlaces `/c/<slug>/<lang>` con bandera y código
 * (y el nombre completo desde `sm`; en móvil, en `sr-only`). Solo los idiomas activos; con uno solo no se muestra.
 * `MenuEnhancements` guarda la cookie `carta_lang` al elegir (si hay JS).
 */
export function LanguageSwitcher({
  slug,
  current,
  languages,
  label,
  className,
}: {
  slug: string;
  current: AppLanguage;
  languages: readonly AppLanguage[];
  /** `aria-label` de la fila ("Idioma" en el idioma de la carta). */
  label: string;
  className?: string;
}) {
  if (languages.length < 2) return null;

  return (
    <nav aria-label={label} className={cn("min-w-0", className)}>
      <ul className="pm-scroll-x pm-fade-start pm-fade-end flex gap-1 p-1 pr-6" data-menu-langs="">
        {languages.map((code) => {
          const isCurrent = code === current;
          const name = getMenuLanguageName(code);
          return (
            <li key={code} className="shrink-0">
              <a
                href={menuPath(slug, code)}
                hrefLang={code}
                lang={code}
                data-menu-lang={code}
                aria-current={isCurrent ? "true" : undefined}
                className={cn(
                  "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-md border px-2 text-sm font-medium transition-colors sm:gap-2 sm:px-2.5",
                  "outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                  isCurrent
                    ? "border-foreground bg-accent text-accent-foreground"
                    : "border-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                <LanguageFlag code={code} />
                {/* Nombre accesible = texto visible (WCAG 2.5.3): en móvil "EN" + "English" en sr-only;
                    desde `sm`, el nombre completo visible. */}
                <span className="sm:hidden">{code.toUpperCase()}</span>
                <span className="sr-only sm:not-sr-only">{name}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
