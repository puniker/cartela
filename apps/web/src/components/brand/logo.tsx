import { PRODUCT_NAME } from "@/components/marketing/brand";
import { cn } from "@/lib/utils";

/*
 * Marca Cartela v4 (design/rediseno/export/marca-svg): símbolo = anillo en C `primary` +
 * cuadrado `brand-accent` (viewBox 100); logotipo = símbolo + «cartela» en Bricolage Grotesque
 * 700 (`font-display`), color `foreground`. Colores por token: no hay hex sueltos.
 */

const RING_PATH =
  "M100 38v-8q0-5.967-2.284-11.481-2.283-5.513-6.503-9.732-4.219-4.22-9.733-6.503-5.513-2.284-11.48-2.284h-40q-5.967 0-11.481 2.284-5.513 2.283-9.732 6.503-4.22 4.219-6.503 9.732-2.284 5.514-2.284 11.481v40q0 5.967 2.284 11.48 2.283 5.514 6.503 9.733 4.219 4.22 9.732 6.503 5.514 2.284 11.481 2.284h40q5.967 0 11.48-2.284 5.514-2.283 9.733-6.503 4.22-4.219 6.503-9.733 2.284-5.513 2.284-11.48v-8h-22v6q0 1.989-.761 3.827-.761 1.838-2.168 3.244-1.406 1.407-3.244 2.168-1.838.761-3.827.761h-36q-1.989 0-3.827-.761-1.838-.761-3.244-2.168-1.407-1.406-2.168-3.244-.761-1.838-.761-3.827v-36q0-1.989.761-3.827.761-1.838 2.168-3.244 1.406-1.407 3.244-2.168 1.838-.761 3.827-.761h36q1.989 0 3.827.761 1.838.761 3.244 2.168 1.407 1.406 2.168 3.244.761 1.838.761 3.827v6z";

export type LogoSymbolProps = {
  /** Lado en px (por defecto 30, el del logotipo). */
  size?: number;
  /** Nombre accesible. Sin él, el símbolo es decorativo (`aria-hidden`). */
  title?: string;
  className?: string;
};

/** Símbolo de Cartela (anillo en C + cuadrado de acento), SVG inline. */
export function LogoSymbol({ size = 30, title, className }: LogoSymbolProps) {
  const a11y = title ? { role: "img", "aria-label": title } : { "aria-hidden": true as const };
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      focusable="false"
      className={cn("shrink-0", className)}
      {...a11y}
    >
      <path d={RING_PATH} className="fill-primary" />
      <rect x="38" y="38" width="24" height="24" rx="6" className="fill-brand-accent" />
    </svg>
  );
}

const SIZES = {
  /** Cabeceras compactas (acceso, onboarding en móvil). */
  sm: { symbol: 24, text: "text-[22px] tracking-[-0.8px]", gap: "gap-1.5" },
  /** Barra lateral del panel y cabeceras (símbolo 30, texto 28). */
  md: { symbol: 30, text: "text-[28px] tracking-[-1px]", gap: "gap-[9px]" },
  /** Logotipo de marca (símbolo 30, texto 36, como `pkivd.svg`). */
  lg: { symbol: 30, text: "text-[36px] tracking-[-1.4px]", gap: "gap-[9px]" },
} as const;

export type LogoHorizontalProps = {
  size?: keyof typeof SIZES;
  className?: string;
};

/**
 * Logotipo horizontal: símbolo + «cartela» como texto real (se lee «cartela»; envuélvelo en un
 * enlace con `aria-label` si lleva a algún sitio).
 */
export function LogoHorizontal({ size = "md", className }: LogoHorizontalProps) {
  const s = SIZES[size];
  return (
    <span className={cn("inline-flex items-center", s.gap, className)}>
      <LogoSymbol size={s.symbol} />
      <span className={cn("font-display leading-none font-bold text-foreground", s.text)}>
        {PRODUCT_NAME.toLowerCase()}
      </span>
    </span>
  );
}
