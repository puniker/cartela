"use client";

import { ChevronDownIcon, ChevronUpIcon, GripVerticalIcon } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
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
    <div className="flex shrink-0 gap-1">
      <Button
        ref={(el) => registerButton("up", el)}
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Subir ${name}`}
        disabled={index === 0}
        onClick={() => onMove("up")}
      >
        <ChevronUpIcon aria-hidden="true" />
      </Button>
      <Button
        ref={(el) => registerButton("down", el)}
        type="button"
        variant="ghost"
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
export function DragHandle(props: DragHandleProps) {
  return (
    <span
      {...props}
      title="Arrastrar para reordenar"
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon" }),
        "cursor-grab text-muted-foreground active:cursor-grabbing",
      )}
    >
      <GripVerticalIcon />
    </span>
  );
}

/** Clases de la fila según el estado de arrastre (elemento arrastrado y marcador de inserción). */
export function sortableRowClasses(state: SortableItemState): string {
  return cn(
    "relative",
    state.dragging && "bg-card shadow-md",
    state.marker &&
      "before:pointer-events-none before:absolute before:inset-x-0 before:h-0.5 before:rounded-full before:bg-primary",
    state.marker === "before" && "before:top-0",
    state.marker === "after" && "before:bottom-0",
  );
}
