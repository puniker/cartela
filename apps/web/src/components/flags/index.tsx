import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Banderas de los 8 idiomas de la carta como SVG inline (server component,
 * sin JS). Todas comparten un viewBox 3:2 (30×20) y son simplificadas: pocos
 * paths, sin escudos. Los colores de las banderas son los únicos hex
 * permitidos en `src/` junto con el algoritmo de color de la carta.
 */

export type FlagCode = "es" | "en" | "fr" | "de" | "it" | "eu" | "ca" | "gl";

const FLAGS: Record<FlagCode, ReactNode> = {
  // España: rojo, amarillo, rojo (1:2:1), sin escudo.
  es: (
    <>
      <rect width="30" height="20" fill="#AA151B" />
      <rect y="5" width="30" height="10" fill="#F1BF00" />
    </>
  ),
  // Reino Unido: Union Jack simplificada.
  en: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#FFFFFF" strokeWidth="4" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" strokeWidth="1.5" />
      <path d="M15 0V20M0 10H30" stroke="#FFFFFF" strokeWidth="6" />
      <path d="M15 0V20M0 10H30" stroke="#C8102E" strokeWidth="3.5" />
    </>
  ),
  // Francia.
  fr: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect width="10" height="20" fill="#002654" />
      <rect x="20" width="10" height="20" fill="#CE1126" />
    </>
  ),
  // Alemania.
  de: (
    <>
      <rect width="30" height="20" fill="#000000" />
      <rect y="6.667" width="30" height="6.667" fill="#DD0000" />
      <rect y="13.333" width="30" height="6.667" fill="#FFCE00" />
    </>
  ),
  // Italia.
  it: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect width="10" height="20" fill="#009246" />
      <rect x="20" width="10" height="20" fill="#CE2B37" />
    </>
  ),
  // Ikurriña: fondo rojo, aspa verde y cruz blanca.
  eu: (
    <>
      <rect width="30" height="20" fill="#D52B1E" />
      <path d="M0 0L30 20M30 0L0 20" stroke="#009B48" strokeWidth="3" />
      <path d="M15 0V20M0 10H30" stroke="#FFFFFF" strokeWidth="3" />
    </>
  ),
  // Senyera: 4 barras rojas sobre amarillo.
  ca: (
    <>
      <rect width="30" height="20" fill="#FCDD09" />
      <path
        d="M0 3.33H30M0 7.78H30M0 12.22H30M0 16.67H30"
        stroke="#DA121A"
        strokeWidth="2.22"
      />
    </>
  ),
  // Galicia: blanco con banda diagonal azul, sin escudo.
  gl: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <path d="M0 0L30 20" stroke="#0099CC" strokeWidth="4" />
    </>
  ),
};

export function isFlagCode(code: string): code is FlagCode {
  return Object.prototype.hasOwnProperty.call(FLAGS, code);
}

export type LanguageFlagProps = {
  code: string;
  className?: string;
  /** Si se pasa, la bandera deja de ser decorativa y se anuncia con este texto. */
  title?: string;
};

export function LanguageFlag({ code, className, title }: LanguageFlagProps) {
  if (!isFlagCode(code)) return null;
  return (
    <svg
      viewBox="0 0 30 20"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
      className={cn(
        "inline-block h-4 w-6 shrink-0 overflow-hidden rounded-xs ring-1 ring-border",
        className,
      )}
      {...(title
        ? { role: "img", "aria-label": title }
        : { "aria-hidden": true, focusable: "false" })}
    >
      {title ? <title>{title}</title> : null}
      {FLAGS[code]}
    </svg>
  );
}
