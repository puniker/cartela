import { InfoIcon } from "lucide-react";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import { cn } from "@/lib/utils";

/**
 * Aviso fijo de alergias («Aviso alergias» del diseño xmNco: tarjeta con borde, icono de
 * información y texto de 14 px). Obligatorio en algún punto de la carta: pie o portada.
 */
export function AllergyNotice({
  texts,
  className,
  iconClassName,
}: {
  texts: Pick<MenuTexts, "allergyNotice">;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-3 rounded-xl border bg-card p-3.5 text-start text-sm leading-5 text-card-foreground",
        className,
      )}
    >
      <InfoIcon aria-hidden="true" className={cn("size-5 shrink-0 text-(--pm-primary-text)", iconClassName)} />
      <span>{texts.allergyNotice}</span>
    </p>
  );
}
