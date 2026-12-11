import type { ReactNode } from "react";

import { StatusAlert } from "@/components/common/status-alert";

import { LEGAL_HOLDER, LEGAL_LAST_UPDATED, LEGAL_LAST_UPDATED_ISO } from "./legal";

/** Marcador visible de dato pendiente: "[PENDIENTE: ...]". */
export function Pending({ children }: { children: string }) {
  return (
    <mark className="rounded-sm bg-warning/15 px-1 font-medium text-foreground ring-1 ring-warning/40">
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

/**
 * Estructura común de las páginas legales: layout de lectura como las páginas de docs de shadcn.
 * Los estilos de h2, h3, p, ul, enlaces y código se aplican desde aquí para no repetir clases.
 */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 md:px-6 md:py-20">
      <header className="space-y-3">
        <h1 className="scroll-m-20 text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
        <p className="text-sm text-muted-foreground">
          Última actualización: <time dateTime={LEGAL_LAST_UPDATED_ISO}>{LEGAL_LAST_UPDATED}</time>
        </p>
        <StatusAlert tone="warning" title="Borrador pendiente de revisión legal" className="mt-8">
          Este texto es provisional y debe revisarlo un asesor legal antes de publicar el servicio.
          Los datos marcados como «[PENDIENTE]» aún no se han completado.
        </StatusAlert>
      </header>
      <div
        className={[
          "mt-10 text-base leading-7 text-muted-foreground",
          "[&_h2]:mt-12 [&_h2]:scroll-m-20 [&_h2]:border-b [&_h2]:pb-2 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h2:first-child]:mt-0",
          "[&_h3]:mt-8 [&_h3]:scroll-m-20 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:text-foreground",
          "[&_p]:leading-7 [&_p:not(:first-child)]:mt-6 [&_h2+p]:mt-4 [&_h3+p]:mt-3",
          "[&_ul]:my-6 [&_ul]:ml-6 [&_ul]:list-disc [&_li]:mt-2",
          "[&_strong]:font-semibold [&_strong]:text-foreground",
          "[&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4",
          "[&_code]:rounded [&_code]:bg-muted [&_code]:px-[0.3rem] [&_code]:py-[0.2rem] [&_code]:font-mono [&_code]:text-sm [&_code]:text-foreground",
        ].join(" ")}
      >
        {children}
      </div>
    </article>
  );
}
