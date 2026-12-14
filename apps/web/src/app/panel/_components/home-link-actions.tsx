"use client";

import { CheckIcon, CopyIcon, Share2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

async function copyToClipboard(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("Enlace copiado. Ya puedes pegarlo donde quieras.");
    return true;
  } catch {
    toast.error("No se ha podido copiar el enlace.");
    return false;
  }
}

/**
 * «Copiar enlace» de la tarjeta «Tu carta»: como enlace (`variant="link"`, escritorio) o como
 * botón de icono (móvil). El toast de sonner ya se anuncia a los lectores de pantalla.
 */
export function CopyLinkButton({ value, iconOnly = false, className }: { value: string; iconOnly?: boolean; className?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (await copyToClipboard(value)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  }

  const Icon = copied ? CheckIcon : CopyIcon;
  if (iconOnly) {
    return (
      <Button variant="neutral" size="icon" aria-label="Copiar el enlace de la carta" onClick={copy} className={className}>
        <Icon aria-hidden="true" />
      </Button>
    );
  }
  return (
    <Button
      variant="ghost"
      onClick={copy}
      className={cn("h-11 justify-start gap-1.5 px-2 text-[15px] [&_svg:not([class*='size-'])]:size-4", className)}
    >
      <Icon aria-hidden="true" />
      {copied ? "Copiado" : "Copiar enlace"}
    </Button>
  );
}

/**
 * Compartir la carta con la hoja del sistema (`navigator.share`, móviles); si el navegador no
 * la tiene, copia el enlace.
 */
export function ShareLinkButton({ value, title, className }: { value: string; title: string; className?: string }) {
  async function share() {
    if (typeof navigator.share !== "function") {
      await copyToClipboard(value);
      return;
    }
    try {
      await navigator.share({ title, url: value });
    } catch {
      // Cancelado por el usuario: no hay nada que avisar.
    }
  }

  return (
    <Button variant="neutral" size="icon" aria-label="Compartir el enlace de la carta" onClick={share} className={className}>
      <Share2Icon aria-hidden="true" />
    </Button>
  );
}
