"use client";

import { ChevronDownIcon, ChevronUpIcon, GripVerticalIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { DragHandleProps, SortableItemState } from "./use-drag-reorder";

/** Botones Subir/Bajar (vía accesible de reordenación, §7.6). */
export function ReorderButtons({
  name,
  index,
  total,
  onMove,
  registerButton,
}: {
  name: string;
  index: number;
  total: number;
  onMove: (direction: "up" | "down") => void;
  /** Para devolver el foco al mismo botón tras mover. */
  registerButton: (direction: "up" | "down", el: HTMLButtonElement | null) => void;
}) {
  return (
    <div className="relative z-10 flex shrink-0 gap-1.5">
      <Button
        ref={(el) => registerButton("up", el)}
        data-reorder="up"
        type="button"
        variant="neutral"
        size="icon"
        aria-label={`Subir ${name}`}
        disabled={index === 0}
        onClick={() => onMove("up")}
      >
        <ChevronUpIcon aria-hidden="true" />
      </Button>
      <Button
        ref={(el) => registerButton("down", el)}
        data-reorder="down"
        type="button"
        variant="neutral"
        size="icon"
        aria-label={`Bajar ${name}`}
        disabled={index === total - 1}
        onClick={() => onMove("down")}
      >
        <ChevronDownIcon aria-hidden="true" />
      </Button>
    </div>
  );
}

/**
 * Asa de arrastre (solo puntero). Tiene el aspecto de un botón ghost de icono, pero no es
 * enfocable y queda oculta a los lectores de pantalla: la vía accesible son Subir y Bajar.
 */
export function DragHandle({ className, ...props }: DragHandleProps & { className?: string }) {
  return (
    <span
      {...props}
      title="Arrastrar para ordenar"
      className={cn(
        "relative z-10 flex h-11 w-7 shrink-0 cursor-grab items-center justify-center rounded-sm text-muted-foreground hover:bg-muted active:cursor-grabbing",
        className,
      )}
    >
      <GripVerticalIcon className="size-5" />
    </span>
  );
}

/** Clases de la fila según el estado de arrastre (elemento arrastrado y marcador de inserción). */
export function sortableRowClasses(state: SortableItemState): string {
  return cn(
    "relative",
    state.dragging && "z-20 bg-card shadow-toast",
    state.marker &&
      "before:pointer-events-none before:absolute before:inset-x-0 before:h-0.5 before:rounded-full before:bg-primary",
    state.marker === "before" && "before:top-0",
    state.marker === "after" && "before:bottom-0",
  );
}
