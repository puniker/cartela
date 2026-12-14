"use client";

import { RotateCwIcon } from "lucide-react";

import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";

export default function MenuLanguagesError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <StatusAlert tone="error" title="No hemos podido cargar los idiomas de la carta">
        Comprueba la conexión e inténtalo otra vez.
      </StatusAlert>
      <Button variant="secondary" onClick={() => retry()}>
        <RotateCwIcon aria-hidden="true" />
        Reintentar
      </Button>
    </div>
  );
}
