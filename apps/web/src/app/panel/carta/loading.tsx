import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto de la Carta (sin spinner a pantalla completa). */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando la carta" className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-4 w-64 max-w-full max-md:hidden" />
        </div>
        <Skeleton className="h-12 w-36 max-md:hidden" />
      </div>
      <Skeleton className="h-11 w-60" />
      <div className="flex gap-2">
        <Skeleton className="h-12 w-90 max-md:hidden" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-11 w-24 rounded-full" />
        ))}
      </div>
      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[300px_minmax(0,1fr)] xl:gap-6">
        <Skeleton className="h-80 rounded-lg max-xl:hidden" />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-9 w-48" />
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-3 rounded-[14px] border bg-card p-3">
              <Skeleton className="size-14 rounded-xl" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-8 w-13 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
