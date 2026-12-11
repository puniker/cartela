import Link from "next/link";

import { Separator } from "@/components/ui/separator";

import { COPYRIGHT_YEAR, PRODUCT_NAME, PRODUCT_TAGLINE } from "./brand";
import { Logo } from "./logo";

const LEGAL_LINKS = [
  { href: "/aviso-legal", label: "Aviso legal" },
  { href: "/privacidad", label: "Privacidad" },
  { href: "/cookies", label: "Cookies" },
] as const;

/** Pie público (design/landing.md §6). Server component. */
export function SiteFooter() {
  return (
    <footer className="mt-auto">
      <Separator />
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-start md:justify-between md:px-6">
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="text-sm text-muted-foreground">{PRODUCT_TAGLINE}</p>
          <p className="text-sm text-muted-foreground">
            © {COPYRIGHT_YEAR} {PRODUCT_NAME}. Servidores en la Unión Europea.
          </p>
        </div>
        <nav aria-label="Legal">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline md:min-h-9"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
