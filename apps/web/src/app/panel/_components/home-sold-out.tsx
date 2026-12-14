"use client";

import { CircleSlashIcon, RotateCcwIcon } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { setDailyResetAction } from "@/app/panel/carta/actions";
import { DishThumb } from "@/components/menu-editor/dish-thumb";
import { SearchField } from "@/components/menu-editor/search-field";
import { showError, useMenuState } from "@/components/menu-editor/use-menu-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { categoryName, dishName, resultCountLabel, soldOutCountLabel } from "@/lib/menu-editor/labels";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import { countSoldOut, searchMenuDishes, soldOutDishes } from "@/lib/menu-editor/sold-out";
import { capitalize, formatSoldOutSince } from "@/lib/menu-editor/time";
import type { EditorCategory, EditorDish } from "@/lib/menu-editor/types";
import { cn } from "@/lib/utils";

/**
 * «¿Se ha acabado algo?» de Inicio (diseño dipJ4 / CsGdd, spec rediseno-v4 D4): buscador para
 * marcar un plato como agotado, «Agotados ahora» con la hora y «Ya hay», y el interruptor del
 * reinicio diario (`daily_reset_enabled`). En móvil es el bloque principal de la pantalla, sin
 * tarjeta.
 */
export function HomeSoldOut({
  businessId,
  categories,
  dailyResetEnabled,
  now,
}: {
  businessId: string;
  categories: EditorCategory[];
  dailyResetEnabled: boolean;
  /** ISO del servidor: servidor y cliente formatean las horas igual. */
  now: string;
}) {
  const { menu, setAvailability } = useMenuState(businessId, categories);
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const resultsId = useId();
  const nowDate = new Date(now);

  const soldOut = soldOutDishes<EditorDish, EditorCategory>(menu);
  const results = searchMenuDishes<EditorDish, EditorCategory>(menu, query);
  const searching = query.trim() !== "";
  const total = countSoldOut(menu.flatMap((c) => c.dishes));

  function backInStock(dish: EditorDish) {
    setAvailability(dish, true);
    // La fila desaparece de «Agotados ahora»: el foco pasa a la lista.
    if (!searching) requestAnimationFrame(() => listRef.current?.focus());
  }

  return (
    <section
      aria-labelledby={titleId}
      className="flex min-w-0 flex-col gap-4 md:gap-[18px] md:rounded-lg md:border md:bg-card md:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="font-display text-[30px] leading-tight font-bold md:text-2xl">
          ¿Se ha acabado algo?
        </h2>
        {total > 0 ? (
          <Badge variant="sold-out" className="max-md:hidden">
            <CircleSlashIcon aria-hidden="true" />
            {soldOutCountLabel(total)}
          </Badge>
        ) : null}
      </div>

      <SearchField
        value={query}
        onChange={setQuery}
        label="Buscar un plato para marcarlo como agotado"
        placeholder="Busca un plato: pulpo, croquetas…"
        controls={resultsId}
        inputClassName="h-14 bg-card text-[17px] md:bg-background"
      />

      <div id={resultsId} className="flex flex-col gap-2">
        {searching ? (
          <>
            <p aria-live="polite" className="text-[13px] font-bold text-muted-foreground">
              {resultCountLabel(results.length)}
            </p>
            {results.length === 0 ? (
              <p className="text-[15px] text-muted-foreground">Prueba con otra palabra del nombre del plato.</p>
            ) : (
              <ul className="flex flex-col gap-2 md:gap-0">
                {results.map(({ dish, category }) => (
                  <SoldOutRow
                    key={dish.id}
                    dish={dish}
                    meta={
                      dish.isAvailable
                        ? `${categoryName(category)} · disponible`
                        : `${categoryName(category)} · agotado ${formatSoldOutSince(dish.soldOutAt, nowDate) ?? ""}`.trim()
                    }
                    action={
                      dish.isAvailable ? (
                        <Button variant="secondary" onClick={() => setAvailability(dish, false)}>
                          <CircleSlashIcon aria-hidden="true" />
                          Se ha acabado<span className="sr-only">: {dishName(dish)}</span>
                        </Button>
                      ) : (
                        <Button variant="secondary" onClick={() => setAvailability(dish, true)}>
                          <RotateCcwIcon aria-hidden="true" />
                          Ya hay<span className="sr-only">: {dishName(dish)}</span>
                        </Button>
                      )
                    }
                  />
                ))}
              </ul>
            )}
          </>
        ) : (
          <div ref={listRef} tabIndex={-1} className="flex flex-col gap-2 outline-none md:gap-1">
            <h3 className="text-xs font-bold tracking-[0.4px] text-muted-foreground uppercase">
              Agotados ahora<span className="md:hidden"> · {total}</span>
            </h3>
            {soldOut.length === 0 ? (
              <p className="py-2 text-[15px] text-muted-foreground">
                Nada agotado. Si se acaba algo, búscalo arriba y márcalo: deja de salir en la carta al momento.
              </p>
            ) : (
              <ul className="flex flex-col gap-2 md:gap-0">
                {soldOut.map(({ dish, category }) => {
                  const since = formatSoldOutSince(dish.soldOutAt, nowDate);
                  return (
                    <SoldOutRow
                      key={dish.id}
                      dish={dish}
                      meta={
                        <>
                          <span className="md:hidden">{since ? capitalize(since) : "Agotado"}</span>
                          <span className="max-md:hidden">
                            {categoryName(category)} · agotado{since ? ` ${since}` : ""}
                          </span>
                        </>
                      }
                      action={
                        <Button variant="secondary" onClick={() => backInStock(dish)}>
                          <RotateCcwIcon aria-hidden="true" />
                          Ya hay<span className="sr-only">: {dishName(dish)}</span>
                        </Button>
                      }
                    />
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      <DailyResetToggle businessId={businessId} initial={dailyResetEnabled} />
    </section>
  );
}

function SoldOutRow({ dish, meta, action }: { dish: EditorDish; meta: ReactNode; action: ReactNode }) {
  return (
    <li
      className={cn(
        "flex items-center gap-3.5 rounded-lg border bg-card p-3",
        "md:rounded-none md:border-x-0 md:border-t-0 md:bg-transparent md:px-0 md:py-3",
      )}
    >
      <DishThumb imagePath={dish.imagePath} size={48} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-base font-bold">{dishName(dish)}</span>
        <span className="text-[13px] text-muted-foreground">{meta}</span>
      </div>
      {action}
    </li>
  );
}

function DailyResetToggle({ businessId, initial }: { businessId: string; initial: boolean }) {
  const id = useId();
  const [enabled, setEnabled] = useState(initial);
  const [pending, setPending] = useState(false);

  async function change(next: boolean) {
    setEnabled(next);
    setPending(true);
    try {
      const result = await setDailyResetAction(businessId, next);
      if (!result.ok) {
        setEnabled(!next);
        showError(result.error);
        return;
      }
      toast.success(
        next
          ? "Hecho: cada mañana a las 6:00 se vuelve a poner todo disponible."
          : "Ya no se vuelve a poner todo disponible por la mañana.",
      );
    } catch {
      setEnabled(!next);
      showError(SAVE_FAILED);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center gap-3 pt-1">
      <Switch id={id} checked={enabled} disabled={pending} onCheckedChange={change} />
      <Label htmlFor={id} className="min-w-0 flex-1 cursor-pointer text-[15px] leading-snug font-normal">
        Volver a poner todo disponible cada mañana a las 6:00
      </Label>
    </div>
  );
}
