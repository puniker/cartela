"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ThemeToggle } from "@/components/theme/theme-toggle";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

import { BusinessSwitcher, type SwitcherBusiness } from "./business-switcher";
import { isNavItemActive, NAV_ICONS, type PanelNavItem } from "./nav-items";
import { NavUser } from "./nav-user";

/**
 * Sidebar del panel (patrón sidebar-07 de shadcn): plegable a iconos en escritorio y en
 * Sheet en móvil. Cabecera con el local, navegación por secciones y pie con tema y usuario.
 */
export function AppSidebar({
  items,
  businesses,
  currentBusinessId,
  email,
  isAdmin,
}: {
  items: PanelNavItem[];
  businesses: SwitcherBusiness[];
  currentBusinessId: string;
  email: string | null;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <Sidebar collapsible="icon" className="print:hidden">
      <SidebarHeader>
        <BusinessSwitcher businesses={businesses} currentId={currentBusinessId} />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Carta digital</SidebarGroupLabel>
          <nav aria-label="Secciones del panel">
            <SidebarMenu>
              {items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const active = isNavItemActive(pathname, item.href);
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={active} tooltip={item.label} className="h-11 md:h-8">
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setOpenMobile(false)}
                      >
                        <Icon aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </nav>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <div className="flex items-center justify-between gap-2 pl-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:pl-0">
          <span className="text-xs font-medium text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden">Tema</span>
          <ThemeToggle className="md:size-8" />
        </div>
        <NavUser email={email} isAdmin={isAdmin} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
