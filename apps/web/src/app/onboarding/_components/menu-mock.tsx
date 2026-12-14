import { BatteryFullIcon, GlobeIcon, LoaderCircleIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { LogoSymbol } from "@/components/brand/logo";
import { PRODUCT_NAME } from "@/components/marketing/brand";
import { DEFAULT_PRIMARY, deriveMenuColors, menuColorAttributes, menuColorStyle } from "@/lib/menu-colors";
import { DEFAULT_MENU_TEMPLATE, defaultMenuFont, getMenuTemplateGround } from "@/lib/public-menu/template";
import { cn } from "@/lib/utils";

import "@/components/public-menu/menu-colors.css";

/*
 * Maqueta de la carta en un móvil para el onboarding (escritorio) y la pantalla «Listo», en el
 * estilo de la plantilla por defecto (Mantel): su paleta, su letra de títulos y platos
 * «fantasma». No es la carta real ni pinta la plantilla: solo enseña lo que escribe el usuario
 * (nombre, logo y ubicación). Es una imagen (`role="img"`): su texto no se lee por separado.
 *
 * Colores y letra salen del sistema de la carta (sin hex propios): `deriveMenuColors` con la
 * paleta base de la plantilla por defecto y el color por defecto, y `menu-colors.css` pasa esas
 * variables a los tokens (`bg-background`, `text-foreground`, `bg-muted`...) dentro de la pantalla.
 */
const MOCK_COLORS = deriveMenuColors(DEFAULT_PRIMARY, { ground: getMenuTemplateGround(DEFAULT_MENU_TEMPLATE) });
const MOCK_STYLE = menuColorStyle(MOCK_COLORS) as CSSProperties;
const MOCK_FONT = defaultMenuFont(DEFAULT_MENU_TEMPLATE);

export type MenuMockLogo =
  | { kind: "image"; src: string }
  | { kind: "initials"; initials: string; color: string; textColor: "white" | "ink" }
  | { kind: "uploading" }
  | { kind: "empty" };

const GHOST_DISHES = [150, 120, 170] as const;

export function MenuMock({
  name,
  location,
  logo,
  className,
}: {
  name: string;
  location: string;
  logo: MenuMockLogo;
  className?: string;
}) {
  const title = name.trim();
  const place = location.trim();
  return (
    <div
      role="img"
      aria-label={`Vista previa de la carta${title ? ` de ${title}` : ""}`}
      className={cn("h-[600px] w-[330px] shrink-0 rounded-[46px] bg-foreground p-2 shadow-dialog", className)}
    >
      <div
        {...menuColorAttributes(MOCK_COLORS)}
        data-menu-font={MOCK_FONT}
        style={MOCK_STYLE}
        className="flex h-full flex-col gap-3.5 overflow-hidden rounded-[38px] bg-background px-5 pt-[18px] text-foreground"
      >
        <div className="flex items-center justify-between text-[13px] font-bold">
          13:42
          <BatteryFullIcon aria-hidden="true" className="size-4" />
        </div>
        <div className="flex items-start justify-between pt-2">
          <MockLogo logo={logo} />
          <span className="flex items-center gap-1 rounded-full border border-border px-2.5 py-1.5 text-xs font-bold">
            <GlobeIcon aria-hidden="true" className="size-3.5" />
            ES
          </span>
        </div>
        <p
          className={cn(
            "line-clamp-2 font-(family-name:--pm-font-heading) text-[30px] leading-[33px] font-semibold break-words",
            !title && "text-muted-foreground",
          )}
        >
          {title || "Nombre de tu local"}
        </p>
        <p className="line-clamp-2 text-[13px] text-muted-foreground">
          {place || "Aquí irá la dirección"}
        </p>
        <div className="flex gap-3 border-b border-border pt-1.5 pb-3.5">
          {[64, 52, 70].map((w) => (
            <Bar key={w} width={w} className="h-2.5 rounded-[5px] bg-border" />
          ))}
        </div>
        {GHOST_DISHES.map((w) => (
          <div key={w} className="flex items-center gap-3">
            <div className="flex flex-1 flex-col gap-2">
              <Bar width={w} className="h-3 rounded-[6px] bg-border" />
              <span className="h-2 w-full rounded-sm bg-muted" />
              <Bar width={110} className="h-2 rounded-sm bg-muted" />
            </div>
            <span className="size-16 shrink-0 rounded-[12px] bg-muted" />
          </div>
        ))}
        <p className="text-center text-xs text-muted-foreground">Aquí aparecerán tus platos</p>
        <div className="mt-auto flex items-center justify-center gap-2 border-t border-border py-[18px] text-[13px] text-muted-foreground">
          <LogoSymbol size={16} className="grayscale" />
          <span>
            Carta digital hecha con{" "}
            <span className="border-b border-current font-bold text-foreground">{PRODUCT_NAME}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

function Bar({ width, className }: { width: number; className: string }) {
  return <span className={cn("block max-w-full", className)} style={{ width }} />;
}

function MockLogo({ logo }: { logo: MenuMockLogo }) {
  const box = "flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-[11px]";
  switch (logo.kind) {
    case "image":
      // eslint-disable-next-line @next/next/no-img-element -- blob: local o fichero público de la API
      return <img src={logo.src} alt="" className={cn(box, "bg-white object-contain")} />;
    case "uploading":
      return (
        <span className={cn(box, "bg-primary-soft")}>
          <LoaderCircleIcon aria-hidden="true" className="size-6 animate-spin text-primary" />
        </span>
      );
    case "initials":
      return (
        <span
          className={cn(box, "font-display text-[22px] font-bold", logo.textColor === "white" ? "text-white" : "text-foreground")}
          style={{ backgroundColor: logo.color }}
        >
          {logo.initials}
        </span>
      );
    default:
      return <span className={cn(box, "bg-border font-display text-[22px] font-bold text-white")}>?</span>;
  }
}

/** Píldora «● Vista previa en vivo». */
export function LivePreviewBadge({ children = "Vista previa en vivo" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-[13px] font-bold text-foreground">
      <span aria-hidden="true" className="size-2 rounded-full bg-success" />
      {children}
    </span>
  );
}
