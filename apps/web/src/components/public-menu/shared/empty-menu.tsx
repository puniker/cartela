import { UtensilsIcon } from "lucide-react";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import { cn } from "@/lib/utils";

import { fillText } from "./text-helpers";

/**
 * Carta vacía (estado «Carta vacía» xL6eZ): «Casa Lucía aún está preparando su carta» y
 * «Vuelve a escanear el QR en unos minutos.». Tono tranquilo, sin culpa para el cliente. Va
 * dentro de la plantilla (con sus colores) y deja el pie al final de la página.
 */
export function EmptyMenu({
  businessName,
  texts,
  className,
}: {
  businessName: string;
  texts: Pick<MenuTexts, "emptyMenuTitle" | "emptyMenu">;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-1 flex-col items-center justify-center px-8 py-16 text-center", className)}>
      <span aria-hidden="true" className="flex size-[72px] items-center justify-center rounded-full bg-muted text-muted-foreground">
        <UtensilsIcon className="size-8" strokeWidth={1.75} />
      </span>
      <h2 className="mt-5 max-w-sm font-(family-name:--pm-font-heading) text-2xl leading-tight font-bold tracking-tight text-balance">
        {fillText(texts.emptyMenuTitle, { name: businessName })}
      </h2>
      <p className="mt-3 max-w-sm text-base text-muted-foreground">{texts.emptyMenu}</p>
    </div>
  );
}
