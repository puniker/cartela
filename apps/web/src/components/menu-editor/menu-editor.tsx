"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { ArrowUpDownIcon, CameraIcon, CheckIcon, EyeIcon, EyeOffIcon, PencilIcon, PlusIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  deleteCategoryAction,
  reorderCategoriesAction,
  reorderDishesAction,
  setCategoryVisibilityAction,
} from "@/app/panel/carta/actions";
import { PageHeader } from "@/app/panel/_components/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { MenuTabs } from "@/components/common/menu-tabs";
import { StatusAlert } from "@/components/common/status-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CUSTOMER_PREVIEW_PATH } from "@/lib/design/customer-preview";
import { countByFilter, filterDishes, isFiltering, type DishFilter } from "@/lib/menu-editor/filters";
import {
  categoryName,
  categoryStatsLabel,
  dishName,
  menuSummaryLabel,
  resultCountLabel,
} from "@/lib/menu-editor/labels";
import { SAVE_FAILED } from "@/lib/menu-editor/messages";
import { moveById, moveItem, positionAnnouncement, type MoveDirection } from "@/lib/menu-editor/reorder";
import { categoryHref, MENU_LANGUAGES_PATH, MENU_PATH, newDishHref } from "@/lib/menu-editor/routes";
import { countSoldOut } from "@/lib/menu-editor/sold-out";
import type { AllergenOption, EditorCategory, EditorDish } from "@/lib/menu-editor/types";
import { cn } from "@/lib/utils";

import { CategoryDialog } from "./category-dialog";
import { CategoryMenu } from "./category-menu";
import { DishRow } from "./dish-row";
import { ImportDialog } from "./import-dialog";
import { chipClasses, chipCountClasses, FilterChips } from "./filter-chips";
import { DragHandle, sortableRowClasses } from "./reorder-controls";
import { SearchField } from "./search-field";
import { useDragReorder } from "./use-drag-reorder";
import { showError, useMenuState, UNDO_DURATION } from "./use-menu-state";

export type MenuEditorProps = {
  businessId: string;
  /** Idiomas activos (con el castellano), en orden canónico. */
  languages: AppLanguage[];
  categories: EditorCategory[];
  /** Textos de los alérgenos (nombre accesible de los iconos de cada fila). */
  allergens: AllergenOption[];
  /** Traducciones pendientes («9 sin traducir» de la pestaña Idiomas). */
  untranslatedCount: number;
  notice?: string | null;
  /** Categoría elegida al entrar (`?categoria=`). */
  initialCategoryId?: string | null;
  /** «Importar desde foto» (permiso `menu:import`: solo admin). Con `false` no se pinta nada. */
  canImport?: boolean;
};

type DialogState = { categoryId: string | null } | null;

/**
 * Carta · Platos (`/panel/carta`, diseños doPdN, tlCmR, ZvM6w, h07UDy y Z5uGki): cabecera con
 * contadores, pestañas Platos/Idiomas, buscador y filtros (en el cliente, D12), categorías
 * (lista con arrastre desde 1280 px; píldoras por debajo) y los platos de la categoría elegida
 * con su interruptor Disponible/Agotado. Todo cambio va por server action con estado optimista.
 */
export function MenuEditor({
  businessId,
  languages,
  categories,
  allergens,
  untranslatedCount,
  notice,
  initialCategoryId,
  canImport = false,
}: MenuEditorProps) {
  const { menu, run, setAvailability } = useMenuState(businessId, categories);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<DishFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(initialCategoryId ?? null);
  const [sorting, setSorting] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // Foco tras mover con Subir/Bajar: se mantiene en el mismo botón del elemento movido (se
  // espera a que la fila esté ya en su nueva posición; unos pocos intentos como máximo).
  const buttons = useRef(new Map<string, HTMLButtonElement>());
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

  const selected = menu.find((c) => c.id === selectedId) ?? menu[0] ?? null;
  const allDishes = menu.flatMap((c) => c.dishes);
  const counts = countByFilter(allDishes, languages);
  const filtering = isFiltering(query, filter);
  const results = filtering
    ? menu.flatMap((category) =>
        filterDishes(category.dishes, { query, filter, languages }).map((dish) => ({ dish, category })),
      )
    : [];
  const allergenLabels = new Map(allergens.map((a) => [a.code, a.label]));
  const dialogCategory = dialog?.categoryId ? (menu.find((c) => c.id === dialog.categoryId) ?? null) : null;

  function selectCategory(id: string) {
    setSelectedId(id);
    setQuery("");
    setFilter("all");
    setSorting(false);
    window.history.replaceState(null, "", categoryHref(id));
  }

  function closeSearch() {
    setSearchOpen(false);
    setQuery("");
    setFilter("all");
  }

  function registerButton(scope: string, id: string) {
    return (direction: MoveDirection, el: HTMLButtonElement | null) => {
      const key = `${scope}:${id}:${direction}`;
      if (el) buttons.current.set(key, el);
      else buttons.current.delete(key);
    };
  }

  function commitCategoryOrder(list: EditorCategory[], movedId: string) {
    const ids = list.map((c) => c.id);
    const index = ids.indexOf(movedId);
    const moved = list[index];
    if (moved) setAnnouncement(positionAnnouncement(categoryName(moved), index, ids.length));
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
    run({ type: "reorderDishes", categoryId: category.id, ids }, () => reorderDishesAction(businessId, category.id, ids));
  }

  function setCategoryVisibility(category: EditorCategory, value: boolean) {
    const name = categoryName(category);
    toast.success(value ? `«${name}» vuelve a salir en la carta.` : `«${name}» está oculta: no sale en la carta.`, {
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

  const header = (
    <PageHeader
      className="max-md:flex-row max-md:items-center max-md:justify-between"
      title="Carta"
      description={
        <span className="max-md:hidden">
          {menu.length === 0
            ? "Aún no hay nada. Tus clientes verán «Carta en preparación»."
            : menuSummaryLabel(menu.length, allDishes.length)}
        </span>
      }
      actions={
        <>
          {canImport ? (
            <Button
              variant="neutral"
              size="icon"
              className="md:hidden"
              aria-label="Importar desde foto"
              onClick={() => setImportOpen(true)}
            >
              <CameraIcon aria-hidden="true" />
            </Button>
          ) : null}
          {menu.length > 0 ? (
            <>
              <Button
                variant="neutral"
                size="icon"
                className="md:hidden"
                aria-label="Buscar y filtrar platos"
                aria-expanded={searchOpen}
                onClick={() => {
                  if (searchOpen) closeSearch();
                  else {
                    setSearchOpen(true);
                    setSorting(false);
                    requestAnimationFrame(() => searchRef.current?.focus());
                  }
                }}
              >
                <SearchIcon aria-hidden="true" />
              </Button>
              <Button
                variant={sorting ? "default" : "neutral"}
                size="icon"
                className="md:hidden"
                aria-label="Ordenar los platos"
                aria-pressed={sorting}
                disabled={!selected || selected.dishes.length < 2}
                onClick={() => {
                  closeSearch();
                  setSorting((v) => !v);
                }}
              >
                <ArrowUpDownIcon aria-hidden="true" />
              </Button>
            </>
          ) : null}
          {canImport ? (
            <Button variant="secondary" className="max-md:hidden" onClick={() => setImportOpen(true)}>
              <CameraIcon aria-hidden="true" />
              Importar desde foto
            </Button>
          ) : null}
          <Button asChild variant="secondary" className="max-md:hidden">
            <Link href={CUSTOMER_PREVIEW_PATH}>
              <EyeIcon aria-hidden="true" />
              Ver carta<span className="sr-only"> como cliente</span>
            </Link>
          </Button>
          {selected ? (
            <Button asChild className="max-md:hidden">
              <Link href={newDishHref(selected.id)}>
                <PlusIcon aria-hidden="true" />
                Añadir plato
              </Link>
            </Button>
          ) : null}
        </>
      }
    />
  );

  const tabs = (
    <MenuTabs
      active="dishes"
      dishesHref={MENU_PATH}
      languagesHref={MENU_LANGUAGES_PATH}
      dishCount={allDishes.length}
      untranslatedCount={untranslatedCount}
    />
  );

  const categoryDialog = (
    <CategoryDialog
      businessId={businessId}
      languages={languages}
      category={dialogCategory}
      open={dialog !== null}
      onOpenChange={(open) => {
        if (!open) setDialog(null);
      }}
      onSaved={(id) => {
        if (!dialog?.categoryId) selectCategory(id);
      }}
    />
  );

  const importDialog = canImport ? (
    <ImportDialog
      businessId={businessId}
      open={importOpen}
      onOpenChange={setImportOpen}
      allergens={allergens}
      enabledLanguages={languages}
      currentCounts={{ categories: menu.length, dishes: allDishes.length }}
      onImported={() => {
        setSelectedId(null);
        window.history.replaceState(null, "", MENU_PATH);
      }}
    />
  ) : null;

  if (menu.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {notice ? <StatusAlert tone="success">{notice}</StatusAlert> : null}
        {tabs}
        <EmptyMenu
          onCreate={() => setDialog({ categoryId: null })}
          onImport={canImport ? () => setImportOpen(true) : undefined}
        />
        {categoryDialog}
        {importDialog}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </p>
      {header}
      {notice ? <StatusAlert tone="success">{notice}</StatusAlert> : null}
      {tabs}

      {/* Buscador y filtros: siempre desde 768 px; en móvil, al pulsar la lupa (diseño h07UDy). */}
      <div className={cn("flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center", !searchOpen && "max-md:hidden")}>
        <div className="flex items-center gap-2">
          <SearchField
            ref={searchRef}
            value={query}
            onChange={setQuery}
            label="Buscar en la carta"
            placeholder="Buscar en la carta"
            className="min-w-0 flex-1 md:w-90 md:flex-none"
          />
          <Button variant="ghost" className="px-3 md:hidden" onClick={closeSearch}>
            Cancelar
          </Button>
        </div>
        <FilterChips value={filter} counts={counts} onChange={setFilter} />
      </div>

      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[300px_minmax(0,1fr)] xl:items-start xl:gap-6">
        <CategoryList
          menu={menu}
          selectedId={filtering ? null : (selected?.id ?? null)}
          onSelect={selectCategory}
          onCreate={() => setDialog({ categoryId: null })}
          onDrop={(from, to) => {
            const moved = menu[from];
            if (moved) commitCategoryOrder(moveItem(menu, from, to), moved.id);
          }}
        />
        <CategoryChips
          menu={menu}
          selectedId={filtering ? null : (selected?.id ?? null)}
          onSelect={selectCategory}
          onCreate={() => setDialog({ categoryId: null })}
          className={cn((sorting || searchOpen) && "max-md:hidden")}
        />

        <div className="flex min-w-0 flex-col gap-3">
          {filtering ? (
            <section aria-labelledby="carta-resultados" className="flex flex-col gap-3">
              <h2 id="carta-resultados" aria-live="polite" className="text-[13px] font-bold text-muted-foreground">
                {resultCountLabel(results.length)}
              </h2>
              {results.length === 0 ? (
                <p className="rounded-[14px] border border-dashed bg-card p-6 text-center text-[15px] text-muted-foreground">
                  Ningún plato cumple la búsqueda. Prueba con otra palabra u otro filtro.
                </p>
              ) : (
                <ul className="flex flex-col gap-3 md:max-xl:grid md:max-xl:grid-cols-2">
                  {results.map(({ dish, category }) => (
                    <DishRow
                      key={dish.id}
                      dish={dish}
                      languages={languages}
                      allergenLabels={allergenLabels}
                      categoryLabel={categoryName(category)}
                      onAvailability={setAvailability}
                    />
                  ))}
                </ul>
              )}
            </section>
          ) : selected ? (
            <CategoryPanel
              key={selected.id}
              category={selected}
              index={menu.indexOf(selected)}
              total={menu.length}
              languages={languages}
              allergenLabels={allergenLabels}
              sorting={sorting}
              onSortingChange={setSorting}
              onAvailability={setAvailability}
              onEdit={() => setDialog({ categoryId: selected.id })}
              onMoveCategory={(direction) => {
                const result = moveById(menu, selected.id, direction);
                if (result) commitCategoryOrder(result.list, selected.id);
              }}
              onVisibility={(value) => setCategoryVisibility(selected, value)}
              onDelete={() => deleteCategory(selected)}
              registerButton={(id) => registerButton("dish", id)}
              onMoveDish={(id, direction) => {
                const result = moveById(selected.dishes, id, direction);
                if (result) commitDishOrder(selected, result.list, id, direction);
              }}
              onDropDish={(from, to) => {
                const moved = selected.dishes[from];
                if (moved) commitDishOrder(selected, moveItem(selected.dishes, from, to), moved.id);
              }}
            />
          ) : null}
        </div>
      </div>

      {selected && !sorting && !searchOpen ? (
        <Button
          asChild
          size="lg"
          className="fixed right-4 bottom-[calc(var(--panel-tab-bar,0px)+1rem)] z-30 rounded-full shadow-toast md:hidden"
        >
          <Link href={newDishHref(selected.id)}>
            <PlusIcon aria-hidden="true" />
            Añadir plato
          </Link>
        </Button>
      ) : null}

      {categoryDialog}
      {importDialog}
    </div>
  );
}

/** Carta vacía (diseño tlCmR): estado vacío y los tres pasos. */
function EmptyMenu({ onCreate, onImport }: { onCreate: () => void; onImport?: (() => void) | undefined }) {
  const steps = [
    { title: "Crea categorías", text: "Pintxos, Raciones, Bebidas…" },
    { title: "Añade platos", text: "Nombre, precio y alérgenos. La foto, si quieres." },
    { title: "Traduce", text: "Cuando tengas un rato, idioma a idioma." },
  ];
  return (
    <div className="flex flex-col items-center gap-6 py-4 md:py-10">
      <EmptyState
        className="w-full max-w-140"
        title="Tu carta está en blanco"
        description="Empieza por una categoría, por ejemplo «Pintxos» o «Bebidas», y añade sus platos. En 10 minutos tienes la carta lista."
        actions={
          <>
            <Button onClick={onCreate}>
              <PlusIcon aria-hidden="true" />
              Crear la primera categoría
            </Button>
            {onImport ? (
              <Button variant="secondary" onClick={onImport}>
                <CameraIcon aria-hidden="true" />
                Importar desde foto
              </Button>
            ) : null}
          </>
        }
      />
      <ol className="grid w-full max-w-190 gap-3 md:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.title} className="flex items-start gap-3 rounded-md border bg-card p-4">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-accent text-[15px] font-bold text-on-brand-accent"
            >
              {i + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-bold">{step.title}</span>
              <span className="text-[13px] text-muted-foreground">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Lista de categorías (≥ 1280 px): elegir, arrastrar para ordenar y «Nueva categoría». */
function CategoryList({
  menu,
  selectedId,
  onSelect,
  onCreate,
  onDrop,
}: {
  menu: EditorCategory[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDrop: (from: number, to: number) => void;
}) {
  const { listRef, handleProps, itemState } = useDragReorder(onDrop);
  return (
    <nav aria-labelledby="carta-categorias" className="flex flex-col gap-1 rounded-lg border bg-card p-3 max-xl:hidden">
      <div className="flex items-baseline justify-between gap-2 px-2 pt-2 pb-3">
        <h2 id="carta-categorias" className="text-[13px] font-bold text-muted-foreground">
          Categorías
        </h2>
        {menu.length > 1 ? (
          <span className="text-xs text-muted-foreground">
            Arrastra para ordenar<span className="sr-only"> o usa «Más opciones» de cada categoría</span>
          </span>
        ) : null}
      </div>
      <ul ref={listRef} className="flex flex-col gap-1">
        {menu.map((category, index) => {
          const active = category.id === selectedId;
          const soldOut = countSoldOut(category.dishes);
          const state = itemState(index);
          return (
            <li
              key={category.id}
              data-sortable-item
              style={state.style}
              className={cn(
                "flex h-12 items-center gap-1 rounded-md pr-1 pl-1",
                active ? "bg-primary-soft text-on-primary-soft" : "text-foreground",
                sortableRowClasses(state),
              )}
            >
              {menu.length > 1 ? <DragHandle {...handleProps(index)} className="h-11 w-6" /> : null}
              <button
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onSelect(category.id)}
                className={cn(
                  "flex h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm px-1.5 text-left text-[15px] outline-none hover:underline",
                  "focus-visible:ring-[3px] focus-visible:ring-ring",
                  active ? "font-bold" : "font-medium",
                )}
              >
                <span className="min-w-0 flex-1 truncate">{categoryName(category)}</span>
                {!category.isVisible ? (
                  <span className="flex shrink-0 text-muted-foreground">
                    <EyeOffIcon aria-hidden="true" className="size-4" />
                    <span className="sr-only">, oculta en la carta</span>
                  </span>
                ) : null}
                {soldOut > 0 ? (
                  <span className="size-2 shrink-0 rounded-full bg-foreground">
                    <span className="sr-only">{soldOut === 1 ? ", 1 agotado" : `, ${soldOut} agotados`}</span>
                  </span>
                ) : null}
                <span className={cn("text-[13px] font-bold tabular-nums", active ? "" : "text-muted-foreground")}>
                  {category.dishes.length}
                  <span className="sr-only"> {category.dishes.length === 1 ? "plato" : "platos"}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onCreate}
        className="mt-1 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-dashed border-border-strong text-[15px] font-bold text-primary outline-none hover:bg-primary-soft focus-visible:ring-[3px] focus-visible:ring-ring"
      >
        <PlusIcon aria-hidden="true" className="size-4.5" />
        Nueva categoría
      </button>
    </nav>
  );
}

/** Píldoras de categoría (< 1280 px), con desplazamiento horizontal. */
function CategoryChips({
  menu,
  selectedId,
  onSelect,
  onCreate,
  className,
}: {
  menu: EditorCategory[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  className?: string;
}) {
  return (
    <nav aria-label="Categorías" className={cn("-mx-4 md:-mx-7 xl:hidden", className)}>
      <ul className="flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] md:px-7 [&::-webkit-scrollbar]:hidden">
        {menu.map((category) => {
          const active = category.id === selectedId;
          return (
            <li key={category.id} className="shrink-0">
              <button
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => onSelect(category.id)}
                className={chipClasses(active)}
              >
                {categoryName(category)}
                {!category.isVisible ? <span className="sr-only"> (oculta)</span> : null}
                <span className={chipCountClasses(active)}>
                  {category.dishes.length}
                  <span className="sr-only"> {category.dishes.length === 1 ? "plato" : "platos"}</span>
                </span>
              </button>
            </li>
          );
        })}
        <li className="shrink-0">
          <button
            type="button"
            onClick={onCreate}
            className={cn(chipClasses(false), "border-[1.5px] border-dashed border-border-strong text-primary")}
          >
            <PlusIcon aria-hidden="true" className="size-4" />
            Nueva categoría
          </button>
        </li>
      </ul>
    </nav>
  );
}

/** Cabecera y platos de la categoría elegida. */
function CategoryPanel({
  category,
  index,
  total,
  languages,
  allergenLabels,
  sorting,
  onSortingChange,
  onAvailability,
  onEdit,
  onMoveCategory,
  onVisibility,
  onDelete,
  registerButton,
  onMoveDish,
  onDropDish,
}: {
  category: EditorCategory;
  index: number;
  total: number;
  languages: AppLanguage[];
  allergenLabels: ReadonlyMap<string, string>;
  sorting: boolean;
  onSortingChange: (sorting: boolean) => void;
  onAvailability: (dish: EditorDish, value: boolean) => void;
  onEdit: () => void;
  onMoveCategory: (direction: MoveDirection) => void;
  onVisibility: (value: boolean) => void;
  onDelete: () => Promise<void>;
  registerButton: (id: string) => (direction: MoveDirection, el: HTMLButtonElement | null) => void;
  onMoveDish: (id: string, direction: MoveDirection) => void;
  onDropDish: (from: number, to: number) => void;
}) {
  const name = categoryName(category);
  const { listRef, handleProps, itemState } = useDragReorder(onDropDish);
  const canSort = category.dishes.length > 1;
  const titleId = `categoria-${category.id}-titulo`;

  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2 py-1">
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id={titleId} className="font-display text-[22px] leading-tight font-bold xl:text-[26px]">
            {name}
          </h2>
          <span className="text-sm text-muted-foreground">
            {categoryStatsLabel(category.dishes.length, countSoldOut(category.dishes))}
          </span>
          {!category.isVisible ? (
            <Badge variant="neutral" className="self-center">
              <EyeOffIcon aria-hidden="true" />
              Oculta<span className="sr-only"> en la carta</span>
            </Badge>
          ) : null}
        </div>
        <Button variant="ghost" onClick={onEdit} className="max-md:size-11 max-md:px-0">
          <PencilIcon aria-hidden="true" />
          <span className="max-md:sr-only">Editar categoría</span>
        </Button>
        <CategoryMenu
          category={category}
          index={index}
          total={total}
          onMove={onMoveCategory}
          onSortDishes={canSort ? () => onSortingChange(true) : undefined}
          onVisibility={onVisibility}
          onDelete={onDelete}
        />
      </div>

      {sorting && canSort ? (
        <div className="flex items-center gap-3 rounded-md bg-primary-soft p-4 text-on-primary-soft">
          <p className="flex-1 text-[15px]">
            Ordena los platos de «{name}» con Subir y Bajar, o arrastrando desde el asa. Se guarda al momento.
          </p>
          <Button size="sm" onClick={() => onSortingChange(false)}>
            <CheckIcon aria-hidden="true" />
            Hecho
          </Button>
        </div>
      ) : null}

      {category.dishes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[14px] border border-dashed bg-card px-4 py-8 text-center">
          <p className="text-[15px] text-muted-foreground">Aún no hay platos en «{name}».</p>
          <Button asChild variant="secondary">
            <Link href={newDishHref(category.id)}>
              <PlusIcon aria-hidden="true" />
              Añadir plato
            </Link>
          </Button>
        </div>
      ) : (
        <ul
          ref={listRef}
          aria-label={`Platos de ${name}`}
          className={cn("flex flex-col gap-3", !sorting && "md:max-xl:grid md:max-xl:grid-cols-2")}
        >
          {category.dishes.map((dish, i) => {
            const state = itemState(i);
            return (
              <DishRow
                key={dish.id}
                dish={dish}
                languages={languages}
                allergenLabels={allergenLabels}
                onAvailability={onAvailability}
                drag={
                  canSort
                    ? { handle: handleProps(i), style: state.style, className: sortableRowClasses(state), always: sorting }
                    : undefined
                }
                reorder={
                  sorting && canSort
                    ? {
                        index: i,
                        total: category.dishes.length,
                        onMove: (direction) => onMoveDish(dish.id, direction),
                        registerButton: registerButton(dish.id),
                      }
                    : undefined
                }
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}
