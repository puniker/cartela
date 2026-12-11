import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de `/panel/qr`: cabecera, dirección de la carta y editor. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando el código QR" className="flex max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <Card className="gap-4 px-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-full max-w-md" />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Skeleton className="h-11 flex-1 md:h-9" />
          <Skeleton className="h-11 w-36 md:h-9" />
        </div>
      </Card>
      <Card className="gap-4 px-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-[480px] w-full" />
      </Card>
    </div>
  );
}
