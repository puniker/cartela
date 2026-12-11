import type { AllergenCode } from "@cartela/shared/allergens";
import type { ReactNode } from "react";

/*
 * Iconos de alérgenos en línea (sin peticiones extra, heredan `currentColor`).
 * Copiados de `design/assets/allergens/{code}.svg`: viewBox 24, trazo 1.75, extremos redondeados.
 * Si cambian los SVG de diseño, regenerar este objeto.
 */
const ICONS: Record<AllergenCode, ReactNode> = {
  gluten: (
    <>
      <path d="M12 21V7" />
      <path d="M12 7c-1.2-1.2-1.2-3 0-4.5 1.2 1.5 1.2 3.3 0 4.5z" />
      <path d="M12 11.5c-2.6 0-4.2-1.6-4.2-4.2 2.6 0 4.2 1.6 4.2 4.2z" />
      <path d="M12 11.5c2.6 0 4.2-1.6 4.2-4.2-2.6 0-4.2 1.6-4.2 4.2z" />
      <path d="M12 16.5c-2.6 0-4.2-1.6-4.2-4.2 2.6 0 4.2 1.6 4.2 4.2z" />
      <path d="M12 16.5c2.6 0 4.2-1.6 4.2-4.2-2.6 0-4.2 1.6-4.2 4.2z" />
    </>
  ),
  crustaceans: (
    <>
      <ellipse cx="12" cy="14.5" rx="5.5" ry="3.8" />
      <path d="M10 10.9 9.5 8.5M14 10.9l.5-2.4" />
      <path d="M7.2 12.6 5 10M16.8 12.6 19 10" />
      <path d="M5 10C2.8 9.6 2 7 3.2 4.8c.4 1.6 1.4 2.4 3 2.4-.2 1.3-.6 2.3-1.2 2.8z" />
      <path d="M19 10c2.2-.4 3-3 1.8-5.2-.4 1.6-1.4 2.4-3 2.4.2 1.3.6 2.3 1.2 2.8z" />
      <path d="M6.7 15.6 4 17M7.6 17.5 5.5 20M17.3 15.6 20 17M16.4 17.5l2.1 2.5" />
    </>
  ),
  eggs: (
    <>
      <path d="M12 3C8.7 3 6 8.2 6 12.8a6 6 0 0 0 12 0C18 8.2 15.3 3 12 3z" />
      <path d="M9.2 13.5a3 3 0 0 0 2 2.6" />
    </>
  ),
  fish: (
    <>
      <path d="M6.5 12c2.4-3.4 5.4-5 8.5-5 3 0 5.4 2.4 6 5-.6 2.6-3 5-6 5-3.1 0-6.1-1.6-8.5-5z" />
      <path d="M6.5 12 3 8.5v7z" />
      <path d="M13 9.3c-.8 1.8-.8 3.6 0 5.4" />
      <circle cx="17.2" cy="11" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  peanuts: (
    <>
      <g transform="rotate(-40 12 12)">
      <path d="M12 3a4 4 0 0 0-4 4c0 1.6.7 2.6 1.1 3.6.4.9.4 1.9 0 2.8-.4 1-1.1 2-1.1 3.6a4 4 0 0 0 8 0c0-1.6-.7-2.6-1.1-3.6-.4-.9-.4-1.9 0-2.8.4-1 1.1-2 1.1-3.6a4 4 0 0 0-4-4z" />
      <path d="M10.6 6.2h.01M13.3 7.4h.01M11.6 9.2h.01M10.7 16.4h.01M13.3 15.6h.01M12.2 18.4h.01" />
      </g>
    </>
  ),
  soy: (
    <>
      <path d="M5.2 18.8C3.3 16.9 4 13 7 10l3-3c3-3 6.9-3.7 8.8-1.8s1.2 5.8-1.8 8.8l-3 3c-3 3-6.9 3.7-8.8 1.8z" />
      <circle cx="8.6" cy="15.4" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="15.4" cy="8.6" r="1.6" />
    </>
  ),
  milk: (
    <>
      <path d="M8 3h8v3l2 3v11.2a.8.8 0 0 1-.8.8H6.8a.8.8 0 0 1-.8-.8V9l2-3z" />
      <path d="M8 6h8M6 9h12" />
      <path d="M12 12.5c-1 1.3-1.6 2.3-1.6 3.1a1.6 1.6 0 0 0 3.2 0c0-.8-.6-1.8-1.6-3.1z" />
    </>
  ),
  "tree_nuts": (
    <>
      <path d="M12 21c-3.8 0-6.3-2.9-6.3-6.4 0-1.9.8-3.4 1.6-4.4h9.4c.8 1 1.6 2.5 1.6 4.4 0 3.5-2.5 6.4-6.3 6.4z" />
      <path d="M5.8 10.2C5.8 7 8.4 5 12 5s6.2 2 6.2 5.2z" />
      <path d="M12 5c0-1 .5-1.8 1.5-2.2" />
      <path d="M9 7.6l-.6 2.6M12 7.4v2.8M15 7.6l.6 2.6" />
    </>
  ),
  celery: (
    <>
      <path d="M9.2 21c-.9-4-.9-8.6 0-12.6M12 21V8.4M14.8 21c.9-4 .9-8.6 0-12.6" />
      <path d="M8 21h8" />
      <path d="M12 8.4c-1.5-1.5-1.5-3.6 0-5.4 1.5 1.8 1.5 3.9 0 5.4z" />
      <path d="M9.2 8.4c-2.1-.4-3.6-2-3.6-4.2 2.1 0 3.6 1.6 3.6 4.2z" />
      <path d="M14.8 8.4c2.1-.4 3.6-2 3.6-4.2-2.1 0-3.6 1.6-3.6 4.2z" />
    </>
  ),
  mustard: (
    <>
      <path d="M11 2.5h2l.6 3.2h-3.2z" />
      <path d="M9.2 5.7h5.6l1.7 2.8v11.1a1.9 1.9 0 0 1-1.9 1.9H9.4a1.9 1.9 0 0 1-1.9-1.9V8.5z" />
      <path d="M7.5 11h9M7.5 17h9" />
      <path d="M10.5 14h3" />
    </>
  ),
  sesame: (
    <>
      <path d="M8 4.2c1.6 1.4 2 3.6 0 6.3-2-2.7-1.6-4.9 0-6.3z" transform="rotate(-20 8 7.4)" />
      <path d="M16.2 4.8c1.6 1.4 2 3.6 0 6.3-2-2.7-1.6-4.9 0-6.3z" transform="rotate(25 16.2 8)" />
      <path d="M7.4 13.2c1.6 1.4 2 3.6 0 6.3-2-2.7-1.6-4.9 0-6.3z" transform="rotate(15 7.4 16.4)" />
      <path d="M15.6 13.4c1.6 1.4 2 3.6 0 6.3-2-2.7-1.6-4.9 0-6.3z" transform="rotate(-30 15.6 16.6)" />
    </>
  ),
  sulphites: (
    <>
      <path d="M7.5 3h9c.4 4.4-.6 8.3-4.5 8.9C8.1 11.3 7.1 7.4 7.5 3z" />
      <path d="M7.7 6.5h8.6" />
      <path d="M12 11.9V21M8.5 21h7" />
    </>
  ),
  lupin: (
    <>
      <path d="M12 22v-6" />
      <circle cx="10.2" cy="14.6" r="1.5" />
      <circle cx="13.8" cy="14.6" r="1.5" />
      <circle cx="10.5" cy="11.2" r="1.35" />
      <circle cx="13.5" cy="11.2" r="1.35" />
      <circle cx="10.9" cy="8.1" r="1.2" />
      <circle cx="13.1" cy="8.1" r="1.2" />
      <path d="M12 6.4c-.8-.8-1-2.2 0-3.6 1 1.4.8 2.8 0 3.6z" />
      <path d="M12 20.6c-1.3-1.5-3.3-2.1-5.6-1.6.9 1.8 3 2.5 5.6 1.6zM12 20.6c1.3-1.5 3.3-2.1 5.6-1.6-.9 1.8-3 2.5-5.6 1.6z" />
    </>
  ),
  molluscs: (
    <>
      <path d="M12 19.5 4.2 10.6C4.2 6.6 7.6 4 12 4s7.8 2.6 7.8 6.6z" />
      <path d="M12 19.5 8.2 5.1M12 19.5V4M12 19.5l3.8-14.4" />
      <path d="M12 19.5 5.6 7.3M12 19.5l6.4-12.2" />
      <path d="M10 21.5h4" />
    </>
  ),
};

export type AllergenIconProps = {
  code: AllergenCode;
  className?: string;
  /**
   * Nombre accesible. Por defecto el icono es decorativo (`aria-hidden`), porque el texto
   * del alérgeno va siempre al lado. Pásalo solo si el icono aparece sin texto visible.
   */
  title?: string;
};

/** Icono de alérgeno (SVG en línea). Tamaño por defecto 24 px; cámbialo con `className` (`size-5`). */
export function AllergenIcon({ code, className, title }: AllergenIconProps) {
  const labelled = Boolean(title);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden={labelled ? undefined : true}
      role={labelled ? "img" : undefined}
      aria-label={labelled ? title : undefined}
      className={className ?? "size-6 shrink-0"}
      data-allergen={code}
    >
      {labelled ? <title>{title}</title> : null}
      {ICONS[code]}
    </svg>
  );
}
