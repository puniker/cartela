"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { CircleAlertIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getLanguageInfo } from "@/lib/i18n/languages";
import { cn } from "@/lib/utils";

/** Estado de cada pestaña: completa, incompleta (aviso) o con error (bloquea guardar). */
export type LanguageTabStatus = "complete" | "incomplete" | "error";

const STATUS_TEXT: Record<LanguageTabStatus, string> = {
  complete: "traducción completa",
  incomplete: "falta traducción",
  error: "hay que corregirlo",
};

/**
 * Indicador de estado (decorativo: el estado se anuncia con texto `sr-only`). Error e incompleto
 * se distinguen por la forma, no solo por el color: icono de alerta para el error y punto para
 * lo incompleto.
 */
function StatusDot({ status }: { status: LanguageTabStatus }) {
  if (status === "complete") return null;
  if (status === "error") return <CircleAlertIcon aria-hidden="true" className="size-3.5 shrink-0 text-destructive" />;
  return <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-warning" />;
}

/**
 * Pestañas de idioma sobre las Tabs de shadcn (§7.7). Solo se muestran los idiomas que recibe
 * (los activos del negocio). Fila con scroll horizontal en móvil, punto de aviso en las
 * traducciones incompletas y resumen "Traducido a X de N idiomas" + "Ver qué falta".
 * Teclado (Radix): flechas, Inicio y Fin.
 */
export function LanguageTabs({
  idBase,
  languages,
  active,
  onChange,
  statuses,
  children,
}: {
  idBase: string;
  languages: readonly AppLanguage[];
  active: AppLanguage;
  onChange: (lang: AppLanguage) => void;
  statuses: Record<AppLanguage, LanguageTabStatus>;
  /** Contenido de cada pestaña. */
  children: (lang: AppLanguage) => ReactNode;
}) {
  const [showMissing, setShowMissing] = useState(false);
  const triggers = useRef(new Map<AppLanguage, HTMLButtonElement>());
  const complete = languages.filter((l) => statuses[l] === "complete").length;
  const missing = languages.filter((l) => statuses[l] !== "complete");

  function focusTab(lang: AppLanguage) {
    onChange(lang);
    // La pestaña ya existe: se enfoca tras el cambio de estado.
    requestAnimationFrame(() => triggers.current.get(lang)?.focus());
  }

  return (
    <Tabs value={active} onValueChange={(value) => onChange(value as AppLanguage)} className="gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <p>
          Traducido a {complete} de {languages.length} {languages.length === 1 ? "idioma" : "idiomas"}
        </p>
        {missing.length > 0 ? (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-11 px-1 md:h-8"
            aria-expanded={showMissing}
            aria-controls={`${idBase}-faltan`}
            onClick={() => setShowMissing((v) => !v)}
          >
            {showMissing ? "Ocultar lo que falta" : "Ver qué falta"}
          </Button>
        ) : null}
      </div>
      {showMissing && missing.length > 0 ? (
        <ul id={`${idBase}-faltan`} aria-label="Idiomas sin traducir" className="flex flex-wrap gap-2">
          {missing.map((lang) => (
            <li key={lang}>
              <Button type="button" variant="outline" size="sm" onClick={() => focusTab(lang)}>
                <StatusDot status={statuses[lang]} />
                {getLanguageInfo(lang).spanishName}
                <span className="sr-only">: {STATUS_TEXT[statuses[lang]]}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      <TabsList
        aria-label="Idioma del texto"
        className={cn(
          "w-full justify-start overflow-x-auto overflow-y-hidden group-data-[orientation=horizontal]/tabs:h-auto",
          "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          // Desvanecido final: pista de que hay más pestañas si la fila no cabe (pr-6 deja libre la zona desvanecida).
          "pr-6 [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]",
        )}
      >
        {languages.map((lang) => (
          <TabsTrigger
            key={lang}
            value={lang}
            ref={(el) => {
              if (el) triggers.current.set(lang, el);
              else triggers.current.delete(lang);
            }}
            className="h-11 min-w-11 flex-none px-3 md:h-8"
          >
            {getLanguageInfo(lang).spanishName}
            <StatusDot status={statuses[lang]} />
            {statuses[lang] !== "complete" ? <span className="sr-only">: {STATUS_TEXT[statuses[lang]]}</span> : null}
          </TabsTrigger>
        ))}
      </TabsList>

      {languages.map((lang) => (
        <TabsContent key={lang} value={lang} className="flex flex-col gap-5">
          {lang === active ? children(lang) : null}
        </TabsContent>
      ))}
    </Tabs>
  );
}
