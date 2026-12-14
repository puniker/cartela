"use client";

import { ChevronsUpDownIcon, LogOutIcon } from "lucide-react";
import { useTransition } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

import { signOutAction } from "../../(auth)/actions";

import { BusinessMenuItems, type SwitcherBusiness, useSelectBusiness } from "./business-card";

/** Iniciales de la cuenta a partir del email (no hay nombre de usuario en la sesión). */
export function accountInitials(email: string | null): string {
  const local = (email ?? "").split("@")[0] ?? "";
  return local.slice(0, 2).toUpperCase() || "?";
}

function AccountAvatar({ email }: { email: string | null }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-warning-soft text-[13px] font-bold text-warning-foreground"
    >
      {accountInitials(email)}
    </span>
  );
}

function AccountText({ email, roleLabel }: { email: string | null; roleLabel: string }) {
  return (
    <span className="grid min-w-0 flex-1 text-left leading-tight">
      <span className="truncate text-sm font-bold">{email ?? "Tu cuenta"}</span>
      <span className="truncate text-xs text-muted-foreground">{roleLabel}</span>
    </span>
  );
}

/**
 * Cuenta en el pie de la barra lateral («Pie usuario», sin botón de tema: D1) y del raíl
 * (`compact`: solo el avatar). Menú con cerrar sesión y, en el raíl, el cambio de local.
 */
export function AccountMenu({
  email,
  roleLabel,
  compact = false,
  businesses = [],
  currentBusinessId = "",
}: {
  email: string | null;
  roleLabel: string;
  compact?: boolean;
  /** Solo en el raíl (la barra lateral ya tiene el selector de local). Con uno o ninguno no se pinta. */
  businesses?: readonly SwitcherBusiness[];
  currentBusinessId?: string;
}) {
  const [signingOut, startSignOut] = useTransition();
  const { pending: switching, select } = useSelectBusiness(currentBusinessId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex cursor-pointer items-center rounded-md outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring data-[state=open]:bg-muted",
          compact ? "size-14 justify-center" : "min-h-12 w-full gap-2.5 px-2 py-1.5",
        )}
      >
        <AccountAvatar email={email} />
        {compact ? (
          <span className="sr-only">Tu cuenta: {email ?? ""}</span>
        ) : (
          <>
            <AccountText email={email} roleLabel={roleLabel} />
            <ChevronsUpDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">Opciones de la cuenta</span>
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" side={compact ? "right" : "top"} align="end" sideOffset={8}>
        <DropdownMenuLabel className="p-0 font-normal">
          <span className="flex items-center gap-2.5 px-2 py-1.5">
            <AccountAvatar email={email} />
            <AccountText email={email} roleLabel={roleLabel} />
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {businesses.length > 1 ? (
          <>
            <BusinessMenuItems
              businesses={businesses}
              currentId={currentBusinessId}
              pending={switching}
              onSelect={select}
            />
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem
          disabled={signingOut}
          onSelect={(event) => {
            event.preventDefault();
            startSignOut(async () => {
              await signOutAction();
            });
          }}
        >
          {signingOut ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : <LogOutIcon aria-hidden="true" />}
          {signingOut ? "Saliendo…" : "Cerrar sesión"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
