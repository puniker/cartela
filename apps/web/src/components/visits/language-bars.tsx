import { ArrowRightIcon, LanguagesIcon, LightbulbIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MENU_LANGUAGES_PATH } from "@/lib/menu-editor/routes";
import type { LanguagesView } from "@/lib/visits/view-model";
import { cn } from "@/lib/utils";

/*
 * «Idioma del móvil de quien abre tu carta» (diseño GzYsO; móvil u5dFk): una barra por idioma
 * con visitas (anchura relativa al más usado) y su %, los idiomas de la app que el local no
 * tiene activos en `brand-accent` con «Sin traducir», «Otros» al final y el consejo del idioma no
 * activo más usado. Es una lista con texto: no necesita alternativa.
 *
 * El consejo invita a activar el idioma solo a quien puede hacerlo (`canEditLanguages`, permiso
 * `business:update`); al personal se le da como información, sin botón.
 */

export function LanguageBars({ view, canEditLanguages }: { view: LanguagesView; canEditLanguages: boolean }) {
  if (view.rows.length === 0) {
    return <p className="text-[15px] text-muted-foreground">Aún no sabemos en qué idioma tienen el móvil quienes la abren.</p>;
  }
  return (
    <>
      <ul className="flex flex-col gap-3 md:gap-2.5">
        {view.rows.map((row) => (
          <li key={row.key} className="flex min-h-7 items-center gap-2.5 md:gap-3">
            <span lang={row.lang} className="w-[86px] shrink-0 truncate text-sm font-semibold md:w-[110px] md:text-[15px]">
              {row.name}
            </span>
            <span aria-hidden="true" className="h-2 min-w-10 flex-1 overflow-hidden rounded-full bg-muted md:h-2.5 md:max-w-[300px]">
              <span
                className={cn(
                  "block h-full rounded-full",
                  row.key === "other" ? "bg-border-strong/60" : row.notActive ? "bg-brand-accent" : "bg-primary",
                )}
                style={{ width: `max(6px, ${row.bar}%)` }}
              />
            </span>
            <span className="w-10 shrink-0 text-right text-sm font-bold tabular-nums md:w-12 md:text-[15px]">{row.percentText}</span>
            {/* Escritorio: «Sin traducir» y los nombres de «Otros»; en móvil, el consejo lo explica. */}
            <span className="hidden min-w-0 flex-1 md:block md:max-w-[220px]">
              {row.notActive ? (
                <Badge variant="warning">
                  <LanguagesIcon aria-hidden="true" />
                  Sin traducir
                </Badge>
              ) : row.detail ? (
                <span className="block truncate text-[13px] text-muted-foreground" title={row.detail}>
                  {row.detail}
                </span>
              ) : null}
            </span>
            {row.notActive ? <span className="sr-only md:hidden">, sin traducir</span> : null}
          </li>
        ))}
      </ul>

      {view.tip ? (
        <div className="flex flex-col gap-2 rounded-md bg-warning-soft p-3.5 md:flex-row md:items-center md:gap-3 md:p-4">
          <LightbulbIcon aria-hidden="true" className="hidden size-5 shrink-0 text-warning-foreground md:block" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="text-sm leading-5 font-bold text-warning-foreground md:text-[15px]">
              <span className="md:hidden">{canEditLanguages ? view.tip.mobileText : view.tip.staffMobileText}</span>
              <span className="max-md:hidden">{view.tip.title}</span>
            </p>
            <p className="text-sm leading-5 max-md:hidden">{canEditLanguages ? view.tip.text : view.tip.staffText}</p>
          </div>
          {canEditLanguages ? (
            <>
              <Button asChild variant="secondary" className="shrink-0 bg-card max-md:hidden">
                <Link href={MENU_LANGUAGES_PATH}>
                  <ArrowRightIcon aria-hidden="true" />
                  Ver idiomas de la carta
                </Link>
              </Button>
              <Link
                href={MENU_LANGUAGES_PATH}
                className="flex min-h-11 items-center gap-1.5 self-start text-sm font-bold text-primary md:hidden"
              >
                Activar en Carta › Idiomas
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Link>
            </>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
