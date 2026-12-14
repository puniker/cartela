"use client";

import { CalendarIcon, CheckIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { visitsMonthHref } from "@/lib/visits/routes";
import type { MonthNav } from "@/lib/visits/view-model";
import { cn } from "@/lib/utils";

/*
 * Selector de mes de Visitas (diseño GzYsO «Selector de mes»: ‹ Diciembre 2026 ▾ ›). Navega con
 * enlaces a `?mes=YYYY-MM` (el mes en curso, sin parámetro): funciona sin JS salvo el
 * desplegable. «‹» se desactiva en el mes de alta y «›» en el mes en curso.
 */

function ArrowLink({ month, nav, direction }: { month: string | null; nav: MonthNav; direction: "previous" | "next" }) {
  const Icon = direction === "previous" ? ChevronLeftIcon : ChevronRightIcon;
  const text = direction === "previous" ? "Mes anterior" : "Mes siguiente";
  if (!month) {
    return (
      <Button variant="ghost" size="icon" disabled aria-label={text} className="text-foreground">
        <Icon aria-hidden="true" />
      </Button>
    );
  }
  const label = nav.months.find((m) => m.key === month)?.label ?? month;
  return (
    <Button asChild variant="ghost" size="icon" className="text-foreground hover:text-foreground">
      <Link href={visitsMonthHref(month, nav.months[0]?.key ?? month)} aria-label={`${text}: ${label.toLowerCase()}`}>
        <Icon aria-hidden="true" />
      </Link>
    </Button>
  );
}

/** Desplegable con los meses que se pueden ver; `trigger` es el botón que lo abre. */
export function MonthMenu({ nav, trigger, align = "center" }: { nav: MonthNav; trigger: ReactNode; align?: "center" | "end" }) {
  const current = nav.months[0]?.key ?? nav.month;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="max-h-80 min-w-52">
        {nav.months.map((month) => (
          <DropdownMenuItem key={month.key} asChild>
            <Link href={visitsMonthHref(month.key, current)} aria-current={month.key === nav.month ? "page" : undefined}>
              <CheckIcon aria-hidden="true" className={cn("text-primary", month.key !== nav.month && "invisible")} />
              {month.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MonthPicker({ nav, disabled = false, className }: { nav: MonthNav; disabled?: boolean; className?: string }) {
  if (disabled) {
    // Sin visitas todavía (jEmgK): solo el mes, sin navegación.
    return (
      <p className={cn("flex h-[52px] items-center justify-center gap-2 rounded-md border bg-card px-4 font-bold text-muted-foreground", className)}>
        <CalendarIcon aria-hidden="true" className="size-[18px]" />
        {nav.label}
      </p>
    );
  }
  return (
    <nav aria-label="Mes de las estadísticas" className={cn("flex items-center gap-1 rounded-md border bg-card p-1", className)}>
      <ArrowLink month={nav.previous} nav={nav} direction="previous" />
      <MonthMenu
        nav={nav}
        trigger={
          <Button variant="ghost" className="h-11 flex-1 gap-2 px-2 text-foreground hover:text-foreground md:px-3">
            <CalendarIcon aria-hidden="true" className="max-md:hidden" />
            {nav.label}
            <ChevronDownIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            <span className="sr-only"> (elegir otro mes)</span>
          </Button>
        }
      />
      <ArrowLink month={nav.next} nav={nav} direction="next" />
    </nav>
  );
}
