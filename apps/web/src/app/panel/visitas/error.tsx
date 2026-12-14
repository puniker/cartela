"use client";

import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";

/** Error al cargar las cifras de Visitas (la API no responde): aviso y «Reintentar». */
export default function VisitsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="flex max-w-3xl flex-col items-start gap-3">
      <h1 className="font-display text-[30px] leading-tight font-bold xl:text-[34px]">Visitas</h1>
      <StatusAlert tone="error">No hemos podido cargar las visitas de tu carta. Comprueba la conexión.</StatusAlert>
      <Button variant="outline" onClick={() => retry()}>
        Reintentar
      </Button>
    </div>
  );
}
