import type { AppLanguage } from "@cartela/shared/languages";
import type { CSSProperties, ReactNode } from "react";

import { getMenuTexts } from "@/lib/public-menu/menu-i18n";

import { MadeWithCartela } from "./shared/made-with-cartela";

/**
 * Pantalla de estado de la carta pública fuera de una plantilla (diseño «Estados de la carta»,
 * nbyc7: ozeHl dirección que no existe, Lc0Uc carta no disponible; también el error de carga).
 * Tono tranquilo, sin culpa para el cliente del bar: icono en un círculo (o la marca del local),
 * título, texto y el pie «hecha con Cartela» al final.
 *
 * Idioma: `lang` (por defecto castellano) marca el contenedor y traduce el pie. Cuando no se sabe
 * el idioma del visitante ni el del negocio (404, error), castellano y una línea en inglés (`english`).
 * Sin Radix ni `components/ui` (la usa también `error.tsx`, que es de cliente).
 */
export function MenuStatusPage({
  title,
  description,
  english,
  icon,
  mark,
  lang = "es",
  style,
  children,
}: {
  title: string;
  description: string;
  /** Resumen en inglés (`lang="en"`), para quien no lee castellano. */
  english?: string;
  /** Icono de lucide (decorativo), dentro del círculo gris de 72 px. */
  icon?: ReactNode;
  /** En lugar del icono: la marca del local (logo o monograma), tal cual. */
  mark?: ReactNode;
  lang?: AppLanguage;
  /** Variables CSS (p. ej. el color del negocio para el monograma). */
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div lang={lang} style={style} className="flex min-h-dvh flex-1 flex-col bg-card text-card-foreground">
      <main className="flex flex-1 flex-col items-center justify-center px-8 py-16 text-center">
        {mark ?? (
          <span
            aria-hidden="true"
            className="flex size-[72px] items-center justify-center rounded-full bg-muted text-muted-foreground [&>svg]:size-8"
          >
            {icon}
          </span>
        )}
        <h1 className="mt-5 max-w-sm font-display text-2xl leading-tight font-bold tracking-tight text-balance">{title}</h1>
        <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-muted-foreground">{description}</p>
        {english ? (
          <p lang="en" className="mt-2 max-w-sm text-sm text-muted-foreground">
            {english}
          </p>
        ) : null}
        {children ? <div className="mt-6">{children}</div> : null}
      </main>
      <MadeWithCartela texts={getMenuTexts(lang)} className="border-t" />
    </div>
  );
}
