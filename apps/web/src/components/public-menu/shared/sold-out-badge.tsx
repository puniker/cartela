import { CircleSlashIcon } from "lucide-react";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import { cn } from "@/lib/utils";

/**
 * Etiqueta «Agotado» de un plato: texto de la página sobre su color invertido (`bg-foreground`
 * `text-background`, ≥ 7:1 en claro y en oscuro). La forma (radio, posición) la pone la plantilla.
 */
export function SoldOutBadge({ texts, className }: { texts: Pick<MenuTexts, "soldOut">; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 w-fit shrink-0 items-center gap-[5px] rounded-md bg-foreground px-2 text-[12.5px] leading-none font-bold text-background",
        className,
      )}
    >
      <CircleSlashIcon aria-hidden="true" className="size-[13px]" />
      {texts.soldOut}
    </span>
  );
}
