/**
 * Enlaces de la parte pública (cabecera, menú móvil y pie). Las anclas van con `/` delante para
 * que funcionen también desde las páginas legales.
 */

export type MarketingLink = { href: string; label: string };

/** Secciones de la landing (cabecera de escritorio y menú móvil). */
export const SECTION_LINKS: readonly MarketingLink[] = [
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/#plantillas", label: "Plantillas" },
  { href: "/#idiomas", label: "Idiomas y alérgenos" },
  { href: "/#preguntas", label: "Preguntas" },
];

/**
 * «Ver una carta de ejemplo». Aún no hay una carta pública de demostración: lleva a la sección de
 * plantillas, que enseña las tres cartas. Cuando exista, cambiar por `/c/<slug-de-la-demo>`.
 */
export const SAMPLE_MENU_HREF = "/#plantillas";

export const SIGNUP_HREF = "/registro";
export const LOGIN_HREF = "/login";

/** Páginas legales (pie y menú lateral de la plantilla legal). */
export const LEGAL_LINKS = [
  { href: "/aviso-legal", label: "Aviso legal" },
  { href: "/privacidad", label: "Privacidad" },
  { href: "/cookies", label: "Cookies" },
] as const satisfies readonly MarketingLink[];

export type LegalHref = (typeof LEGAL_LINKS)[number]["href"];
