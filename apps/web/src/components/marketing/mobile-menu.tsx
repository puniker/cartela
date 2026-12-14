"use client";

import { MenuIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { SIGNUP_HREF, type MarketingLink } from "./links";

/**
 * Menú de secciones de la cabecera pública por debajo de 1280 px (botón «Menú» de 44 px del
 * diseño móvil). Disclosure sin Radix: botón con `aria-expanded` y panel desplegable bajo la
 * cabecera. Se cierra con Escape (devuelve el foco al botón), al pulsar fuera o al elegir un enlace.
 */
export function MobileMenu({ links }: { links: readonly MarketingLink[] }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="xl:hidden">
      <Button
        ref={buttonRef}
        type="button"
        variant="neutral"
        size="icon"
        aria-label="Menú"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <XIcon aria-hidden="true" /> : <MenuIcon aria-hidden="true" />}
      </Button>
      <nav
        id={panelId}
        aria-label="Secciones"
        hidden={!open}
        className="absolute inset-x-0 top-full z-40 border-y bg-card shadow-toast"
      >
        <ul className="mx-auto flex w-full max-w-[1440px] flex-col px-5 py-2 md:px-8">
          {links.map((link) => (
            <li key={link.href} className="border-b last:border-b-0">
              <Link
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center rounded-sm text-base font-semibold text-foreground hover:text-primary"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mx-auto w-full max-w-[1440px] px-5 pb-5 sm:hidden md:px-8">
          <Button asChild className="w-full">
            <Link href={SIGNUP_HREF} onClick={() => setOpen(false)}>
              Crear mi carta gratis
            </Link>
          </Button>
        </div>
      </nav>
    </div>
  );
}
