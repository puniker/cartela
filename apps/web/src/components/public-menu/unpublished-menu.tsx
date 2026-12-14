import type { AppLanguage } from "@cartela/shared/languages";
import type { CSSProperties } from "react";

import { getLogoUrl } from "@/lib/api/files";
import { deriveMenuColors, SHADCN_LIGHT_SURFACES, type MenuTemplateGround } from "@/lib/menu-colors";
import { getMenuTexts } from "@/lib/public-menu/menu-i18n";
import type { PublicMenuUnpublishedBusiness } from "@/lib/public-menu/types";

import { MenuStatusPage } from "./menu-status-page";
import { BusinessMark } from "./shared/business-mark";
import { DocumentLang } from "./shared/document-lang";
import { fillText } from "./shared/text-helpers";

/** La pantalla de estado es blanca (`bg-card`): el color del negocio se deriva contra ese fondo. */
const STATUS_GROUND: MenuTemplateGround = { tone: "light", background: SHADCN_LIGHT_SURFACES.background };

/**
 * Carta oculta desde Ajustes (estado «Carta no disponible», Lc0Uc; plan §6.5): «La carta de
 * Bar Txoko no está disponible ahora» con el tono tranquilo de los demás estados. En el círculo
 * del diseño va la marca del local (su logo o el monograma con su color) para que el cliente
 * sepa que ha escaneado el QR correcto. Textos fijos en `lang`; pie «hecha con Cartela».
 *
 * Del color del negocio solo se usan las variables `--pm-*` del monograma (`BusinessMark`): la
 * página conserva los tokens claros de la UI, como las demás pantallas de estado.
 */
export function UnpublishedMenu({ business, lang }: { business: PublicMenuUnpublishedBusiness; lang: AppLanguage }) {
  const texts = getMenuTexts(lang);
  const colors = deriveMenuColors(business.primaryColor, { ground: STATUS_GROUND });
  const style = {
    "--pm-primary": colors.primary,
    "--pm-on-primary": colors.onPrimary,
    "--pm-primary-text": colors.primaryText,
    "--pm-primary-border": colors.primaryBorder,
    "--pm-font-heading": "var(--font-bricolage-grotesque), ui-sans-serif, system-ui, sans-serif",
  } as CSSProperties;

  return (
    <>
      {/* <html lang> = idioma de los textos (lib/public-menu/document-lang.ts). */}
      <DocumentLang lang={lang} />
      <MenuStatusPage
        lang={lang}
        style={style}
        mark={<BusinessMark name={business.name} logoUrl={getLogoUrl(business.logoPath)} variant="filled" size={72} />}
        title={fillText(texts.unpublishedTitle, { name: business.name })}
        description={texts.unpublished}
      />
    </>
  );
}
