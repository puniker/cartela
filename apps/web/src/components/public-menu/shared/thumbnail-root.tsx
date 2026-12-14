import type { MenuFont } from "@cartela/shared/business";
import type { CSSProperties, ReactNode } from "react";

import { menuColorAttributes, menuColorStyle, type MenuColors } from "@/lib/menu-colors";
import { cn } from "@/lib/utils";

import "../menu-colors.css";

/**
 * Raíz de una miniatura del selector de plantillas: los mismos colores, tono y tipografía que
 * `MenuRoot`, sin CSS del body ni islas. Decorativa (`aria-hidden`): la tarjeta del selector
 * da el nombre accesible. Rellena el hueco de la tarjeta (`h-full`).
 */
export function MenuThumbnailRoot({
  template,
  colors,
  font,
  className,
  children,
}: {
  /** Id de la plantilla (`data-template`). */
  template: string;
  colors: MenuColors;
  font: MenuFont;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      aria-hidden="true"
      data-template={template}
      {...menuColorAttributes(colors)}
      data-menu-font={font}
      style={menuColorStyle(colors) as CSSProperties}
      className={cn("flex h-full flex-col overflow-hidden bg-background font-sans text-foreground", className)}
    >
      {children}
    </div>
  );
}
