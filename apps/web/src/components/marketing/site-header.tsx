import Link from "next/link";

import { LogoHorizontal } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { PRODUCT_NAME } from "./brand";
import { LOGIN_HREF, SECTION_LINKS, SIGNUP_HREF } from "./links";
import { MobileMenu } from "./mobile-menu";

export type SiteHeaderProps = {
  /**
   * `landing`: enlaces a las secciones (desde 1280 px) y menú desplegable por debajo.
   * `legal`: solo logo, «Entrar» y «Crear mi carta gratis», con borde inferior (plantilla legal).
   */
  variant?: "landing" | "legal";
};

/**
 * Cabecera pública («Navegación» del diseño): 76 px en escritorio y 60 en móvil, fondo de página.
 * Server component; el único JS es el menú móvil.
 */
export function SiteHeader({ variant = "landing" }: SiteHeaderProps) {
  const isLanding = variant === "landing";
  return (
    <header className={cn("relative z-30 w-full bg-background", !isLanding && "border-b")}>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-4 focus:z-50 focus:inline-flex focus:h-11 focus:items-center focus:rounded-md focus:border focus:bg-card focus:px-4 focus:text-sm focus:font-bold focus:text-foreground focus:shadow-toast"
      >
        Saltar al contenido
      </a>
      <div className="mx-auto flex h-[60px] w-full max-w-[1440px] items-center gap-2 pr-4 pl-5 md:h-[76px] md:gap-8 md:px-8 xl:px-16">
        <Link
          href="/"
          aria-label={`${PRODUCT_NAME}, ir a la página de inicio`}
          className="inline-flex h-11 shrink-0 items-center rounded-sm"
        >
          <LogoHorizontal size="sm" className="md:hidden [&>span:last-child]:text-[27px]" />
          <LogoHorizontal size="lg" className="hidden md:inline-flex [&>span:last-child]:text-[32px]" />
        </Link>

        {isLanding ? (
          <nav aria-label="Principal" className="hidden flex-1 justify-center xl:flex">
            <ul className="flex items-center gap-7">
              {SECTION_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex h-11 items-center rounded-sm text-[15px] font-semibold text-foreground transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        <div className={cn("ml-auto flex items-center gap-1 md:gap-2", isLanding && "xl:ml-0")}>
          <Button asChild variant="ghost" className="px-2.5 md:px-5">
            <Link href={LOGIN_HREF}>Entrar</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link href={SIGNUP_HREF}>Crear mi carta gratis</Link>
          </Button>
          {isLanding ? <MobileMenu links={SECTION_LINKS} /> : null}
        </div>
      </div>
    </header>
  );
}
