import type { AppLanguage } from "@cartela/shared/languages";
import Image from "next/image";
import { MapPinIcon } from "lucide-react";

import { ThemeToggleButton } from "@/components/theme/theme-toggle-button";
import type { MenuTemplateId } from "@/lib/menu-colors";
import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { PublicMenuBusiness } from "@/lib/public-menu/types";
import { getLogoUrl } from "@/lib/api/files";
import { cn } from "@/lib/utils";

import { LanguageSwitcher } from "./language-switcher";

export function MenuHeader({
  business,
  lang,
  texts,
  template,
}: {
  business: PublicMenuBusiness;
  lang: AppLanguage;
  texts: MenuTexts;
  template: MenuTemplateId;
}) {
  const logoUrl = getLogoUrl(business.logoPath);
  const centered = template === "clasica";

  return (
    <header>
      <div className="mx-auto max-w-2xl px-4 pt-2 pb-6 sm:px-6">
        {/* Barra superior: idiomas (con desplazamiento horizontal si no caben) y tema. */}
        <div className="-mx-1 flex items-center justify-end gap-2">
          <LanguageSwitcher
            slug={business.slug}
            current={lang}
            languages={business.enabledLanguages}
            label={texts.language}
            className="mr-auto"
          />
          <ThemeToggleButton label={texts.themeToggle} names={texts.themeNames} className="md:size-11" />
        </div>

        <div className={cn("mt-4 flex gap-4", centered ? "flex-col items-center text-center" : "items-center")}>
          {logoUrl ? (
            // LCP habitual: se precarga. Con la página oscura, placa blanca para que se vean los
            // logos oscuros (`.pm-logo-plate`, menu-colors.css: según el tono real de la página).
            <Image
              className={cn(
                "pm-logo-plate w-auto max-w-40 shrink-0 object-contain",
                template === "minimal" ? "h-12" : "h-16",
              )}
              src={logoUrl}
              alt={business.name}
              width={160}
              height={64}
              preload
            />
          ) : null}
          <div className="min-w-0">
            <h1
              className={cn(
                "font-(family-name:--pm-font-heading) text-3xl font-semibold tracking-tight [overflow-wrap:anywhere]",
                template === "minimal" && "text-2xl",
              )}
            >
              {business.name}
            </h1>
            {business.location ? (
              <p
                className={cn(
                  "mt-1 flex items-center gap-1.5 text-sm text-muted-foreground",
                  centered && "justify-center",
                )}
              >
                <MapPinIcon aria-hidden="true" className="size-4 shrink-0" />
                <span>{business.location}</span>
              </p>
            ) : null}
          </div>
          {centered ? <span aria-hidden="true" className="h-0.5 w-12 rounded-full bg-(--pm-accent-text)" /> : null}
        </div>
      </div>
    </header>
  );
}
