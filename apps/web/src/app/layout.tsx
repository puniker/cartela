import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Lora, Nunito } from "next/font/google";

import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { getSiteUrl } from "@/lib/env";

import "./globals.css";

// Geist: fuente de la UI (panel, landing, auth y carta moderna/minimal).
const geistSans = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-geist-sans", display: "swap" });

// Geist Mono: código, slugs, URLs.
const geistMono = Geist_Mono({ subsets: ["latin", "latin-ext"], variable: "--font-geist-mono", display: "swap" });

// Títulos de la carta pública: Lora (Clásica por defecto, o tipografía "serif") y Nunito (tipografía
// "rounded"). preload: false → solo se descargan si la página las usa.
const lora = Lora({ subsets: ["latin", "latin-ext"], variable: "--font-lora", display: "swap", preload: false });
const nunito = Nunito({ subsets: ["latin", "latin-ext"], variable: "--font-nunito", display: "swap", preload: false });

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
  // Coinciden con --background en claro (oklch(1 0 0)) y en oscuro (oklch(0.145 0 0)).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

/**
 * Root layout único (`lang="es"`): sitio, auth, onboarding, panel y carta pública.
 * `suppressHydrationWarning`: next-themes añade la clase `dark` en <html> antes de hidratar
 * (script inline, sin flash de tema).
 * La carta pública marca su idioma en su contenedor raíz (`<div lang={lang}>`).
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${lora.variable} ${nunito.variable} h-full`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          {/* Con una barra de acción fija abajo (editor en móvil) los toasts suben por encima: ver globals.css. */}
          <Toaster
            offset={{ bottom: "calc(24px + var(--mobile-action-bar, 0px))" }}
            mobileOffset={{ bottom: "calc(16px + var(--mobile-action-bar, 0px))" }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
