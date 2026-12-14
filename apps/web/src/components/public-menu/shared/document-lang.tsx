import type { AppLanguage } from "@cartela/shared/languages";

import { documentLangScript } from "@/lib/public-menu/document-lang";

import { DocumentLangSync } from "./document-lang-sync";

/**
 * `<html lang>` = idioma de la carta (ver `lib/public-menu/document-lang.ts`): script en línea
 * antes del primer pintado + isla para las navegaciones de cliente. Solo en componentes de
 * servidor de las rutas `/c/*` (la página y la carta oculta): React no ejecuta un <script>
 * pintado en el cliente, así que no va en `MenuRoot`, que también pinta la vista previa del panel.
 */
export function DocumentLang({ lang }: { lang: AppLanguage }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: documentLangScript(lang) }} />
      <DocumentLangSync lang={lang} />
    </>
  );
}
