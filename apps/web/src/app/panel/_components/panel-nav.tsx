"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ComingSoonBadge } from "@/components/common/coming-soon-badge";
import { cn } from "@/lib/utils";

import { isNavItemActive, NAV_ICONS, type PanelNavGroup, type PanelNavItem } from "./nav-items";

/*
 * Navegación del panel (cliente solo por `usePathname`, para marcar la sección activa).
 * Se pasan los ítems ya filtrados por rol desde el layout (servidor).
 */

/** Grupos de la barra lateral de escritorio («Item menú» de «02 · Sistema»: 44 px, radio r-md). */
export function SidebarNav({ groups }: { groups: readonly PanelNavGroup[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones del panel" className="flex flex-col gap-5">
      {groups.map((group) => {
        const headingId = `nav-grupo-${group.label.toLowerCase()}`;
        return (
          <div key={group.label} className="flex flex-col gap-0.5">
            <p id={headingId} className="px-3 pt-1 pb-1.5 text-xs font-bold tracking-[0.8px] text-muted-foreground uppercase">
              {group.label}
            </p>
            <ul aria-labelledby={headingId} className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const active = isNavItemActive(pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-11 items-center gap-3 rounded-md px-3 text-[15px] transition-colors",
                        active
                          ? "bg-primary-soft font-bold text-on-primary-soft"
                          : "font-medium text-foreground hover:bg-muted",
                      )}
                    >
                      <Icon aria-hidden="true" className="size-5 shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.comingSoon ? <ComingSoonBadge /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

/** Ítem vertical (icono + texto corto) del raíl de tablet y de la barra de pestañas: 72 × 56 px. */
function CompactNavLink({ item, active }: { item: PanelNavItem; active: boolean }) {
  const Icon = NAV_ICONS[item.icon];
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-14 w-full flex-col items-center justify-center gap-[3px] rounded-[16px] text-xs transition-colors",
        active ? "bg-primary-soft font-bold text-on-primary-soft" : "font-medium text-muted-foreground hover:bg-muted",
      )}
    >
      <Icon aria-hidden="true" className="size-5.5 shrink-0" />
      <span className="max-w-full truncate px-1">{item.shortLabel}</span>
    </Link>
  );
}

/** Raíl de tablet (768–1279 px). */
export function RailNav({ items }: { items: readonly PanelNavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones del panel" className="w-full">
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item.href}>
            <CompactNavLink item={item} active={isNavItemActive(pathname, item)} />
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * Barra de pestañas de móvil (< 768 px), fija abajo. `data-panel-tab-bar`: globals.css reserva
 * su altura (--panel-tab-bar) y la oculta cuando hay una barra de acción fija (editor).
 */
export function TabBar({ items }: { items: readonly PanelNavItem[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Secciones del panel"
      data-panel-tab-bar=""
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-card px-2.5 pt-1.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden print:hidden"
    >
      <ul className="mx-auto flex max-w-md justify-between gap-1">
        {items.map((item) => (
          <li key={item.href} className="w-18 min-w-0">
            <CompactNavLink item={item} active={isNavItemActive(pathname, item)} />
          </li>
        ))}
      </ul>
    </nav>
  );
}
