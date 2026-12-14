import type { ReactNode } from "react";

import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";

/**
 * Layout de las páginas legales («Legal · Plantilla» del diseño 03): cabecera con borde inferior,
 * solo «Entrar» y «Crear mi carta gratis», y el mismo pie que la landing. El índice lateral y el
 * artículo los pinta `LegalPage`.
 */
export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader variant="legal" />
      <main id="contenido" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
