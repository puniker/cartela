import { DEFAULT_PRIMARY_COLOR } from "@cartela/shared/business";

import { businessInitials } from "@/app/panel/_components/business-avatar";
import { normalizeHex, prefersWhiteText } from "@/lib/menu-colors";
import { cn } from "@/lib/utils";

import type { MenuMockLogo } from "./menu-mock";

/**
 * Iniciales del local sobre su color principal, como en el avatar del panel. En el onboarding
 * el local aún no existe: se usa `DEFAULT_PRIMARY_COLOR`, el color con el que lo crea la API.
 */
export function initialsLogo(name: string, color: string = DEFAULT_PRIMARY_COLOR): MenuMockLogo {
  const hex = normalizeHex(color);
  return {
    kind: "initials",
    initials: businessInitials(name),
    color: hex,
    textColor: prefersWhiteText(hex) ? "white" : "ink",
  };
}

/** Cuadro grande de iniciales («Así se verá sin logo»). Decorativo. */
export function InitialsTile({ name, className }: { name: string; className?: string }) {
  const logo = initialsLogo(name);
  if (logo.kind !== "initials") return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-24 items-center justify-center rounded-[22px] font-display text-[40px] font-bold",
        logo.textColor === "white" ? "text-white" : "text-foreground",
        className,
      )}
      style={{ backgroundColor: logo.color }}
    >
      {logo.initials}
    </span>
  );
}
