import type { Metadata } from "next";

import { AllergensSection } from "@/components/marketing/allergens-section";
import { PRODUCT_NAME } from "@/components/marketing/brand";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { FreeFeatures } from "@/components/marketing/free-features";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { LanguagesSection } from "@/components/marketing/languages-section";
import { PosSection } from "@/components/marketing/pos-section";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { TemplatesSection } from "@/components/marketing/templates-section";

const title = `${PRODUCT_NAME} — Tu carta digital en el móvil de cada cliente y en su idioma`;
const description =
  "Crea gratis la carta digital de tu bar o restaurante. Tus clientes escanean el QR y la leen en su idioma, con los 14 alérgenos claros. Cámbiala desde el móvil al momento.";

export const metadata: Metadata = {
  // `absolute`: el layout raíz tiene plantilla "%s · Carta digital" y aquí no se quiere.
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: PRODUCT_NAME,
    title,
    description,
    url: "/",
  },
};

/** Landing (diseño «03 · Landing y legal», `design/rediseno/export/03-landing-y-legal`). */
export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="flex-1">
        <Hero />
        <HowItWorks />
        <LanguagesSection />
        <AllergensSection />
        <PosSection />
        <TemplatesSection />
        <FreeFeatures />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
