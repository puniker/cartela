import type { MenuFont } from "@cartela/shared/business";
import type { CSSProperties } from "react";

import { menuColorAttributes, menuColorStyle, type MenuColors, type MenuTemplateId } from "@/lib/menu-colors";
import { resolveMenuFont } from "@/lib/public-menu/template";
import { cn } from "@/lib/utils";

import "@/components/public-menu/menu-colors.css";

/**
 * Vista previa de la carta (cabecera, barra de categorías con un chip activo y un plato)
 * con la plantilla, los colores derivados (principal, acento y fondo) y la tipografía de los
 * títulos. Usa los tokens de shadcn y las variables de `menuColorStyle` (claro y oscuro,
 * elegidas por `menu-colors.css`), igual que la carta pública. Sin utilidades `dark:`: el tema
 * lo decide `.dark` en <html> o un `data-theme-scope` en un contenedor (vista previa de Diseño).
 *
 * Es decorativa (aria-hidden): el contenedor que la usa da la descripción accesible.
 * `compact` = miniatura del selector de plantillas.
 */
export function TemplatePreview({
  template,
  colors,
  font = null,
  name,
  location,
  logoUrl,
  compact = false,
  className,
}: {
  template: MenuTemplateId;
  colors: MenuColors;
  /** Tipografía de los títulos elegida; `null` = la de la plantilla. */
  font?: MenuFont | null;
  name: string;
  location?: string | null;
  logoUrl?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const style = menuColorStyle(colors) as CSSProperties;
  const t = compact
    ? { pad: "p-2", name: "text-[11px] leading-tight", small: "text-[9px] leading-tight", chip: "h-4 px-1.5 text-[9px]", logo: "size-5", gap: "gap-1.5" }
    : { pad: "p-4", name: "text-xl", small: "text-sm", chip: "h-8 px-3 text-sm", logo: "size-10", gap: "gap-3" };

  const logo = logoUrl ? (
    // Placa blanca solo con la página oscura (menu-colors.css), con padding y radio de miniatura.
    // eslint-disable-next-line @next/next/no-img-element -- miniatura decorativa del logo (fichero público de la API o blob:)
    <img
      src={logoUrl}
      alt=""
      className={cn(
        t.logo,
        "pm-logo-plate shrink-0 object-contain [--pm-logo-plate-pad:0.125rem] [--pm-logo-plate-radius:calc(var(--radius)_-_2px)]",
      )}
    />
  ) : null;

  const chips = (
    <div className={cn("flex overflow-hidden", compact ? "gap-1" : "gap-2")}>
      {["Raciones", "Bocadillos", "Bebidas"].map((label, i) => {
        const active = i === 0;
        if (template === "minimal") {
          return (
            <span
              key={label}
              className={cn(
                "flex items-center border-b-2 font-medium whitespace-nowrap",
                compact ? "h-4 px-1 text-[9px]" : "h-8 px-2 text-sm",
                active ? "border-(--pm-accent-text) text-foreground" : "border-transparent text-muted-foreground",
              )}
            >
              {label}
            </span>
          );
        }
        return (
          <span
            key={label}
            className={cn(
              "flex items-center rounded-full border font-medium whitespace-nowrap",
              t.chip,
              template === "moderna"
                ? active
                  ? "border-(--pm-primary-border) bg-(--pm-primary) text-(--pm-on-primary)"
                  : "border-transparent bg-muted text-foreground"
                : active
                  ? "border-(--pm-accent-text) text-foreground"
                  : "border-transparent text-muted-foreground",
            )}
          >
            {label}
          </span>
        );
      })}
    </div>
  );

  const price = (
    <span
      className={cn(
        "shrink-0 font-medium tabular-nums",
        t.small,
        (template === "moderna" || colors.hasCustomAccent) && "text-(--pm-accent-text)",
      )}
    >
      8,50 €
    </span>
  );

  const dish = (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span
          className={cn("font-(family-name:--pm-font-heading) font-semibold", compact ? "text-[10px]" : "text-base")}
        >
          Croquetas caseras
        </span>
        {template === "minimal" ? (
          <span className="mb-1 min-w-3 flex-1 self-end border-b border-dotted border-border" />
        ) : null}
        {price}
      </div>
      {!compact ? <p className="text-sm text-muted-foreground">De jamón ibérico, 6 unidades.</p> : null}
    </>
  );

  return (
    <div
      aria-hidden="true"
      data-template={template}
      {...menuColorAttributes(colors)}
      data-menu-font={resolveMenuFont(template, font)}
      style={style}
      className={cn(
        "flex h-full flex-col overflow-hidden bg-background font-sans text-foreground",
        template === "minimal" && "border-t-4 border-t-(--pm-primary)",
        className,
      )}
    >
      {/* Cabecera */}
      <div
        className={cn(
          "flex",
          t.pad,
          template === "clasica" ? cn("flex-col items-center text-center", compact ? "gap-1" : "gap-2") : cn("items-center", t.gap),
        )}
      >
        {logo}
        <div className="min-w-0">
          <p
            className={cn(
              "font-(family-name:--pm-font-heading) font-semibold tracking-tight [overflow-wrap:anywhere]",
              t.name,
            )}
          >
            {name}
          </p>
          {location && !compact ? <p className={cn("text-muted-foreground", t.small)}>{location}</p> : null}
        </div>
        {template === "clasica" ? (
          <span className={cn("block h-0.5 rounded-full bg-(--pm-accent-text)", compact ? "w-6" : "w-12")} />
        ) : null}
      </div>

      {/* Barra de categorías */}
      <div className={cn("border-b", compact ? "px-2 py-1" : "px-4 py-2", template === "minimal" && "pb-0")}>{chips}</div>

      {/* Categoría y plato */}
      <div className={cn("flex flex-col", compact ? "gap-1 p-2" : "gap-3 p-4")}>
        <p
          className={cn(
            "font-(family-name:--pm-font-heading) font-semibold tracking-tight",
            compact ? "text-[10px]" : "text-lg",
            template === "clasica" && "text-center",
          )}
        >
          Raciones
        </p>
        <div
          className={cn(
            "flex flex-col",
            compact ? "gap-0.5" : "gap-1",
            template === "minimal"
              ? cn("border-y", compact ? "py-1" : "py-3")
              : cn(
                  "border bg-card text-card-foreground",
                  compact ? "p-1.5" : "p-3",
                  template === "moderna" ? "rounded-xl shadow-sm" : "rounded-lg",
                ),
          )}
        >
          {dish}
        </div>
      </div>
    </div>
  );
}
