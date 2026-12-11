"use client";

import { RotateCwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** «Recargar» del error de carga del diseño del QR: vuelve a pedir la página al servidor. */
export function QrReloadButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="self-start"
      aria-busy={pending || undefined}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? <Spinner aria-hidden="true" role={undefined} aria-label={undefined} /> : <RotateCwIcon aria-hidden="true" />}
      Recargar
    </Button>
  );
}
