import Link from "next/link";

import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";

import { PRODUCT_NAME } from "./brand";
import { Logo } from "./logo";

const NAV_LINKS = [
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/#preguntas", label: "Preguntas frecuentes" },
] as const;

/**
 * Cabecera pública (landing y legales). Server component; el único JS de cliente es el ThemeToggle.
 * Sticky con borde inferior y fondo translúcido con desenfoque, como las landings de shadcn.
 * En móvil (< sm) se oculta "Crear mi carta gratis": el CTA principal está en el hero, a la vista.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-4 focus:z-50 focus:inline-flex focus:h-11 focus:items-center focus:rounded-md focus:border focus:bg-background focus:px-4 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md"
      >
        Saltar al contenido
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 md:px-6">
        <Link
          href="/"
          aria-label={`${PRODUCT_NAME}, ir a la página de inicio`}
          className="mr-4 inline-flex h-11 items-center rounded-md"
        >
          <Logo />
        </Link>
        <nav aria-label="Principal" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <Button asChild variant="ghost">
            <Link href="/login">Ya tengo cuenta</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link href="/registro">Crear mi carta gratis</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
