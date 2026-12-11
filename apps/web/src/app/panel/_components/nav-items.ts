import {
  HouseIcon,
  LanguagesIcon,
  type LucideIcon,
  PaletteIcon,
  QrCodeIcon,
  SettingsIcon,
  UtensilsCrossedIcon,
} from "lucide-react";

export type PanelNavIcon = "home" | "menu" | "design" | "qr" | "languages" | "settings";

export type PanelNavItem = {
  href: string;
  label: string;
  /** Solo visible para el administrador (el personal no gestiona diseño, idiomas ni datos del local). */
  adminOnly?: boolean;
  icon: PanelNavIcon;
};

export const PANEL_NAV: readonly PanelNavItem[] = [
  { href: "/panel", label: "Inicio", icon: "home" },
  { href: "/panel/carta", label: "Carta", icon: "menu" },
  // Detrás de Carta: contenido y aspecto juntos.
  { href: "/panel/diseno", label: "Diseño", icon: "design", adminOnly: true },
  { href: "/panel/qr", label: "QR", icon: "qr" },
  // "Equipo" vuelve cuando se implemente la gestión de equipo e invitaciones (fuera de alcance).
  { href: "/panel/idiomas", label: "Idiomas", icon: "languages", adminOnly: true },
  { href: "/panel/ajustes", label: "Ajustes", icon: "settings", adminOnly: true },
];

/** Iconos de lucide de cada sección (válidos en servidor y en cliente). */
export const NAV_ICONS: Record<PanelNavIcon, LucideIcon> = {
  home: HouseIcon,
  menu: UtensilsCrossedIcon,
  design: PaletteIcon,
  qr: QrCodeIcon,
  languages: LanguagesIcon,
  settings: SettingsIcon,
};

export function navItemsFor(isAdmin: boolean): PanelNavItem[] {
  return PANEL_NAV.filter((item) => isAdmin || !item.adminOnly);
}

/** Sección activa: `/panel` solo en la portada; el resto también en sus subrutas. */
export function isNavItemActive(pathname: string, href: string): boolean {
  return href === "/panel" ? pathname === "/panel" : pathname === href || pathname.startsWith(`${href}/`);
}
