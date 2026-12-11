import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto del editor de carta (sin spinner a pantalla completa). */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Cargando la carta" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-11 w-32 md:h-9" />
      </div>
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-11 w-24 rounded-full md:h-8" />
        ))}
      </div>
      {[0, 1].map((section) => (
        <Card key={section} className="gap-0 overflow-hidden py-0">
          <div className="flex items-center gap-2 border-b px-4 py-4 sm:px-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="divide-y">
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex min-h-16 items-center gap-3 px-4 py-3 sm:px-6">
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-5 w-8 rounded-full" />
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
