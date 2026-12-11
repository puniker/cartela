"use client";

import { useRef, useState, type CSSProperties, type PointerEvent } from "react";

type DragState = { from: number; over: number; dy: number };

export type DragHandleProps = {
  "aria-hidden": true;
  style: CSSProperties;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
};

export type SortableItemState = { dragging: boolean; marker: "before" | "after" | null; style?: CSSProperties };

/**
 * Arrastre con Pointer Events (ratón, táctil y lápiz) sin dependencias. Complementa a los
 * botones Subir/Bajar, que son la vía accesible. Solo el asa tiene `touch-action: none`.
 *
 * Uso: `listRef` en el `<ul>`, `data-sortable-item` en cada `<li>`, `handleProps(i)` en el asa
 * e `itemState(i)` para estilos (elemento arrastrado y marcador de inserción).
 */
export function useDragReorder(onDrop: (from: number, to: number) => void) {
  const listRef = useRef<HTMLUListElement | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const startY = useRef(0);

  function targetIndex(from: number, y: number): number {
    const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>(":scope > [data-sortable-item]") ?? []);
    let index = 0;
    items.forEach((el, i) => {
      if (i === from) return;
      const rect = el.getBoundingClientRect();
      if (y > rect.top + rect.height / 2) index += 1;
    });
    return index;
  }

  function handleProps(index: number): DragHandleProps {
    return {
      "aria-hidden": true,
      style: { touchAction: "none" },
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        startY.current = event.clientY;
        setDrag({ from: index, over: index, dy: 0 });
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        if (!drag || drag.from !== index) return;
        setDrag({ from: index, over: targetIndex(index, event.clientY), dy: event.clientY - startY.current });
      },
      onPointerUp() {
        if (drag && drag.from === index && drag.over !== drag.from) onDrop(drag.from, drag.over);
        setDrag(null);
      },
      onPointerCancel() {
        setDrag(null);
      },
    };
  }

  /** Estado visual de la fila `index` durante el arrastre. */
  function itemState(index: number): SortableItemState {
    if (!drag) return { dragging: false, marker: null };
    if (index === drag.from) {
      return { dragging: true, marker: null, style: { transform: `translateY(${drag.dy}px)`, zIndex: 10, position: "relative" } };
    }
    if (index === drag.over && drag.over !== drag.from) {
      return { dragging: false, marker: drag.over > drag.from ? "after" : "before" };
    }
    return { dragging: false, marker: null };
  }

  return { listRef, handleProps, itemState, isDragging: drag !== null };
}
