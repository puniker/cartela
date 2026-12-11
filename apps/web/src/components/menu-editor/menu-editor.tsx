"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { ArrowUpDownIcon, ExternalLinkIcon, EyeOffIcon, PlusIcon, UtensilsCrossedIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";

import {
  deleteCategoryAction,
  reorderCategoriesAction,
  reorderDishesAction,
  setCategoryVisibilityAction,
  setDishAvailabilityAction,
} from "@/app/panel/carta/actions";
import { toast } from "sonner";

import { AllergenList } from "@/components/allergens/allergen-badge";
import { StatusAlert } from "@/components/common/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import type { ActionResult } from "@/lib/actions";
import { formatPrice } from "@/lib/format";
import { getIncompleteLanguages } from "@/lib/i18n/translations";
import { categoryName, dishCountLabel, dishName } from "@/lib/menu-editor/labels";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import { applyOrder, moveById, moveItem, positionAnnouncement, type MoveDirection } from "@/lib/menu-editor/reorder";
import { DISH_FIELDS, missingLanguagesLabel } from "@/lib/menu-editor/translations";
import type { AllergenOption, EditorCategory, EditorDish } from "@/lib/menu-editor/types";
import { getDishImageUrl } from "@/lib/api/files";
import { cn } from "@/lib/utils";

import { AvailabilityToggle } from "./availability-toggle";
import { CategoryMenu } from "./category-menu";
import { MOBILE_ACTION_BAR } from "./editor-top-bar";
import { DragHandle, ReorderButtons, sortableRowClasses } from "./reorder-controls";
import { useDragReorder } from "./use-drag-reorder";

type OptimisticAction =
  | { type: "availability"; dishId: string; value: boolean }
  | { type: "categoryVisibility"; categoryId: string; value: boolean }
  | { type: "reorderCategories"; ids: string[] }
  | { type: "reorderDishes"; categoryId: string; ids: string[] };

function reducer(state: EditorCategory[], action: OptimisticAction): EditorCategory[] {
  switch (action.type) {
    case "availability":
      return state.map((c) => ({
        ...c,
        dishes: c.dishes.map((d) => (d.id === action.dishId ? { ...d, isAvailable: action.value } : d)),
      }));
    case "categoryVisibility":
      return state.map((c) => (c.id === action.categoryId ? { ...c, isVisible: action.value } : c));
    case "reorderCategories":
      return applyOrder(state, action.ids);
    case "reorderDishes":
      return state.map((c) => (c.id === action.categoryId ? { ...c, dishes: applyOrder(c.dishes, action.ids) } : c));
  }
}

export type MenuEditorProps = {
  businessId: string;
  publicUrl: string;
  languages: AppLanguage[];
  categories: EditorCategory[];
  /** Textos de los alérgenos (para la lista pequeña de cada plato). */
  allergens: AllergenOption[];
  notice?: string | null;
};

/** Avisos con acción (Deshacer) duran algo más; los errores no se cierran solos (§7.9). */
const UNDO_DURATION = 6000;

function showError(message: string) {
  toast.error(message, { duration: Infinity, closeButton: true });
}

/** Sección visible (para el chip activo y el botón fijo "Añadir plato"). */
function useActiveSection(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(",");
  useEffect(() => {
    const sections = key
      .split(",")
      .filter(Boolean)
      .map((id) => document.getElementById(`categoria-${id}`))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0 || typeof IntersectionObserver === "undefined") return;
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
        const first = sections.find((s) => visible.get(s.id));
        if (first) setActive(first.id.replace(/^categoria-/, ""));
      },
      { rootMargin: "-20% 0px -55% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [key]);
  return active && ids.includes(active) ? active : (ids[0] ?? null);
}

/** Editor de carta (`/panel/carta`): categorías, platos, disponibilidad y orden. */
export function MenuEditor({ businessId, publicUrl, languages, categories, allergens, notice }: MenuEditorProps) {
  const [, startTransition] = useTransition();
  const [menu, applyOptimistic] = useOptimistic(categories, reducer);
  const [sortingCategories, setSortingCategories] = useState(false);
  const [sortingDishesOf, setSortingDishesOf] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  // Foco tras mover con Subir/Bajar: se mantiene en el mismo botón del elemento movido.
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  // Se espera a que la fila esté ya en su nueva posición (el render optimista puede llegar
  // después del de la región viva) y se reintenta unas pocas veces como máximo.
  const pendingFocus = useRef<{ key: string; fallback: string; index: number; tries: number } | null>(null);
  useLayoutEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;
    const el = buttons.current.get(pending.key);
    const row = el?.closest("li");
    const rowIndex = row?.parentElement ? Array.prototype.indexOf.call(row.parentElement.children, row) : -1;
    pending.tries += 1;
    if (rowIndex !== pending.index && pending.tries < 5) return;
    pendingFocus.current = null;
    if (el && !el.disabled) el.focus();
    else buttons.current.get(pending.fallback)?.focus();
  });

  const activeCategoryId = useActiveSection(menu.map((c) => c.id));
  const activeCategory = menu.find((c) => c.id === activeCategoryId) ?? null;

  function register(scope: string, id: string) {
    return (direction: MoveDirection, el: HTMLButtonElement | null) => {
      const key = `${scope}:${id}:${direction}`;
      if (el) buttons.current.set(key, el);
      else buttons.current.delete(key);
    };
  }

  /** Aplica un cambio optimista y lo persiste; si falla, se revierte solo y se avisa. */
  function run(action: OptimisticAction, call: () => Promise<ActionResult>, onError?: () => void) {
    startTransition(async () => {
      applyOptimistic(action);
      let result: ActionResult;
      try {
        result = await call();
      } catch {
        result = { ok: false, error: SAVE_FAILED };
      }
      if (!result.ok) {
        showError(result.error || SAVE_FAILED);
        onError?.();
      }
    });
  }

  function setAvailability(dish: EditorDish, value: boolean) {
    const name = dishName(dish);
    toast.success(value ? `${name}: disponible. Vuelve a aparecer en la carta.` : `${name}: agotado. Ya no aparece en la carta.`, {
      duration: UNDO_DURATION,
      action: { label: "Deshacer", onClick: () => setAvailability({ ...dish, isAvailable: value }, !value) },
    });
    run({ type: "availability", dishId: dish.id, value }, () => setDishAvailabilityAction(businessId, dish.id, value));
  }

  function setCategoryVisibility(category: EditorCategory, value: boolean) {
    const name = categoryName(category);
    toast.success(value ? `«${name}» vuelve a verse en la carta.` : `«${name}» está oculta. No aparece en la carta.`, {
      duration: UNDO_DURATION,
      action: { label: "Deshacer", onClick: () => setCategoryVisibility({ ...category, isVisible: value }, !value) },
    });
    run({ type: "categoryVisibility", categoryId: category.id, value }, () =>
      setCategoryVisibilityAction(businessId, category.id, value),
    );
  }

  async function deleteCategory(category: EditorCategory) {
    try {
      const result = await deleteCategoryAction(businessId, category.id);
      if (result.ok) toast.success(`Categoría «${categoryName(category)}» borrada.`);
      else showError(result.error);
    } catch {
      showError(SAVE_FAILED);
    }
  }

  function commitCategoryOrder(list: EditorCategory[], movedId: string, direction?: MoveDirection) {
    const ids = list.map((c) => c.id);
    const index = ids.indexOf(movedId);
    const moved = list[index];
    if (moved) setAnnouncement(positionAnnouncement(categoryName(moved), index, ids.length));
    if (direction) {
      const other = direction === "up" ? "down" : "up";
      pendingFocus.current = { key: `cat:${movedId}:${direction}`, fallback: `cat:${movedId}:${other}`, index, tries: 0 };
    }
    run({ type: "reorderCategories", ids }, () => reorderCategoriesAction(businessId, ids));
  }

  function commitDishOrder(category: EditorCategory, list: EditorDish[], movedId: string, direction?: MoveDirection) {
    const ids = list.map((d) => d.id);
    const index = ids.indexOf(movedId);
    const moved = list[index];
    if (moved) setAnnouncement(positionAnnouncement(dishName(moved), index, ids.length));
    if (direction) {
      const other = direction === "up" ? "down" : "up";
      pendingFocus.current = { key: `dish:${movedId}:${direction}`, fallback: `dish:${movedId}:${other}`, index, tries: 0 };
    }
    run({ type: "reorderDishes", categoryId: category.id, ids }, () =>
      reorderDishesAction(businessId, category.id, ids),
    );
  }


  const canSortCategories = menu.length > 1;
  const allergenLabels = new Map(allergens.map((a) => [a.code, a.label]));

  return (
    <div className="flex flex-col gap-6 max-md:pb-[calc(4rem+env(safe-area-inset-bottom))]">
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </p>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Carta</h1>
          <p className="text-sm text-muted-foreground">
            Toca un plato para editarlo. El interruptor lo marca como agotado al momento.
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={publicUrl} target="_blank" rel="noopener">
            <ExternalLinkIcon aria-hidden="true" />
            Ver carta<span className="sr-only"> pública (se abre en una pestaña nueva)</span>
          </a>
        </Button>
      </div>

      {notice ? <StatusAlert tone="success">{notice}</StatusAlert> : null}

      {menu.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UtensilsCrossedIcon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>
              <h2>Tu carta está vacía</h2>
            </EmptyTitle>
            <EmptyDescription>Empieza creando una categoría, por ejemplo «Raciones» o «Bebidas».</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link href="/panel/carta/categorias/nueva">
                <PlusIcon aria-hidden="true" />
                Crear categoría
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : sortingCategories ? (
        <CategorySorter
          menu={menu}
          onDone={() => setSortingCategories(false)}
          register={(id) => register("cat", id)}
          onMove={(id, direction) => {
            const result = moveById(menu, id, direction);
            if (result) commitCategoryOrder(result.list, id, direction);
          }}
          onDrop={(from, to) => {
            const list = moveItem(menu, from, to);
            const moved = menu[from];
            if (moved) commitCategoryOrder(list, moved.id);
          }}
        />
      ) : (
        <>
          <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-2 bg-background/95 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:flex-row md:items-center">
            <nav aria-label="Categorías" className="min-w-0 flex-1">
              <ul className="flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {menu.map((category) => {
                  const active = category.id === activeCategoryId;
                  return (
                    <li key={category.id} className="shrink-0">
                      <a
                        href={`#categoria-${category.id}`}
                        aria-current={active ? "location" : undefined}
                        className={cn(
                          "inline-flex h-11 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium outline-none transition-colors md:h-8 md:px-3",
                          "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "bg-background text-foreground hover:bg-accent hover:text-accent-foreground",
                        )}
                      >
                        {categoryName(category)}
                        {!category.isVisible ? <span className="sr-only"> (oculta)</span> : null}
                      </a>
                    </li>
                  );
                })}
                <li className="shrink-0">
                  <Link
                    href="/panel/carta/categorias/nueva"
                    className={cn(
                      "inline-flex h-11 items-center gap-1 whitespace-nowrap rounded-full border border-dashed px-4 text-sm font-medium text-muted-foreground outline-none transition-colors md:h-8 md:px-3",
                      "hover:bg-accent hover:text-accent-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring",
                    )}
                  >
                    <PlusIcon aria-hidden="true" className="size-4" />
                    Categoría
                  </Link>
                </li>
              </ul>
            </nav>
            {canSortCategories ? (
              <Button variant="outline" size="sm" className="self-end md:self-auto" onClick={() => setSortingCategories(true)}>
                Ordenar categorías
              </Button>
            ) : null}
          </div>

          <div className="flex flex-col gap-6">
            {menu.map((category) => (
              <CategorySection
                key={category.id}
                category={category}
                languages={languages}
                allergenLabels={allergenLabels}
                sorting={sortingDishesOf === category.id}
                onSortingChange={(on) => setSortingDishesOf(on ? category.id : null)}
                onAvailability={setAvailability}
                onVisibility={(value) => setCategoryVisibility(category, value)}
                onDelete={() => deleteCategory(category)}
                register={(id) => register("dish", id)}
                onMove={(id, direction) => {
                  const result = moveById(category.dishes, id, direction);
                  if (result) commitDishOrder(category, result.list, id, direction);
                }}
                onDrop={(from, to) => {
                  const list = moveItem(category.dishes, from, to);
                  const moved = category.dishes[from];
                  if (moved) commitDishOrder(category, list, moved.id);
                }}
              />
            ))}
          </div>

          {activeCategory && sortingDishesOf === null ? (
            <div
              {...MOBILE_ACTION_BAR}
              className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur supports-[backdrop-filter]:bg-background/80 md:hidden"
            >
              <Button asChild size="lg" className="w-full">
                <Link href={`/panel/carta/platos/nuevo?categoria=${activeCategory.id}`}>
                  <PlusIcon aria-hidden="true" />
                  <span className="truncate">Añadir plato a «{categoryName(activeCategory)}»</span>
                </Link>
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

type SortProps = {
  register: (id: string) => (direction: MoveDirection, el: HTMLButtonElement | null) => void;
  onMove: (id: string, direction: MoveDirection) => void;
  onDrop: (from: number, to: number) => void;
};

const SORT_HELP = "Usa Subir y Bajar, o arrastra desde el asa. Se guarda al momento.";

/** Fila de una lista en modo ordenar: asa, nombre y Subir/Bajar. */
function SortableRow({
  name,
  index,
  total,
  state,
  handle,
  onMove,
  registerButton,
}: {
  name: string;
  index: number;
  total: number;
  state: ReturnType<ReturnType<typeof useDragReorder>["itemState"]>;
  handle: ReturnType<ReturnType<typeof useDragReorder>["handleProps"]>;
  onMove: (direction: MoveDirection) => void;
  registerButton: (direction: MoveDirection, el: HTMLButtonElement | null) => void;
}) {
  return (
    <li
      data-sortable-item
      style={state.style}
      className={cn("flex min-h-14 items-center gap-2 px-2 py-1.5 sm:px-4", sortableRowClasses(state))}
    >
      <DragHandle {...handle} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
      <ReorderButtons name={name} index={index} total={total} onMove={onMove} registerButton={registerButton} />
    </li>
  );
}

function CategorySorter({ menu, onDone, register, onMove, onDrop }: SortProps & { menu: EditorCategory[]; onDone: () => void }) {
  const { listRef, handleProps, itemState } = useDragReorder(onDrop);
  return (
    <section aria-labelledby="ordenar-categorias">
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-1">
            <h2 id="ordenar-categorias" className="font-semibold">
              Ordenar categorías
            </h2>
            <p className="text-sm text-muted-foreground">{SORT_HELP}</p>
          </div>
          <Button onClick={onDone}>Hecho</Button>
        </div>
        <ul ref={listRef} className="divide-y">
          {menu.map((category, index) => (
            <SortableRow
              key={category.id}
              name={categoryName(category)}
              index={index}
              total={menu.length}
              state={itemState(index)}
              handle={handleProps(index)}
              onMove={(direction) => onMove(category.id, direction)}
              registerButton={register(category.id)}
            />
          ))}
        </ul>
      </Card>
    </section>
  );
}

function CategorySection({
  category,
  languages,
  allergenLabels,
  sorting,
  onSortingChange,
  onAvailability,
  onVisibility,
  onDelete,
  register,
  onMove,
  onDrop,
}: SortProps & {
  category: EditorCategory;
  languages: AppLanguage[];
  allergenLabels: Map<string, string>;
  sorting: boolean;
  onSortingChange: (on: boolean) => void;
  onAvailability: (dish: EditorDish, value: boolean) => void;
  onVisibility: (value: boolean) => void;
  onDelete: () => Promise<void>;
}) {
  const name = categoryName(category);
  const headingId = `categoria-${category.id}-titulo`;
  const { listRef, handleProps, itemState } = useDragReorder(onDrop);
  const addHref = `/panel/carta/platos/nuevo?categoria=${category.id}`;

  return (
    <section id={`categoria-${category.id}`} aria-labelledby={headingId} className="scroll-mt-28">
      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex items-center gap-2 border-b py-2 pl-4 pr-2 sm:pl-6">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 py-1">
            <h2 id={headingId} className="font-semibold">
              {name}
            </h2>
            <Badge variant="secondary">{dishCountLabel(category.dishes.length)}</Badge>
            {!category.isVisible ? (
              <Badge variant="outline">
                <EyeOffIcon aria-hidden="true" />
                Oculta<span className="sr-only"> en la carta</span>
              </Badge>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {sorting ? (
              <Button size="sm" onClick={() => onSortingChange(false)}>
                Hecho
              </Button>
            ) : category.dishes.length > 1 ? (
              <Button variant="ghost" size="sm" onClick={() => onSortingChange(true)}>
                <ArrowUpDownIcon aria-hidden="true" />
                Ordenar<span className="sr-only"> los platos de {name}</span>
              </Button>
            ) : null}
            {!sorting ? <CategoryMenu category={category} onVisibility={onVisibility} onDelete={onDelete} /> : null}
          </div>
        </div>

        {category.dishes.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">Aún no hay platos en «{name}».</p>
            <Button asChild variant="outline">
              <Link href={addHref}>
                <PlusIcon aria-hidden="true" />
                Añadir plato
              </Link>
            </Button>
          </div>
        ) : sorting ? (
          <>
            <p className="border-b px-4 py-2 text-sm text-muted-foreground sm:px-6">{SORT_HELP}</p>
            <ul ref={listRef} className="divide-y">
              {category.dishes.map((dish, index) => (
                <SortableRow
                  key={dish.id}
                  name={dishName(dish)}
                  index={index}
                  total={category.dishes.length}
                  state={itemState(index)}
                  handle={handleProps(index)}
                  onMove={(direction) => onMove(dish.id, direction)}
                  registerButton={register(dish.id)}
                />
              ))}
            </ul>
          </>
        ) : (
          <ul className="divide-y">
            {category.dishes.map((dish) => (
              <DishRow
                key={dish.id}
                dish={dish}
                languages={languages}
                allergenLabels={allergenLabels}
                onAvailability={onAvailability}
              />
            ))}
          </ul>
        )}

        {category.dishes.length > 0 && !sorting ? (
          <div className="border-t px-2 py-1 max-md:hidden">
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
              <Link href={addHref}>
                <PlusIcon aria-hidden="true" />
                Añadir plato<span className="sr-only"> a {name}</span>
              </Link>
            </Button>
          </div>
        ) : null}
      </Card>
    </section>
  );
}

function DishRow({
  dish,
  languages,
  allergenLabels,
  onAvailability,
}: {
  dish: EditorDish;
  languages: AppLanguage[];
  allergenLabels: Map<string, string>;
  onAvailability: (dish: EditorDish, value: boolean) => void;
}) {
  const name = dishName(dish);
  const price = formatPrice(dish.price) ?? "Según mercado";
  const missing = getIncompleteLanguages(dish.translations, languages, DISH_FIELDS).length;
  const imageUrl = getDishImageUrl(dish.imagePath);
  const allergenItems = dish.allergens.map((code) => ({ code, label: allergenLabels.get(code) ?? code }));

  return (
    <li
      id={`plato-${dish.id}`}
      className={cn(
        // El enlace se extiende a toda la fila (after:inset-0); el Switch queda por encima.
        "relative flex min-h-16 scroll-mt-28 items-center gap-3 py-2 pl-4 pr-2 transition-colors hover:bg-muted/50 sm:pl-6",
        !dish.isAvailable && "bg-muted/40",
      )}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt=""
          width={48}
          height={48}
          sizes="48px"
          className={cn("size-12 shrink-0 rounded-md border bg-muted object-cover", !dish.isAvailable && "opacity-60")}
        />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          href={`/panel/carta/platos/${dish.id}`}
          className={cn(
            "line-clamp-2 text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-[inherit]",
            "focus-visible:after:ring-[3px] focus-visible:after:ring-ring focus-visible:after:ring-inset",
            !dish.isAvailable && "text-muted-foreground",
          )}
        >
          <span className="sr-only">Editar </span>
          {name}
        </Link>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span className="tabular-nums">{price}</span>
          {missing > 0 ? (
            <Badge variant="outline">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-warning" />
              {missingLanguagesLabel(missing)}
            </Badge>
          ) : null}
        </div>
        <AllergenList
          items={allergenItems}
          label={`Alérgenos de ${name}`}
          className="gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground"
          iconClassName="size-3.5 shrink-0"
        />
      </div>
      <AvailabilityToggle checked={dish.isAvailable} dishName={name} onChange={(value) => onAvailability(dish, value)} />
    </li>
  );
}
