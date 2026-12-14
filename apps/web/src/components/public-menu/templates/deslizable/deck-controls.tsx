"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { fillText } from "../../shared/text-helpers";
import {
  MAX_SEGMENTS,
  categoryAt,
  categoryStarts,
  clampIndex,
  dragTarget,
  indexFromScroll,
  positionAt,
  slideCount,
} from "./deck";

export type DeckControlsLabels = {
  previous: string;
  next: string;
  /** «{current} de {total}» (común). */
  position: string;
  /** «Plato {current} de {total}» (propio). */
  dishPosition: string;
  /** Indicador en la ficha de cierre. */
  end: string;
};

/** Tiempo sin scroll para dar por asentada la ficha (anuncio y fin de un arrastre). */
const SETTLE_MS = 160;

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

/**
 * Isla de la pista de fichas (la única con estado de la plantilla, junto a `ListDialog`). Pinta la
 * barra inferior (Anterior, indicador y Siguiente) y engancha, sobre el HTML del servidor:
 * - la ficha activa según el scroll de la pista (gesto nativo con scroll-snap, trackpad o rueda);
 * - la pestaña activa (`aria-current`) y el salto a la primera ficha al tocar una pestaña;
 * - flechas ← y → del teclado (sin modificadores: Alt+← es «atrás» del navegador);
 * - arrastre con ratón (vista previa del panel en escritorio);
 * - los enlaces `[data-dz-go]` (volver al principio);
 * - la precarga de las fotos de las fichas vecinas.
 * Sin JS no se muestra (`<noscript>` en index.tsx): la pista se pasa con el scroll nativo.
 */
export function DeckControls({
  trackId,
  tabsId,
  counts,
  labels,
  className,
}: {
  trackId: string;
  tabsId: string;
  /** Platos por categoría, en orden (deck.ts). */
  counts: number[];
  labels: DeckControlsLabels;
  className?: string;
}) {
  const count = slideCount(counts);
  const [active, setActive] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const activeRef = useRef(0);
  /** Ficha de destino de un desplazamiento programático: el indicador no pasa por las intermedias. */
  const targetRef = useRef<number | null>(null);
  const countsKey = counts.join(",");

  const update = useCallback((index: number) => {
    activeRef.current = index;
    setActive(index);
  }, []);

  const goTo = useCallback(
    (index: number) => {
      const track = document.getElementById(trackId);
      const slides = track?.querySelectorAll<HTMLElement>("[data-dz-slide]");
      if (!track || !slides?.length) return;
      const target = clampIndex(index, slides.length);
      const slide = slides[target];
      if (!slide) return;
      targetRef.current = target;
      update(target);
      // Sin `behavior`: lo decide `scroll-behavior` (suave salvo con movimiento reducido).
      track.scrollTo({ left: slide.offsetLeft });
    },
    [trackId, update],
  );

  useEffect(() => {
    const track = document.getElementById(trackId);
    if (!track) return;
    const slides = [...track.querySelectorAll<HTMLElement>("[data-dz-slide]")];
    const total = slides.length;
    const controller = new AbortController();
    const { signal } = controller;
    let frame = 0;
    let settleTimer = 0;

    const announce = (index: number) => {
      const slide = slides[index];
      if (!slide) return;
      const label = slide.getAttribute("aria-label") ?? "";
      const name = slide.querySelector("h2")?.textContent ?? "";
      setAnnouncement(name && name !== label ? `${label}: ${name}` : label);
    };

    const settle = () => {
      settleTimer = 0;
      track.removeAttribute("data-settling");
      const index = indexFromScroll(track.scrollLeft, track.clientWidth, total);
      targetRef.current = null;
      update(index);
      announce(index);
    };

    const onScroll = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          if (targetRef.current === null && !track.hasAttribute("data-dragging")) {
            update(indexFromScroll(track.scrollLeft, track.clientWidth, total));
          }
        });
      }
      window.clearTimeout(settleTimer);
      if (!track.hasAttribute("data-dragging")) settleTimer = window.setTimeout(settle, SETTLE_MS);
    };
    track.addEventListener("scroll", onScroll, { passive: true, signal });
    // Un gesto del usuario manda sobre un desplazamiento programático en curso.
    const release = () => {
      targetRef.current = null;
    };
    track.addEventListener("touchstart", release, { passive: true, signal });
    track.addEventListener("wheel", release, { passive: true, signal });
    window.addEventListener(
      "resize",
      () => update(indexFromScroll(track.scrollLeft, track.clientWidth, total)),
      { passive: true, signal },
    );

    // Pestañas: saltan a la primera ficha de su categoría sin tocar el historial.
    const starts = categoryStarts(counts);
    document.getElementById(tabsId)?.addEventListener(
      "click",
      (event) => {
        const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[data-dz-cat]");
        const start = starts[Number(link?.dataset.dzCat)];
        if (!link || start === undefined) return;
        event.preventDefault();
        goTo(start);
      },
      { signal },
    );
    // Enlaces dentro de la pista que llevan a otra ficha (volver al principio).
    track.addEventListener(
      "click",
      (event) => {
        const link = (event.target as Element | null)?.closest<HTMLElement>("[data-dz-go]");
        if (!link) return;
        event.preventDefault();
        goTo(Number(link.dataset.dzGo));
      },
      { signal },
    );

    // Teclado: ← y → en toda la carta salvo con la lista abierta (fondo `inert`).
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (isTypingTarget(event.target) || track.closest("[inert]")) return;
        const target = event.target as Node | null;
        if (target && target !== document.body && !track.closest(".dz")?.contains(target)) return;
        event.preventDefault();
        const base = targetRef.current ?? activeRef.current;
        goTo(base + (event.key === "ArrowRight" ? 1 : -1));
      },
      { signal },
    );

    // Arrastre con ratón: el táctil y el trackpad ya los resuelve el scroll nativo.
    let drag: { x: number; left: number; index: number; moved: boolean; id: number } | null = null;
    track.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType !== "mouse" || event.button !== 0) return;
        drag = { x: event.clientX, left: track.scrollLeft, index: activeRef.current, moved: false, id: event.pointerId };
      },
      { signal },
    );
    track.addEventListener(
      "pointermove",
      (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.x;
        if (!drag.moved) {
          if (Math.abs(dx) < 6) return;
          drag.moved = true;
          targetRef.current = null;
          track.setPointerCapture(drag.id);
          track.setAttribute("data-dragging", "");
        }
        track.scrollLeft = drag.left - dx;
      },
      { signal },
    );
    const endDrag = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved, index, x } = drag;
      drag = null;
      if (!moved) return;
      track.removeAttribute("data-dragging");
      // Sin snap hasta que la pista llegue a la ficha (`settle`), para que no salte a la más cercana.
      track.setAttribute("data-settling", "");
      // El clic que sigue a un arrastre no activa nada.
      track.addEventListener("click", (e) => e.preventDefault(), { capture: true, once: true, signal });
      goTo(dragTarget(index, event.clientX - x, total));
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(settle, 700);
    };
    track.addEventListener("pointerup", endDrag, { signal });
    track.addEventListener("pointercancel", endDrag, { signal });

    // Estado inicial: un enlace profundo (`#cat-…`) puede haber movido ya la pista.
    update(indexFromScroll(track.scrollLeft, track.clientWidth, total));

    return () => {
      controller.abort();
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      track.removeAttribute("data-dragging");
      track.removeAttribute("data-settling");
    };
    // `countsKey` resume `counts` (un array nuevo en cada render del host de la vista previa).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, tabsId, countsKey, goTo, update]);

  // Pestaña activa (HTML del servidor) y fotos de las fichas vecinas.
  const activeCategory = categoryAt(active, counts);
  useEffect(() => {
    const links = document.getElementById(tabsId)?.querySelectorAll<HTMLAnchorElement>("a[data-dz-cat]") ?? [];
    links.forEach((link) => {
      if (Number(link.dataset.dzCat) === activeCategory) {
        link.setAttribute("aria-current", "true");
        // Visible en la fila de pestañas sin mover la página en vertical.
        const row = link.closest("ul");
        if (row) {
          const left = link.offsetLeft - row.offsetLeft;
          if (left < row.scrollLeft || left + link.offsetWidth > row.scrollLeft + row.clientWidth) {
            row.scrollTo({ left: Math.max(0, left - 16) });
          }
        }
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }, [tabsId, activeCategory]);

  useEffect(() => {
    const slides = document.getElementById(trackId)?.querySelectorAll<HTMLElement>("[data-dz-slide]");
    if (!slides) return;
    for (let i = active - 1; i <= active + 2; i++) {
      slides[i]?.querySelectorAll<HTMLImageElement>("img[loading='lazy']").forEach((img) => {
        img.loading = "eager";
      });
    }
  }, [trackId, active]);

  const position = positionAt(active, counts);
  const atStart = active <= 0;
  const atEnd = active >= count - 1;

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <button
        type="button"
        aria-label={labels.previous}
        aria-disabled={atStart || undefined}
        onClick={() => {
          if (!atStart) goTo((targetRef.current ?? activeRef.current) - 1);
        }}
        className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border bg-card text-foreground transition-opacity outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-card"
      >
        <ChevronLeftIcon aria-hidden="true" className="size-6" />
      </button>

      <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
        <p className="text-sm font-medium text-muted-foreground tabular-nums">
          {position ? fillText(labels.position, { current: position.current, total: position.total }) : labels.end}
        </p>
        {/* Progreso dentro de la categoría, como las stories (decorativo: el texto ya lo dice). */}
        <div aria-hidden="true" className="flex h-1 w-full max-w-56 gap-1">
          {position && position.total <= MAX_SEGMENTS ? (
            Array.from({ length: position.total }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-full flex-1 rounded-full",
                  i < position.current ? "bg-(--pm-accent-text)" : "bg-muted-foreground/30",
                )}
              />
            ))
          ) : (
            <span className="h-full flex-1 overflow-hidden rounded-full bg-muted-foreground/30">
              <span
                className="block h-full rounded-full bg-(--pm-accent-text)"
                style={{ width: position ? `${(position.current / position.total) * 100}%` : "100%" }}
              />
            </span>
          )}
        </div>
        {/* Anuncio discreto de la ficha asentada (no en cada píxel de scroll ni al cargar). */}
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>
      </div>

      <button
        type="button"
        aria-label={labels.next}
        aria-disabled={atEnd || undefined}
        onClick={() => {
          if (!atEnd) goTo((targetRef.current ?? activeRef.current) + 1);
        }}
        className="inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-(--pm-primary-border) bg-(--pm-primary) text-(--pm-on-primary) transition-opacity outline-none focus-visible:ring-[3px] focus-visible:ring-ring aria-disabled:cursor-default aria-disabled:opacity-40"
      >
        <ChevronRightIcon aria-hidden="true" className="size-6" />
      </button>
    </div>
  );
}
