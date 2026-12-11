"use client";

import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";

export default function LanguagesError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="flex max-w-3xl flex-col items-start gap-3">
      <StatusAlert tone="error">No hemos podido cargar los idiomas de la carta. Comprueba la conexión.</StatusAlert>
      <Button variant="outline" onClick={() => retry()}>
        Reintentar
      </Button>
    </div>
  );
}
