"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import type { ReactNode } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getLanguageInfo } from "@/lib/i18n/languages";
import type { TextTabStatus } from "@/lib/menu-editor/translations";
import { cn } from "@/lib/utils";

const STATUS_TEXT: Record<TextTabStatus, string> = {
  empty: "sin escribir",
  complete: "completo",
  incomplete: "falta traducir",
  error: "hay que corregirlo",
};

const DOT_CLASSES: Record<TextTabStatus, string> = {
  empty: "bg-border-strong",
  complete: "bg-success",
  incomplete: "bg-brand-accent",
  error: "bg-destructive",
};

/** Punto de estado (decorativo: el estado va en texto `sr-only`). */
export function StatusDot({ status, className }: { status: TextTabStatus; className?: string }) {
  return <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", DOT_CLASSES[status], className)} />;
}

/**
 * «Pestaña idioma» de «02 · Sistema»: control segmentado con el código del idioma, su nombre
 * (desde `md`, si `showNames`) y un punto de estado: verde completo, ámbar falta traducir, rojo
 * con error y gris sin escribir. Solo los idiomas activos del negocio. Teclado de Radix
 * (flechas, Inicio, Fin). Con un solo idioma no pinta pestañas.
 */
export function LanguageTabs({
  languages,
  active,
  onChange,
  statuses,
  showNames = false,
  label = "Idioma del texto",
  children,
}: {
  languages: readonly AppLanguage[];
  active: AppLanguage;
  onChange: (lang: AppLanguage) => void;
  statuses: Record<AppLanguage, TextTabStatus>;
  showNames?: boolean;
  label?: string;
  /** Contenido de la pestaña activa. */
  children: (lang: AppLanguage) => ReactNode;
}) {
  if (languages.length <= 1) return <>{children(active)}</>;

  return (
    <Tabs value={active} onValueChange={(value) => onChange(value as AppLanguage)} className="gap-4">
      <TabsList
        aria-label={label}
        className={cn(
          "flex w-full justify-start overflow-x-auto overflow-y-hidden",
          "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        )}
      >
        {languages.map((lang) => {
          const info = getLanguageInfo(lang);
          const status = statuses[lang];
          return (
            <TabsTrigger
              key={lang}
              value={lang}
              aria-label={`${info.spanishName}: ${STATUS_TEXT[status]}`}
              className={cn("min-w-14 flex-1 gap-1.5 px-2.5", showNames && "md:flex-none md:px-3")}
            >
              <span className={cn("text-[13px] font-extrabold uppercase", lang === active ? "text-primary" : "text-muted-foreground")}>
                {lang}
              </span>
              {showNames ? (
                <span lang={lang} className="max-md:hidden">
                  {lang === "es" ? info.spanishName : info.nativeName}
                </span>
              ) : null}
              <StatusDot status={status} />
            </TabsTrigger>
          );
        })}
      </TabsList>

      {languages.map((lang) => (
        <TabsContent key={lang} value={lang} className="flex flex-col gap-5">
          {lang === active ? children(lang) : null}
        </TabsContent>
      ))}
    </Tabs>
  );
}
