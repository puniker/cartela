import Link from "next/link";
import type { ReactNode } from "react";

import { StatusAlert } from "@/components/common/status-alert";
import { cn } from "@/lib/utils";

import { LEGAL_HOLDER, LEGAL_LAST_UPDATED, LEGAL_LAST_UPDATED_ISO } from "./legal";
import { LEGAL_LINKS, type LegalHref } from "./links";

/** Marcador visible de dato pendiente: "[PENDIENTE: ...]". */
export function Pending({ children }: { children: string }) {
  return (
    <mark className="rounded-xs bg-warning-soft px-1 font-medium text-warning-foreground ring-1 ring-warning/40">
      [PENDIENTE: {children}]
    </mark>
  );
}

/** Muestra el dato del titular o, si falta, su marcador pendiente. */
export function HolderField({ field }: { field: keyof typeof LEGAL_HOLDER }) {
  const labels: Record<keyof typeof LEGAL_HOLDER, string> = {
    razonSocial: "razón social",
    nif: "NIF",
    domicilio: "domicilio",
    email: "email de contacto",
  };
  const value = LEGAL_HOLDER[field];
  if (!value) return <Pending>{labels[field]}</Pending>;
  if (field === "email") return <a href={`mailto:${value}`}>{value}</a>;
  return <>{value}</>;
}

/** Índice lateral («Índice» del diseño): en escritorio, columna de 240 px; en móvil, fila. */
function LegalNav({ current }: { current: LegalHref }) {
  return (
    <nav
      aria-labelledby="legal-nav-title"
      className="flex flex-col gap-1 lg:sticky lg:top-8 lg:w-[240px] lg:shrink-0 lg:self-start"
    >
      <p id="legal-nav-title" className="mb-1 text-xs font-extrabold tracking-[1.2px] text-muted-foreground uppercase">
        Legal
      </p>
      <ul className="flex flex-wrap gap-1 lg:flex-col">
        {LEGAL_LINKS.map((link) => {
          const active = link.href === current;
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center rounded-[10px] px-3.5 text-[15px] transition-colors",
                  active
                    ? "bg-primary-soft font-bold text-on-primary-soft"
                    : "font-medium text-foreground hover:bg-muted",
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export type LegalPageProps = {
  title: string;
  /** Página actual (se marca en el índice con `aria-current`). */
  current: LegalHref;
  /** «En pocas palabras»: resumen llano del texto, en la caja amarilla del diseño. */
  summary: ReactNode;
  children: ReactNode;
};

/**
 * Plantilla de las páginas legales («Legal · Plantilla», diseño 03): índice a la izquierda y
 * artículo de 720 px con título en Bricolage 44, fecha, resumen y apartados (h2 Bricolage 24,
 * párrafos 17/28). Los estilos de h2, h3, p, ul, enlaces y código se aplican desde aquí.
 */
export function LegalPage({ title, current, summary, children }: LegalPageProps) {
  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-5 py-8 md:px-8 md:py-14 lg:flex-row lg:justify-center lg:gap-16 xl:px-16">
      <LegalNav current={current} />
      <article className="flex min-w-0 flex-col gap-5 lg:w-[720px] lg:max-w-[720px] lg:flex-initial">
        <header className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <h1 className="font-display text-[34px] leading-tight font-bold tracking-[-1px] text-balance md:text-[44px] md:tracking-[-1.2px]">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground">
              Última actualización: <time dateTime={LEGAL_LAST_UPDATED_ISO}>{LEGAL_LAST_UPDATED}</time>
            </p>
          </div>
          <section aria-labelledby="legal-resumen" className="flex flex-col gap-2 rounded-[16px] bg-warning-soft p-5">
            <h2 id="legal-resumen" className="text-[15px] font-extrabold text-warning-foreground">
              En pocas palabras
            </h2>
            <p className="text-base leading-[25px] text-foreground">{summary}</p>
          </section>
          <StatusAlert tone="info" title="Borrador pendiente de revisión legal">
            Este texto es provisional y debe revisarlo un asesor legal antes de publicar el servicio. Los datos
            marcados como «[PENDIENTE]» aún no se han completado.
          </StatusAlert>
        </header>
        <div
          className={cn(
            "text-[17px] leading-7 text-muted-foreground",
            "[&_h2]:mt-10 [&_h2]:scroll-m-20 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:leading-tight [&_h2]:font-bold [&_h2]:text-foreground [&_h2:first-child]:mt-0",
            "[&_h3]:mt-7 [&_h3]:scroll-m-20 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-foreground",
            "[&_p]:mt-5 [&_p:first-child]:mt-0 [&_h2+p]:mt-4 [&_h3+p]:mt-2",
            "[&_ul]:mt-5 [&_ul]:list-disc [&_ul]:pl-6 [&_h2+ul]:mt-4 [&_li]:mt-2 [&_li]:pl-1",
            "[&_strong]:font-semibold [&_strong]:text-foreground",
            "[&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-primary-hover",
            "[&_code]:rounded-xs [&_code]:bg-muted [&_code]:px-[0.3rem] [&_code]:py-[0.2rem] [&_code]:font-mono [&_code]:text-[15px] [&_code]:text-foreground",
          )}
        >
          {children}
        </div>
      </article>
    </div>
  );
}
