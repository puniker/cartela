"use client";

import { CheckIcon, ChevronsUpDownIcon, ExternalLinkIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTransition } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { selectBusinessAction } from "../actions";

/** Local para el selector: el avatar llega ya renderizado desde el servidor (`BusinessAvatar`). */
export type SwitcherBusiness = {
  id: string;
  name: string;
  roleLabel: string;
  avatar: ReactNode;
};

/** Cambia el local actual (cookie `negocio_actual`) con `selectBusinessAction`. */
export function useSelectBusiness(currentId: string) {
  const [pending, startTransition] = useTransition();
  function select(businessId: string) {
    if (businessId === currentId) return;
    const formData = new FormData();
    formData.set("businessId", businessId);
    startTransition(async () => {
      await selectBusinessAction(formData);
    });
  }
  return { pending, select };
}

/** Lista de locales dentro de un DropdownMenu (barra lateral y menú de cuenta del raíl). */
export function BusinessMenuItems({
  businesses,
  currentId,
  pending,
  onSelect,
}: {
  businesses: readonly SwitcherBusiness[];
  currentId: string;
  pending: boolean;
  onSelect: (businessId: string) => void;
}) {
  return (
    <>
      <DropdownMenuLabel className="text-xs text-muted-foreground">Tus locales</DropdownMenuLabel>
      {businesses.map((business) => (
        <DropdownMenuItem
          key={business.id}
          onSelect={() => onSelect(business.id)}
          disabled={pending}
          aria-current={business.id === currentId ? "true" : undefined}
          className="gap-2.5 p-2"
        >
          {business.avatar}
          <span className="grid min-w-0 flex-1 leading-tight">
            <span className="truncate font-bold">{business.name}</span>
            <span className="truncate text-xs font-normal text-muted-foreground">{business.roleLabel}</span>
          </span>
          {business.id === currentId ? <CheckIcon aria-hidden="true" className="ml-auto text-primary" /> : null}
        </DropdownMenuItem>
      ))}
    </>
  );
}

/**
 * «Selector local» de la barra lateral: logo o iniciales, nombre, estado de la carta y botón para
 * abrirla en una pestaña nueva. Con varios locales, el nombre abre un menú para cambiar de local.
 */
export function BusinessCard({
  name,
  avatar,
  isPublished,
  publicUrl,
  businesses,
  currentId,
}: {
  name: string;
  avatar: ReactNode;
  isPublished: boolean;
  publicUrl: string;
  businesses: readonly SwitcherBusiness[];
  currentId: string;
}) {
  const { pending, select } = useSelectBusiness(currentId);
  const multiple = businesses.length > 1;

  // Con varios locales, el icono de «cambiar» va junto al nombre (no en su propia columna) para que
  // «Carta publicada» quepa en una línea en la barra lateral de 272 px.
  const text = (
    <span className="grid min-w-0 flex-1 gap-0.5 text-left">
      <span className="flex min-w-0 items-center gap-1">
        <span className="truncate text-[15px] leading-tight font-bold">{name}</span>
        {multiple ? <ChevronsUpDownIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" /> : null}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-[13px] leading-tight whitespace-nowrap text-muted-foreground">
        <span
          aria-hidden="true"
          className={cn("size-2 shrink-0 rounded-full", isPublished ? "bg-success" : "bg-control-off")}
        />
        <span className="truncate">{isPublished ? "Carta publicada" : "Carta oculta"}</span>
      </span>
    </span>
  );

  return (
    <div className="flex items-center gap-3 rounded-md border bg-background p-3">
      {avatar}
      {multiple ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-busy={pending || undefined}
            className="-my-1.5 -ml-1.5 flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-sm py-1 pl-1.5 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring data-[state=open]:bg-muted"
          >
            {text}
            <span className="sr-only">Cambiar de local</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64" align="start" side="bottom" sideOffset={8}>
            <BusinessMenuItems businesses={businesses} currentId={currentId} pending={pending} onSelect={select} />
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        text
      )}
      <a
        href={publicUrl}
        target="_blank"
        rel="noopener"
        className="-mr-1.5 flex size-11 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <ExternalLinkIcon aria-hidden="true" className="size-4.5" />
        <span className="sr-only">Abrir la carta (se abre en una pestaña nueva)</span>
      </a>
    </div>
  );
}
