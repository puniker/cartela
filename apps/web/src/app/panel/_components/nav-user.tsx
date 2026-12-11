"use client";

import { ChevronsUpDownIcon, LogOutIcon } from "lucide-react";
import { useTransition } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import { roleLabel as labelForRole } from "@/lib/auth/roles";

import { signOutAction } from "../../(auth)/actions";

function initials(email: string | null): string {
  const local = (email ?? "").split("@")[0] ?? "";
  return local.slice(0, 2).toUpperCase() || "?";
}

function UserText({ email, roleLabel }: { email: string | null; roleLabel: string }) {
  return (
    <span className="grid flex-1 text-left text-sm leading-tight">
      <span className="truncate font-medium">{email ?? "Tu cuenta"}</span>
      <span className="truncate text-xs text-muted-foreground">{roleLabel}</span>
    </span>
  );
}

/** Usuario en el pie del sidebar (patrón nav-user de shadcn) con el cierre de sesión. */
export function NavUser({ email, isAdmin }: { email: string | null; isAdmin: boolean }) {
  const { isMobile } = useSidebar();
  const [pending, startTransition] = useTransition();
  const roleLabel = labelForRole(isAdmin);

  const avatar = (
    <Avatar className="size-8 rounded-lg">
      <AvatarFallback className="rounded-lg text-xs font-medium">{initials(email)}</AvatarFallback>
    </Avatar>
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              {avatar}
              <UserText email={email} roleLabel={roleLabel} />
              <ChevronsUpDownIcon aria-hidden="true" className="ml-auto" />
              <span className="sr-only">Opciones de la cuenta</span>
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                {avatar}
                <UserText email={email} roleLabel={roleLabel} />
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={pending}
              onSelect={(event) => {
                event.preventDefault();
                startTransition(async () => {
                  await signOutAction();
                });
              }}
            >
              {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : <LogOutIcon aria-hidden="true" />}
              {pending ? "Saliendo…" : "Cerrar sesión"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
