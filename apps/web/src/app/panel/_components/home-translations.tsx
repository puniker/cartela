import type { AppLanguage } from "@cartela/shared/languages";
import { ArrowRightIcon, LanguagesIcon } from "lucide-react";
import Link from "next/link";

import { LanguageCode, ProgressBar } from "@/components/menu-editor/translation-progress";
import { Button } from "@/components/ui/button";
import { getLanguageInfo } from "@/lib/i18n/languages";
import { MENU_LANGUAGES_PATH } from "@/lib/menu-editor/routes";
import {
  languageProgress,
  pendingLabel,
  pendingTranslationCount,
  progressPercent,
  targetLanguages,
} from "@/lib/menu-editor/progress";
import type { EditorDish } from "@/lib/menu-editor/types";
import { cn } from "@/lib/utils";

function translationsSummary(dishes: EditorDish[], languages: AppLanguage[]): string {
  const pending = pendingTranslationCount(dishes, languages);
  if (targetLanguages(languages).length === 0) return "Solo en castellano";
  if (dishes.length === 0) return "Aún no hay platos";
  return pending === 0 ? "Todo traducido" : `${pending} pendientes`;
}

/**
 * Móvil (diseño CsGdd): tarjeta-enlace compacta «Traducciones · N pendientes», junto a la de
 * Visitas en una rejilla de dos (o a todo el ancho si no hay tarjeta de Visitas).
 */
export function HomeTranslationsTile({
  dishes,
  languages,
  className,
}: {
  dishes: EditorDish[];
  languages: AppLanguage[];
  className?: string;
}) {
  return (
    <Link
      href={MENU_LANGUAGES_PATH}
      className={cn("flex min-h-11 min-w-0 flex-col items-start gap-2.5 rounded-[16px] border bg-card p-4", className)}
    >
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
        <LanguagesIcon className="size-5" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[15px] font-bold">Traducciones</span>
        <span className="text-[13px] text-muted-foreground">{translationsSummary(dishes, languages)}</span>
      </span>
    </Link>
  );
}

/**
 * «Traducciones pendientes» de Inicio (tablet y escritorio): una fila por idioma activo (sin el
 * castellano) con su barra y «Completo» / «Faltan 6»; «Revisar» lleva a Carta · Idiomas. En
 * móvil se usa `HomeTranslationsTile`.
 */
export function HomeTranslations({ dishes, languages }: { dishes: EditorDish[]; languages: AppLanguage[] }) {
  const targets = targetLanguages(languages);

  return (
    <section aria-labelledby="inicio-traducciones" className="flex flex-col gap-3.5 rounded-lg border bg-card p-6 max-md:hidden">
      <div className="flex items-center justify-between gap-3">
        <h2 id="inicio-traducciones" className="font-display text-[22px] leading-tight font-bold">
          Traducciones pendientes
        </h2>
        <Button asChild variant="ghost" className="-mr-3">
          <Link href={MENU_LANGUAGES_PATH}>
            <ArrowRightIcon aria-hidden="true" />
            Revisar<span className="sr-only"> los idiomas de la carta</span>
          </Link>
        </Button>
      </div>
      {targets.length === 0 ? (
        <p className="text-[15px] text-muted-foreground">
          Tu carta solo está en castellano. Activa más idiomas en Carta · Idiomas para que tus clientes la lean en el suyo.
        </p>
      ) : dishes.length === 0 ? (
        <p className="text-[15px] text-muted-foreground">Cuando añadas platos, aquí verás lo que falta por traducir.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {targets.map((lang) => {
            const progress = languageProgress(dishes, lang);
            const missing = progress.pending.length;
            return (
              <li key={lang} className="flex items-center gap-3.5">
                <LanguageCode lang={lang} className="bg-muted text-foreground" />
                <span lang={lang} className="w-24 shrink-0 truncate text-[15px] font-semibold lg:w-28">
                  {getLanguageInfo(lang).nativeName}
                </span>
                <ProgressBar percent={progressPercent(progress)} className="min-w-12 flex-1" />
                <span
                  className={cn(
                    "w-20 shrink-0 text-sm font-bold",
                    missing === 0 ? "text-success" : "text-warning-foreground",
                  )}
                >
                  {pendingLabel(missing)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
