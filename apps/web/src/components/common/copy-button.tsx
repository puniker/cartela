"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/** Copia un texto al portapapeles, lo confirma con un toast y lo anuncia a lectores de pantalla. */
export function CopyButton({
  value,
  label = "Copiar",
  copiedLabel = "Copiado",
  className,
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
      toast.success("Copiado al portapapeles");
    } catch {
      setStatus("error");
      toast.error("No se ha podido copiar");
    }
    window.setTimeout(() => setStatus("idle"), 2500);
  }

  // El toast de sonner ya se anuncia (región aria-live): no hace falta un role="status" propio.
  return (
    <Button variant="outline" onClick={copy} className={className}>
      {status === "copied" ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      {status === "copied" ? copiedLabel : label}
    </Button>
  );
}
