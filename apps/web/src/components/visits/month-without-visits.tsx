import { CalendarIcon, MoonStarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { MonthNav } from "@/lib/visits/view-model";

import { MonthMenu } from "./month-picker";

/**
 * Mes con 0 visitas en un local que sí ha tenido (diseño vPPum): en lugar de los bloques, una
 * tarjeta con el motivo probable y «Ver otro mes», que abre el desplegable de meses. En el mes
 * en curso el texto cambia (aún puede llegar alguna).
 */
export function MonthWithoutVisits({ nav, isCurrentMonth }: { nav: MonthNav; isCurrentMonth: boolean }) {
  return (
    <section
      aria-labelledby="visitas-mes-vacio"
      className="flex flex-col gap-4 rounded-lg border bg-card p-5 md:flex-row md:items-center md:gap-5"
    >
      <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <MoonStarIcon className="size-6" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id="visitas-mes-vacio" className="font-display text-xl leading-tight font-bold">
          {isCurrentMonth ? `${nav.label}: aún no hay visitas` : `${nav.label}: 0 visitas`}
        </h2>
        <p className="text-[15px] leading-relaxed text-muted-foreground">
          {isCurrentMonth
            ? "Nadie ha abierto la carta este mes todavía. Si estáis abiertos, revisa que la carta esté publicada y que los QR sigan en las mesas."
            : "Si cerrasteis por vacaciones, es normal. Si estabais abiertos, revisa que la carta estuviera publicada y que los QR sigan en las mesas."}
        </p>
      </div>
      {nav.months.length > 1 ? (
        <MonthMenu
          nav={nav}
          align="end"
          trigger={
            <Button variant="secondary" className="shrink-0 self-start md:self-center">
              <CalendarIcon aria-hidden="true" />
              Ver otro mes
            </Button>
          }
        />
      ) : null}
    </section>
  );
}
