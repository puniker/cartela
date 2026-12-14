import { MapPinIcon } from "lucide-react";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import { cn } from "@/lib/utils";

import { AllergyNotice } from "./allergy-notice";
import { MadeWithCartela } from "./made-with-cartela";

/**
 * Pie de la carta («Pie carta» del diseño xmNco): franja `muted` con el aviso de alergias, la
 * dirección si la hay y, al final, el pie «hecha con Cartela» separado por una línea. Siempre es
 * lo último de la página. Nada de precios con IVA, pedidos ni pagos.
 */
export function MenuFooter({
  texts,
  location,
  className,
  innerClassName,
}: {
  texts: Pick<MenuTexts, "allergyNotice" | "madeWith">;
  location: string | null;
  className?: string;
  /** Ancho del contenido (el de la carta de cada plantilla). */
  innerClassName?: string;
}) {
  return (
    <footer className={cn("bg-muted", className)}>
      <div
        className={cn(
          "mx-auto flex w-full max-w-2xl flex-col gap-3.5 px-5 pt-6 pb-[env(safe-area-inset-bottom)]",
          innerClassName,
        )}
      >
        <AllergyNotice texts={texts} />
        {location ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
            <span>{location}</span>
          </p>
        ) : null}
        <MadeWithCartela texts={texts} className="border-t" />
      </div>
    </footer>
  );
}
