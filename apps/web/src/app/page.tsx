import type { Metadata } from "next";
import { Benefits } from "@/components/marketing/benefits";
import { PRODUCT_NAME } from "@/components/marketing/brand";
import { Faq } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";

// Metadatos de design/landing.md.
const title = `${PRODUCT_NAME} — Carta digital en varios idiomas para tu bar`;
const description =
  "Crea gratis la carta digital de tu bar o restaurante. Tus clientes la leen en su idioma escaneando un QR, con los alérgenos claros. Cámbiala desde el móvil al momento.";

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

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main id="contenido" className="flex-1">
        <Hero />
        <Benefits />
        <HowItWorks />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
