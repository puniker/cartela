import { cn } from "@/lib/utils";

import { MenuLogo } from "./menu-logo";
import { monogram } from "./text-helpers";

const LOGO_SIZE = { 44: "h-11 max-w-40", 48: "h-12 max-w-40", 72: "h-[72px] max-w-52" } as const;
const MONOGRAM_SIZE = { 44: "size-11 text-base", 48: "size-12 text-lg", 72: "size-[72px] text-2xl" } as const;

/**
 * Marca del local en la cabecera: su logo o, si no tiene, un monograma con sus iniciales en un
 * círculo (el diseño no inventa un logo: «CL» de Casa Lucía). Variantes:
 * - `outline`: aro del color del negocio y letras en `--pm-primary-text` (Mantel);
 * - `filled`: círculo del color del negocio y letras en `--pm-on-primary` (Mañana).
 * El monograma es decorativo: el nombre del local va siempre al lado, en el `<h1>`.
 */
export function BusinessMark({
  name,
  logoUrl,
  variant,
  size = 48,
  className,
}: {
  name: string;
  logoUrl: string | null;
  variant: "outline" | "filled";
  /** Lado del círculo en px (alto máximo del logo). 72: pantalla «Carta no disponible». */
  size?: 44 | 48 | 72;
  className?: string;
}) {
  if (logoUrl) {
    return (
      <MenuLogo
        src={logoUrl}
        alt={name}
        height={size}
        width={size * 3}
        preload
        className={cn(LOGO_SIZE[size], "w-auto", className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-(family-name:--pm-font-heading) leading-none font-semibold",
        MONOGRAM_SIZE[size],
        variant === "outline"
          ? "border-[1.5px] border-(--pm-primary-text) text-(--pm-primary-text)"
          : "border border-(--pm-primary-border) bg-(--pm-primary) text-(--pm-on-primary)",
        className,
      )}
    >
      {monogram(name)}
    </span>
  );
}
