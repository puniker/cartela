import {
  ChartColumnIcon,
  HouseIcon,
  type LucideIcon,
  MenuIcon,
  BookOpenIcon,
  PaletteIcon,
  QrCodeIcon,
  StoreIcon,
  UsersIcon,
} from "lucide-react";

/*
 * Navegación del panel (spec rediseno-v4 D13). Módulo puro, válido en servidor y en cliente.
 * - Escritorio (≥ 1280 px): barra lateral con los grupos de `PANEL_NAV_GROUPS`.
 * - Tablet (768–1279 px): raíl de iconos con `RAIL_NAV`.
 * - Móvil (< 768 px): barra de pestañas con `TAB_BAR_NAV` («Más» lleva a /panel/mas).
 * El personal no ve las secciones `adminOnly` (y, si entra por URL, la página le redirige).
 */

export type PanelNavIcon = "home" | "menu" | "visits" | "design" | "qr" | "settings" | "team" | "more";

export type PanelNavItem = {
  href: string;
  /** Texto de la barra lateral y de «Más». */
  label: string;
  /** Texto corto del raíl y de la barra de pestañas. */
  shortLabel: string;
  icon: PanelNavIcon;
  /** Solo visible para el administrador (el personal no gestiona diseño ni datos del local). */
  adminOnly?: boolean;
  /** Función que aún no existe (D3): lleva a una página «Próximamente» y muestra la insignia. */
  comingSoon?: boolean;
  /** Otras rutas en las que la sección cuenta como activa (además de `href` y sus subrutas). */
  alsoActiveOn?: readonly string[];
};

export type PanelNavGroup = { label: string; items: readonly PanelNavItem[] };

const HOME: PanelNavItem = { href: "/panel", label: "Inicio", shortLabel: "Inicio", icon: "home" };
// «Idiomas» es una pestaña de Carta (D10, /panel/carta/idiomas): ya cuenta como subruta de Carta.
const MENU: PanelNavItem = { href: "/panel/carta", label: "Carta", shortLabel: "Carta", icon: "menu" };
// Visitas (specs/visitas): en la barra lateral y en «Más»; no en el raíl ni en las pestañas (diseño).
const VISITS: PanelNavItem = { href: "/panel/visitas", label: "Visitas", shortLabel: "Visitas", icon: "visits" };
const DESIGN: PanelNavItem = {
  href: "/panel/diseno",
  label: "Diseño de la carta",
  shortLabel: "Diseño",
  icon: "design",
  adminOnly: true,
};
const QR: PanelNavItem = { href: "/panel/qr", label: "QR y carteles", shortLabel: "QR", icon: "qr" };
const SETTINGS: PanelNavItem = {
  href: "/panel/ajustes",
  label: "Ajustes del local",
  shortLabel: "Local",
  icon: "settings",
  adminOnly: true,
};
const TEAM: PanelNavItem = {
  href: "/panel/equipo",
  label: "Equipo",
  shortLabel: "Equipo",
  icon: "team",
  adminOnly: true,
  comingSoon: true,
};
const MORE: PanelNavItem = {
  href: "/panel/mas",
  label: "Más",
  shortLabel: "Más",
  icon: "more",
  // En móvil, Ajustes, Visitas y Equipo se abren desde «Más».
  alsoActiveOn: ["/panel/ajustes", "/panel/visitas", "/panel/equipo"],
};

export const PANEL_NAV_GROUPS: readonly PanelNavGroup[] = [
  { label: "Servicio", items: [HOME, MENU, VISITS] },
  { label: "Aspecto", items: [DESIGN, QR] },
  { label: "Local", items: [SETTINGS, TEAM] },
];

/** Raíl de tablet (sin Visitas ni las secciones «Próximamente», como en el diseño). */
export const RAIL_NAV: readonly PanelNavItem[] = [HOME, MENU, DESIGN, QR, SETTINGS];

/** Barra de pestañas de móvil. */
export const TAB_BAR_NAV: readonly PanelNavItem[] = [HOME, MENU, DESIGN, QR, MORE];

/** Filas de «Más» (móvil), en el orden del diseño. */
export const MORE_NAV: readonly PanelNavItem[] = [VISITS, SETTINGS, TEAM];

/** Iconos de lucide de cada sección (válidos en servidor y en cliente). */
export const NAV_ICONS: Record<PanelNavIcon, LucideIcon> = {
  home: HouseIcon,
  menu: BookOpenIcon,
  visits: ChartColumnIcon,
  design: PaletteIcon,
  qr: QrCodeIcon,
  settings: StoreIcon,
  team: UsersIcon,
  more: MenuIcon,
};

export function visibleFor<T extends PanelNavItem>(items: readonly T[], isAdmin: boolean): T[] {
  return items.filter((item) => isAdmin || !item.adminOnly);
}

export function navGroupsFor(isAdmin: boolean): PanelNavGroup[] {
  return PANEL_NAV_GROUPS.map((group) => ({ ...group, items: visibleFor(group.items, isAdmin) })).filter(
    (group) => group.items.length > 0,
  );
}

/** Secciones con funcionalidad (sin «Próximamente»), en el orden de la barra lateral. */
export function navItemsFor(isAdmin: boolean): PanelNavItem[] {
  return visibleFor(
    PANEL_NAV_GROUPS.flatMap((group) => group.items),
    isAdmin,
  ).filter((item) => !item.comingSoon);
}

function matchesPath(pathname: string, href: string): boolean {
  return href === "/panel" ? pathname === "/panel" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Sección activa: `/panel` solo en la portada; el resto también en sus subrutas y en `alsoActiveOn`. */
export function isNavItemActive(pathname: string, item: Pick<PanelNavItem, "href" | "alsoActiveOn">): boolean {
  return matchesPath(pathname, item.href) || (item.alsoActiveOn ?? []).some((href) => matchesPath(pathname, href));
}
