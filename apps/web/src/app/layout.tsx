import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Bricolage_Grotesque, Fraunces, Hanken_Grotesk, Nunito } from "next/font/google";
import { Suspense } from "react";

import { getSiteUrl } from "@/lib/env";
import { SITE_LANG } from "@/lib/public-menu/document-lang";

import { SiteToaster } from "./_components/site-toaster";

import "./globals.css";

// Hanken Grotesk: fuente de toda la UI (`font-sans`), también el cuerpo de la carta pública.
const hanken = Hanken_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-hanken-grotesk", display: "swap" });

// Bricolage Grotesque: titulares del panel, landing, acceso y onboarding (`font-display`).
// Con el eje `opsz` (tamaño óptico automático, como en Pencil: más compacta en titulares grandes).
// preload: false → la carta pública no la descarga si no la usa (< 2 s en 4G).
const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  variable: "--font-bricolage-grotesque",
  display: "swap",
  preload: false,
});

// Títulos de la carta pública (spec rediseno-v4 D7; components/public-menu/menu-colors.css):
// Fraunces ("serif"), Nunito ("rounded") y Big Shoulders (display de Noche; el "sans" de Mantel
// y Mañana es Hanken Grotesk, ya descargada para el cuerpo). preload: false → solo se descargan las que usa la plantilla pintada; en
// el resto de páginas solo cuestan su @font-face.
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], variable: "--font-fraunces", display: "swap", preload: false });
const nunito = Nunito({ subsets: ["latin", "latin-ext"], variable: "--font-nunito", display: "swap", preload: false });
// Next no tiene las métricas de Big Shoulders para ajustar la fuente de reserva («Failed to find
// font override values»): sin ajuste automático y con reservas estrechas (condensadas) para que
// el salto al cargar Noche sea pequeño (Arial Narrow en Windows/macOS, Avenir Next Condensed en
// iOS, Roboto Condensed vía `sans-serif-condensed` en Android).
const bigShoulders = Big_Shoulders({
  subsets: ["latin", "latin-ext"],
  variable: "--font-big-shoulders",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  fallback: ["Arial Narrow", "Avenir Next Condensed", "sans-serif-condensed", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "Carta digital multilingüe para bares y restaurantes",
    template: "%s · Carta digital",
  },
  description:
    "Tu carta en varios idiomas, con alérgenos claros y cambios al momento. Funciona con cualquier TPV. Gratis.",
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // = --background (#F4F6FB). Solo tema claro (spec rediseno-v4 D1).
  themeColor: "#f4f6fb",
};

/**
 * Root layout único: sitio, auth, onboarding, panel y carta pública.
 *
 * `<html lang>` es el castellano del sitio. La carta pública (`/c/<slug>/<idioma>`) lo cambia al
 * idioma de la carta antes del primer pintado con un script en línea y lo mantiene en las
 * navegaciones de cliente (`lib/public-menu/document-lang.ts`); por eso `suppressHydrationWarning`
 * en <html> (solo afecta a los atributos de esta etiqueta). Ver ese fichero para el porqué de no
 * tener aún un root layout propio para la carta.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={SITE_LANG}
      suppressHydrationWarning
      className={`${hanken.variable} ${bricolage.variable} ${fraunces.variable} ${nunito.variable} ${bigShoulders.variable} h-full`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground antialiased">
        {children}
        {/* Lee la URL (no se pinta en la carta pública): con Cache Components, dentro de <Suspense>. */}
        <Suspense fallback={null}>
          <SiteToaster />
        </Suspense>
      </body>
    </html>
  );
}
