import type { AppLanguage } from "@cartela/shared/languages";
import { CheckIcon, ChevronDownIcon, GlobeIcon, XIcon } from "lucide-react";

import { getMenuLanguageName, type MenuTexts } from "@/lib/public-menu/menu-i18n";
import { menuPath } from "@/lib/public-menu/routing";
import { cn } from "@/lib/utils";

import { MENU_ROOT_ID } from "./menu-root";
import { fillText } from "./text-helpers";

/** `id` de la hoja de idiomas (hash `#idiomas`). */
export const LANGUAGE_SHEET_ID = "idiomas";

/**
 * Selector de idioma de la cabecera («Selector idioma carta» de SpnUX): píldora de 44 px con el
 * globo, el código y la flecha, que abre la hoja de idiomas. Es un enlace a `#idiomas`: sin JS
 * también la abre (`:target`). Con un solo idioma activo no se pinta.
 * `tone`: `page` sobre la página; `photo` sobre una foto con degradado (texto blanco fijo).
 */
export function LanguagePill({
  current,
  languages,
  texts,
  tone = "page",
  className,
}: {
  current: AppLanguage;
  languages: readonly AppLanguage[];
  texts: Pick<MenuTexts, "languageSheetTitle">;
  tone?: "page" | "photo";
  className?: string;
}) {
  if (languages.length < 2) return null;
  return (
    <a
      href={`#${LANGUAGE_SHEET_ID}`}
      aria-haspopup="dialog"
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border pr-3 pl-2.5 text-[15px] font-bold outline-none focus-visible:ring-[3px]",
        tone === "page"
          ? "border-foreground/25 bg-card text-foreground hover:bg-muted focus-visible:ring-ring"
          : "border-white/40 bg-black/35 text-white hover:bg-black/50 focus-visible:ring-white",
        className,
      )}
    >
      <GlobeIcon aria-hidden="true" className="size-[18px]" />
      {/* Nombre accesible «Idioma de la carta: EN (English)»: contiene el código visible (WCAG 2.5.3). */}
      <span className="sr-only">{texts.languageSheetTitle}: </span>
      <span>{current.toUpperCase()}</span>
      <span className="sr-only"> ({getMenuLanguageName(current)})</span>
      <ChevronDownIcon aria-hidden="true" className="size-4" />
    </a>
  );
}

/**
 * Hoja inferior «Idioma de la carta» (diseño gl1GR): un enlace por idioma activo (`/c/<slug>/<lang>`,
 * con `data-menu-lang` para la cookie y la vista previa), el actual marcado con el color del
 * negocio y la nota de que los alérgenos tienen traducción oficial. Es una vista `sheet`
 * (shared/menu-views.ts): se abre encima de la vista en la que se pulsa la píldora.
 */
export function LanguageSheet({
  slug,
  businessName,
  current,
  languages,
  texts,
}: {
  slug: string;
  businessName: string;
  current: AppLanguage;
  languages: readonly AppLanguage[];
  texts: Pick<MenuTexts, "languageSheetTitle" | "languageSheetNote" | "close">;
}) {
  if (languages.length < 2) return null;
  const titleId = `${LANGUAGE_SHEET_ID}-titulo`;
  return (
    <div
      id={LANGUAGE_SHEET_ID}
      data-pm-view="sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="pm-view fixed inset-0 z-[60] flex-col justify-end"
    >
      {/* Velo: cierra al pulsar fuera (sin JS, vuelve a la cabecera). Fuera del orden de tabulación. */}
      <a
        href={`#${MENU_ROOT_ID}`}
        data-pm-close=""
        tabIndex={-1}
        aria-hidden="true"
        className="pm-sheet-backdrop absolute inset-0 bg-black/60"
      />
      <div className="pm-sheet-panel relative mx-auto flex max-h-[85dvh] w-full max-w-lg flex-col gap-1.5 overflow-y-auto overscroll-contain rounded-t-3xl bg-card px-5 pt-2.5 pb-[calc(1.75rem+env(safe-area-inset-bottom))] text-card-foreground">
        <div aria-hidden="true" className="mx-auto mb-2 h-[5px] w-10 shrink-0 rounded-full bg-foreground/20" />
        <div className="flex items-center justify-between gap-3 pb-1.5">
          <h2 id={titleId} className="font-(family-name:--pm-font-heading) text-2xl font-semibold tracking-tight">
            {texts.languageSheetTitle}
          </h2>
          <a
            href={`#${MENU_ROOT_ID}`}
            data-pm-close=""
            aria-label={texts.close}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] outline-none hover:bg-foreground/10 focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <XIcon aria-hidden="true" className="size-5" />
          </a>
        </div>
        <ul className="flex flex-col gap-1.5">
          {languages.map((code) => {
            const isCurrent = code === current;
            return (
              <li key={code}>
                <a
                  href={menuPath(slug, code)}
                  hrefLang={code}
                  lang={code}
                  data-menu-lang={code}
                  aria-current={isCurrent ? "true" : undefined}
                  className={cn(
                    "flex h-14 items-center gap-3.5 rounded-[14px] border-[1.5px] px-3.5 text-[17px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
                    isCurrent
                      ? "border-(--pm-primary-text) bg-(--pm-primary)/[0.07] font-bold"
                      : "border-transparent font-medium hover:bg-muted",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-9 shrink-0 items-center justify-center rounded-md text-[13px] font-extrabold",
                      isCurrent ? "bg-(--pm-primary) text-(--pm-on-primary)" : "bg-foreground/[0.06]",
                    )}
                  >
                    {code.toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">{getMenuLanguageName(code)}</span>
                  {isCurrent ? <CheckIcon aria-hidden="true" className="size-5 shrink-0 text-(--pm-primary-text)" /> : null}
                </a>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[13px] leading-[19px] text-muted-foreground">
          {fillText(texts.languageSheetNote, { name: businessName })}
        </p>
      </div>
    </div>
  );
}
