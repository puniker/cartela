import type { ReactNode } from "react";

import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/**
 * Pantalla neutra (sin plantilla del negocio) para 404 y errores de la carta pública.
 * Bilingüe castellano/inglés: no sabemos el idioma del visitante ni el del negocio.
 */
export function MenuStatusPage({
  title,
  titleEn,
  icon,
  children,
}: {
  title: string;
  titleEn: string;
  /** Icono de lucide (decorativo). */
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main className="flex flex-1 items-center justify-center bg-background px-4 py-16">
      <Empty className="max-w-md">
        <EmptyHeader>
          {icon ? (
            <EmptyMedia variant="icon" aria-hidden="true">
              {icon}
            </EmptyMedia>
          ) : null}
          <EmptyTitle>
            <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
          </EmptyTitle>
          <EmptyDescription>
            <p lang="en" className="text-base">
              {titleEn}
            </p>
          </EmptyDescription>
        </EmptyHeader>
        {children ? <EmptyContent>{children}</EmptyContent> : null}
      </Empty>
    </main>
  );
}
