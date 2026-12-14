import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de `/panel/qr`: cabecera, barra de la dirección, «Personalizar» y vista previa. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando el QR y los carteles" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>
      <Skeleton className="h-16 w-full rounded-lg" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-6">
        <Skeleton className="h-[34rem] rounded-lg lg:order-2" />
        <Skeleton className="h-[34rem] rounded-lg lg:order-1" />
      </div>
    </div>
  );
}
