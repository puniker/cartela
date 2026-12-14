import Link from "next/link";

import { LogoHorizontal } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

import { PRODUCT_NAME, PRODUCT_TAGLINE } from "./brand";
import { LEGAL_HOLDER } from "./legal";
import { LEGAL_LINKS, SAMPLE_MENU_HREF, type MarketingLink } from "./links";

type FooterColumn = {
  id: string;
  title: string;
  links: readonly MarketingLink[];
  /** En móvil solo se ve la columna legal (diseño «Pie» móvil: logo + enlaces legales). */
  mobile?: boolean;
};

/** El email de contacto sale de `LEGAL_HOLDER`: mientras no exista, no se enseña. */
const CONTACT_EMAIL = LEGAL_HOLDER.email;

const COLUMNS: readonly FooterColumn[] = [
  {
    id: "pie-producto",
    title: "Producto",
    links: [
      { href: "/#como-funciona", label: "Cómo funciona" },
      { href: "/#plantillas", label: "Plantillas" },
      { href: SAMPLE_MENU_HREF, label: "Ver carta de ejemplo" },
    ],
  },
  { id: "pie-legal", title: "Legal", links: LEGAL_LINKS, mobile: true },
  {
    id: "pie-ayuda",
    title: "Ayuda",
    links: [
      { href: "/#preguntas", label: "Preguntas" },
      ...(CONTACT_EMAIL ? [{ href: `mailto:${CONTACT_EMAIL}`, label: CONTACT_EMAIL }] : []),
    ],
  },
];

const FOOTER_LINK =
  "inline-flex min-h-11 items-center rounded-xs text-sm text-muted-foreground hover:text-foreground hover:underline md:min-h-0";

/**
 * Pie público (landing y legales), «Pie» del diseño 03: marca con la frase a la izquierda y tres
 * columnas (Producto, Legal, Ayuda). En móvil: logo y enlaces legales en fila (≥ 44 px de alto).
 */
export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-5 pt-8 pb-10 md:gap-10 md:px-8 md:py-12 lg:flex-row lg:gap-12 xl:px-16">
        <div className="flex flex-1 flex-col gap-3">
          <Link
            href="/"
            aria-label={`${PRODUCT_NAME}, ir a la página de inicio`}
            className="inline-flex min-h-11 w-fit items-center rounded-sm md:min-h-0"
          >
            <LogoHorizontal size="sm" className="[&>span:last-child]:text-[25px] md:[&>span:last-child]:text-[28px]" />
          </Link>
          <p className="hidden text-sm text-muted-foreground md:block">{PRODUCT_TAGLINE}</p>
        </div>
        <div className="md:grid md:grid-cols-3 md:gap-8 lg:flex lg:gap-12">
          {COLUMNS.map((column) => (
            <div
              key={column.id}
              className={cn("flex-col gap-2.5 md:flex lg:w-[200px]", column.mobile ? "flex" : "hidden")}
            >
              <h2 id={column.id} className="text-sm font-extrabold max-md:sr-only">
                {column.title}
              </h2>
              <ul aria-labelledby={column.id} className="flex flex-wrap gap-x-4 md:flex-col md:gap-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {link.href.startsWith("mailto:") ? (
                      <a href={link.href} className={FOOTER_LINK}>
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href} className={FOOTER_LINK}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
