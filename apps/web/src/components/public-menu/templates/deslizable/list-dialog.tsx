"use client";

import { useEffect } from "react";

import { LIST_HASH } from "./deck";

const FOCUSABLE = "a[href], button:not([disabled]), [tabindex]:not([tabindex='-1'])";

type HistoryMark = { dzList?: true } | null;

/**
 * Isla de la vista «Ver en lista» (spec §7.2). No pinta nada: añade comportamiento de diálogo al
 * `role="dialog"` del servidor, que sin JS funciona con `:target` (`#lista`).
 * - Abrir (`a[href="#lista"]`): empuja `#lista` al historial, fondo `inert`, scroll del `html`
 *   bloqueado, foco al título y la lista en la categoría de la ficha activa.
 * - Cerrar (Ver en fichas, Escape o «atrás» de Android/iOS): el foco vuelve a quien la abrió.
 * - El estado sale siempre del hash: tolera enlaces profundos, `popstate` de entradas antiguas y
 *   que el host de la vista previa vuelva a montar la plantilla.
 */
export function ListDialog({ rootId, appId, dialogId }: { rootId: string; appId: string; dialogId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    const app = document.getElementById(appId);
    const dialog = document.getElementById(dialogId);
    if (!root || !app || !dialog) return;
    const controller = new AbortController();
    const { signal } = controller;
    const html = document.documentElement;
    let opener: HTMLElement | null = null;
    let previousOverflow = "";

    // Con JS manda `data-open`, no `:target` (deslizable.css).
    root.setAttribute("data-dz-js", "");

    const isOpen = () => dialog.hasAttribute("data-open");

    const show = () => {
      if (isOpen()) return;
      const focused = document.activeElement;
      opener = focused instanceof HTMLElement && focused !== document.body ? focused : null;
      dialog.setAttribute("data-open", "");
      app.inert = true;
      previousOverflow = html.style.overflow;
      html.style.overflow = "hidden";
      // La lista empieza en la categoría de la ficha activa.
      const current = app.querySelector<HTMLElement>("a[data-dz-cat][aria-current='true']")?.dataset.dzCat;
      const section = current ? dialog.querySelector<HTMLElement>(`[data-dz-list-cat="${current}"]`) : null;
      const scroller = dialog.querySelector<HTMLElement>("[data-dz-list-scroll]");
      if (scroller) scroller.scrollTop = section && section.dataset.dzListCat !== "0" ? section.offsetTop : 0;
      dialog.querySelector<HTMLElement>("[data-dz-list-title]")?.focus({ preventScroll: true });
    };

    const hide = () => {
      if (!isOpen()) return;
      dialog.removeAttribute("data-open");
      app.inert = false;
      html.style.overflow = previousOverflow;
      opener?.focus({ preventScroll: true });
      opener = null;
    };

    const sync = () => (window.location.hash === `#${LIST_HASH}` ? show() : hide());

    const open = () => {
      if (isOpen()) return;
      window.history.pushState({ dzList: true } satisfies HistoryMark, "", `#${LIST_HASH}`);
      show();
    };

    const close = () => {
      if (!isOpen()) return;
      // Si la abrimos nosotros, «atrás» deja el historial como estaba (popstate cierra).
      if ((window.history.state as HistoryMark)?.dzList) {
        window.history.back();
      } else {
        // Enlace profundo: se quita el hash sin salir de la página.
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
        hide();
      }
    };

    root.addEventListener(
      "click",
      (event) => {
        const target = event.target as Element | null;
        if (target?.closest(`a[href="#${LIST_HASH}"]`)) {
          event.preventDefault();
          open();
        } else if (target?.closest("[data-dz-list-close]")) {
          event.preventDefault();
          close();
        }
      },
      { signal },
    );
    window.addEventListener("popstate", sync, { signal });
    window.addEventListener("hashchange", sync, { signal });

    document.addEventListener(
      "keydown",
      (event) => {
        if (!isOpen()) return;
        if (event.key === "Escape") {
          event.preventDefault();
          close();
          return;
        }
        if (event.key !== "Tab") return;
        // Foco atrapado en el diálogo.
        const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) return;
        const activeEl = document.activeElement;
        const outside = !dialog.contains(activeEl);
        if (event.shiftKey && (outside || activeEl === first || activeEl === dialog.querySelector("[data-dz-list-title]"))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (outside || activeEl === last)) {
          event.preventDefault();
          first.focus();
        }
      },
      { signal },
    );

    sync();

    return () => {
      controller.abort();
      hide();
      root.removeAttribute("data-dz-js");
    };
  }, [rootId, appId, dialogId]);

  return null;
}
