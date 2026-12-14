"use client";

import { useEffect } from "react";

import { closeAction, historyEntry, viewChain, viewHash, viewIdFromHash } from "./navigation";

/*
 * Isla de Escaparate (spec §7.2). No pinta nada: sin ella la carta funciona con anclas y
 * `:target` (escaparate.css). Al montar marca la raíz con `data-esc-ready` y toma el control:
 * - estado = hash (`#c-…`/`#p-…`); cada apertura empuja una entrada de historial y
 *   `popstate`/`hashchange` sincronizan (el «atrás» de Android e iOS cierra la vista);
 * - vistas abiertas con `data-open`; todo lo que queda debajo, `inert` (el bloqueo del scroll
 *   del <html> lo hace el CSS con `:has`, así no queda nada colgado si la plantilla se desmonta);
 * - foco al título al abrir, atrapado en la vista de arriba, Escape cierra y el foco vuelve
 *   al enlace que la abrió.
 * Las fotos rotas las resuelve `MenuEnhancements` (`data-dish-photo`).
 * Sin `window.parent` ni `window.top`: funciona igual dentro del iframe de la vista previa.
 */

const FOCUSABLE = "a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex='-1'])";

export function EscaparateNav({ rootId }: { rootId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const home = root.querySelector<HTMLElement>("[data-esc-home]");
    const controller = new AbortController();
    const { signal } = controller;
    let chain: string[] = [];

    const viewEl = (id: string | null | undefined) => {
      const el = id ? document.getElementById(id) : null;
      return el && root.contains(el) && el.hasAttribute("data-esc-view") ? el : null;
    };
    const parentOf = (id: string) => {
      const el = viewEl(id);
      return el ? el.dataset.parent || null : undefined;
    };
    const views = () => root.querySelectorAll<HTMLElement>("[data-esc-view]");

    const sync = () => {
      const previous = chain;
      chain = viewChain(viewIdFromHash(location.hash), parentOf);
      const top = chain.at(-1) ?? null;
      views().forEach((el) => {
        el.toggleAttribute("data-open", chain.includes(el.id));
        el.inert = el.id !== top;
      });
      if (home) home.inert = top !== null;

      if (top && !previous.includes(top)) {
        // Abierta (clic, enlace profundo o «adelante»): foco al título, que da nombre al diálogo.
        viewEl(top)?.querySelector<HTMLElement>("[data-esc-title]")?.focus({ preventScroll: true });
      } else if (previous.length > chain.length) {
        // Cerrada: el foco vuelve al enlace que abría la primera vista cerrada.
        const closed = previous[chain.length] ?? "";
        const scope = viewEl(top) ?? home ?? root;
        scope.querySelector<HTMLElement>(`a[href="#${CSS.escape(closed)}"]`)?.focus();
      }
    };

    const open = (id: string) => {
      const top = chain.at(-1) ?? null;
      if (top === id) return;
      history.pushState(historyEntry(top), "", viewHash(id));
      sync();
    };

    const close = () => {
      const action = closeAction(chain, history.state);
      if (!action) return;
      if (action.type === "back") {
        history.back(); // `popstate` sincroniza.
      } else {
        history.replaceState(null, "", action.hash || location.pathname + location.search);
        sync();
      }
    };

    root.addEventListener(
      "click",
      (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }
        const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href^='#']");
        if (!link) return;
        if (link.hasAttribute("data-esc-close")) {
          event.preventDefault();
          close();
          return;
        }
        const id = viewIdFromHash(link.hash);
        if (id && viewEl(id)) {
          event.preventDefault();
          open(id);
        }
      },
      { signal },
    );

    document.addEventListener(
      "keydown",
      (event) => {
        const top = viewEl(chain.at(-1));
        if (!top) return;
        if (event.key === "Escape") {
          event.preventDefault();
          close();
          return;
        }
        if (event.key !== "Tab") return;
        // Foco atrapado en la vista de arriba (el resto ya es `inert`; esto evita salir a la barra del navegador).
        const items = [...top.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
        const first = items[0];
        const last = items.at(-1);
        const active = document.activeElement;
        if (!first || !last) {
          event.preventDefault();
        } else if (event.shiftKey && (active === first || !top.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !top.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      },
      { signal },
    );

    window.addEventListener("popstate", sync, { signal });
    window.addEventListener("hashchange", sync, { signal });
    window.addEventListener("pageshow", sync, { signal });

    root.setAttribute("data-esc-ready", "");
    sync();

    return () => {
      controller.abort();
      // Vuelve al modo sin JS (`:target`); un nuevo montaje lo restaura desde el hash.
      root.removeAttribute("data-esc-ready");
      views().forEach((el) => {
        el.removeAttribute("data-open");
        el.inert = false;
      });
      if (home) home.inert = false;
    };
  }, [rootId]);

  return null;
}
