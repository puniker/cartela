import { getLogoUrl } from "@/lib/api/files";
import { normalizeHex, prefersWhiteText } from "@/lib/menu-colors";
import { cn } from "@/lib/utils";

export type PanelBusiness = {
  id: string;
  name: string;
  logoPath: string | null;
  primaryColor: string;
  isAdmin: boolean;
};

/** Iniciales del local: primera letra de las dos primeras palabras («Casa Arriaga» → «CA»). */
export function businessInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0]!.charAt(0) + words[1]!.charAt(0) : (words[0] ?? "").slice(0, 2);
  return letters.toUpperCase() || "?";
}

const SIZES = {
  sm: "size-8 rounded-sm text-sm",
  md: "size-10 rounded-[10px] text-lg",
} as const;

/**
 * Logo del local (o sus iniciales sobre su color principal) en la barra lateral, el raíl y los
 * menús. Decorativo: el nombre del local va siempre al lado en texto.
 */
export function BusinessAvatar({
  business,
  size = "md",
  className,
}: {
  business: Pick<PanelBusiness, "name" | "logoPath" | "primaryColor">;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const logoUrl = getLogoUrl(business.logoPath);
  const base = cn("flex shrink-0 items-center justify-center overflow-hidden", SIZES[size], className);
  if (logoUrl) {
    return (
      <span aria-hidden="true" className={cn(base, "border bg-white")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- logo del local servido por la API (otro origen, ya optimizado) */}
        <img src={logoUrl} alt="" className="size-full object-contain" />
      </span>
    );
  }
  // Color principal del negocio (dato validado `#RRGGBB`); el texto, blanco o tinta según contraste.
  const color = normalizeHex(business.primaryColor);
  return (
    <span
      aria-hidden="true"
      className={cn(base, "font-display font-bold", prefersWhiteText(color) ? "text-white" : "text-foreground")}
      style={{ backgroundColor: color }}
    >
      {businessInitials(business.name)}
    </span>
  );
}
