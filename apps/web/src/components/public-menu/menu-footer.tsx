import Link from "next/link";
import { InfoIcon } from "lucide-react";

import type { MenuTemplateId } from "@/lib/menu-colors";
import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import { cn } from "@/lib/utils";

/** Pie: aviso de alergias, ubicación y atribución. Nada de precios con IVA, pedidos ni pagos. */
export function MenuFooter({
  texts,
  location,
  template,
}: {
  texts: MenuTexts;
  location: string | null;
  template: MenuTemplateId;
}) {
  return (
    <footer className="mx-auto max-w-2xl px-4 pt-10 pb-[calc(2rem+env(safe-area-inset-bottom))] text-center sm:px-6">
      <p
        className={cn(
          "mb-6 flex items-start gap-3 rounded-lg border p-4 text-start text-sm",
          // Clásica: el acento cálido mínimo de la plantilla.
          template === "clasica" ? "border-warning/40 bg-warning/10" : "bg-muted/50",
        )}
      >
        <InfoIcon aria-hidden="true" className={cn("mt-0.5 size-4 shrink-0", template === "clasica" && "text-warning")} />
        <span>{texts.allergyNotice}</span>
      </p>
      {location ? <p className="mb-2 text-sm text-muted-foreground">{location}</p> : null}
      <p className="text-sm text-muted-foreground">
        <Link
          href="/"
          prefetch={false}
          className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground"
        >
          {texts.poweredBy}
        </Link>
      </p>
    </footer>
  );
}
