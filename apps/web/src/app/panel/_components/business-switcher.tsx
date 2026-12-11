"use client";

import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { getLogoUrl } from "@/lib/api/files";
import { roleLabel } from "@/lib/auth/roles";

import { selectBusinessAction } from "../actions";

export type SwitcherBusiness = {
  id: string;
  name: string;
  logoPath: string | null;
  isAdmin: boolean;
};

function BusinessLogo({ business }: { business: SwitcherBusiness }) {
  const logoUrl = getLogoUrl(business.logoPath);
  return (
    <Avatar className="size-8 rounded-lg">
      {logoUrl ? <AvatarImage src={logoUrl} alt="" className="bg-white object-contain" /> : null}
      <AvatarFallback className="rounded-lg bg-sidebar-primary font-semibold text-sidebar-primary-foreground">
        {business.name.trim().charAt(0).toUpperCase() || "?"}
      </AvatarFallback>
    </Avatar>
  );
}

function BusinessText({ business }: { business: SwitcherBusiness }) {
  return (
    <span className="grid flex-1 text-left text-sm leading-tight">
      <span className="truncate font-semibold">{business.name}</span>
      <span className="truncate text-xs text-sidebar-foreground/70">{roleLabel(business.isAdmin)}</span>
    </span>
  );
}

/**
 * Local actual en la cabecera del sidebar (patrón team-switcher de shadcn). Con varios locales
 * es un desplegable que cambia la cookie `negocio_actual` con `selectBusinessAction`.
 */
export function BusinessSwitcher({ businesses, currentId }: { businesses: SwitcherBusiness[]; currentId: string }) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [pending, startTransition] = useTransition();
  const current = businesses.find((b) => b.id === currentId) ?? businesses[0];
  if (!current) return null;

  const buttonClass =
    "data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground";

  if (businesses.length < 2) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" asChild tooltip={current.name}>
            <Link href="/panel" onClick={() => setOpenMobile(false)}>
              <BusinessLogo business={current} />
              <BusinessText business={current} />
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  function select(businessId: string) {
    if (businessId === currentId) return;
    setOpenMobile(false);
    const formData = new FormData();
    formData.set("businessId", businessId);
    startTransition(async () => {
      await selectBusinessAction(formData);
    });
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className={buttonClass} aria-busy={pending || undefined}>
              <BusinessLogo business={current} />
              <BusinessText business={current} />
              <ChevronsUpDownIcon aria-hidden="true" className="ml-auto" />
              <span className="sr-only">Cambiar de local</span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">Tus locales</DropdownMenuLabel>
            {businesses.map((business) => (
              <DropdownMenuItem
                key={business.id}
                onSelect={() => select(business.id)}
                disabled={pending}
                aria-current={business.id === currentId ? "true" : undefined}
                className="gap-2 p-2"
              >
                <BusinessLogo business={business} />
                <span className="grid flex-1 text-sm leading-tight">
                  <span className="truncate font-medium">{business.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {roleLabel(business.isAdmin)}
                  </span>
                </span>
                {business.id === currentId ? <CheckIcon aria-hidden="true" className="ml-auto" /> : null}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
