import Link from "next/link";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";

/** Marca en el texto del pie (no se traduce). */
const BRAND = "Cartela";

/**
 * Símbolo de Cartela monocromo (`public/brand/cartela-symbol-mono.svg`) en línea, con
 * `currentColor`: toma el gris del pie sobre fondo claro u oscuro. Decorativo.
 */
function CartelaSymbol() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" className="size-4 shrink-0">
      <path
        fill="currentColor"
        d="M100 38v-8A30 30 0 0 0 70 0H30A30 30 0 0 0 0 30v40a30 30 0 0 0 30 30h40a30 30 0 0 0 30-30v-8H78v6a10 10 0 0 1-10 10H32a10 10 0 0 1-10-10V32a10 10 0 0 1 10-10h36a10 10 0 0 1 10 10v6z"
      />
      <rect x="38" y="38" width="24" height="24" rx="6" fill="currentColor" />
    </svg>
  );
}

/**
 * Pie «Carta digital hecha con Cartela» (spec rediseno-v4 D9; componente «Pie Hecha con
 * Cartela» de SpnUX): último elemento de la página en todas las plantillas y estados. Franja de
 * 56 px, texto de 13 px en `muted-foreground` (#5B6470 sobre blanco, el gris claro sobre la
 * página oscura de Noche) y «Cartela», en negrita y subrayado, enlaza a la landing. El texto
 * sale de `texts.madeWith` («{brand}» es el enlace; en euskera va al principio). El enlace mide
 * 44 px de alto (objetivo táctil) dentro de la franja.
 *
 * Sin `cn` (tailwind-merge) a propósito: también lo pinta `error.tsx` de la carta, que es de
 * cliente, y así esa librería no entra en el JS de `/c`. `className` se añade (no se fusiona).
 */
export function MadeWithCartela({
  texts,
  className,
}: {
  texts: Pick<MenuTexts, "madeWith">;
  className?: string;
}) {
  const [before = "", after = ""] = texts.madeWith.split("{brand}");
  return (
    <div
      className={["flex min-h-14 items-center justify-center gap-2 px-4 text-[13px] text-muted-foreground", className]
        .filter(Boolean)
        .join(" ")}
    >
      <CartelaSymbol />
      <p className="text-center">
        {before}
        <Link
          href="/"
          prefetch={false}
          className="inline-block h-11 rounded-sm leading-[44px] font-bold text-foreground underline decoration-1 underline-offset-[3px] outline-none hover:decoration-2 focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          {BRAND}
        </Link>
        {after}
      </p>
    </div>
  );
}
