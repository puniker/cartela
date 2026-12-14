/*
 * Vistas de la carta (hojas inferiores y pantallas completas), specs/plantillas-carta-v2/spec.md
 * §7.2. Lo usa la isla `MenuEnhancements` (sin módulo propio: así ninguna plantilla necesita
 * `next/dynamic` y todas comparten el mismo código).
 *
 * Marcado (lo pintan las plantillas en el servidor, sin JS funciona con `:target`):
 * - `[data-pm-view]` con `id`: una vista (`role="dialog"`, `aria-modal`, `aria-labelledby`).
 *   Valor `sheet` = hoja que se abre ENCIMA de la vista actual (idiomas); `screen` = pantalla.
 *   Una vista dentro de otra (ficha dentro de su categoría) mantiene abierta a la de fuera.
 * - `<a href="#<id>">`: abre la vista (entrada nueva en el historial, como un ancla).
 * - `<a data-pm-close>`: cierra la vista que lo contiene y vuelve a la de fuera (o a la carta);
 *   `data-pm-close="all"`: cierra todas. Su `href` es el destino sin JS.
 * - `<a data-pm-step href="#<id>">`: cambia a otra vista sin entrada nueva (anterior/siguiente).
 *
 * Con JS (`data-pm-js` en la raíz) las vistas se muestran con `data-open` (public-menu.css) y
 * esta isla añade: foco al abrir (título) y de vuelta al cerrar, foco atrapado, Escape, fondo
 * `inert`, scroll de la página bloqueado y el botón «atrás» del sistema (popstate/hashchange).
 * Estado en el hash (`#c-…`, `#p-…`, `#idiomas`): los enlaces profundos abren la vista.
 *
 * Dentro del iframe de la vista previa: las entradas del historial son las de la pestaña (riesgo
 * aceptado, spec §11) y el host puede volver a montar la carta; todo se recalcula desde
 * `location.hash` y `history.state`, así que las entradas viejas no rompen nada.
 */

type ViewState = {
  /** Id de la vista abierta por esta isla en esta entrada (si no, llegó por enlace profundo). */
  pmView?: string;
  /** Cuántas vistas ha abierto esta isla en entradas seguidas hasta esta (para «cerrar todas»). */
  pmDepth?: number;
  /** Vista que queda debajo de una hoja (`sheet`) abierta desde ella. */
  pmUnder?: string;
};

const VIEW = "[data-pm-view]";
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function currentState(): ViewState & Record<string, unknown> {
  const state: unknown = window.history.state;
  return state && typeof state === "object" ? (state as ViewState & Record<string, unknown>) : {};
}

/** Estado de la entrada sin las claves de esta isla (conserva las de Next). */
function baseState(): Record<string, unknown> {
  const rest: Record<string, unknown> = { ...currentState() };
  delete rest.pmView;
  delete rest.pmDepth;
  delete rest.pmUnder;
  return rest;
}

function hashId(): string | null {
  const raw = window.location.hash.slice(1);
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

function isVisible(el: HTMLElement): boolean {
  return el.getClientRects().length > 0;
}

export function setupMenuViews(root: HTMLElement, signal: AbortSignal): void {
  const views = [...root.querySelectorAll<HTMLElement>(VIEW)];
  if (views.length === 0) return;

  root.setAttribute("data-pm-js", "");
  signal.addEventListener("abort", () => {
    root.removeAttribute("data-pm-js");
    release();
    for (const view of views) view.removeAttribute("data-open");
  });

  /** Quién abrió cada vista (para devolverle el foco al cerrarla). */
  const openers = new Map<string, HTMLElement>();
  let active: HTMLElement | null = null;
  let focusFrame = 0;
  signal.addEventListener("abort", () => window.cancelAnimationFrame(focusFrame));
  /** Vistas abiertas en el último `sync`. */
  let lastOpen = new Set<HTMLElement>();
  /** «Cerrar todas» tras `history.go(-n)`: si queda una vista de un enlace profundo, se quita. */
  let pendingHome = false;

  const viewById = (id: string | null | undefined): HTMLElement | null => {
    if (!id) return null;
    const el = document.getElementById(id);
    return el && root.contains(el) && el.matches(VIEW) ? el : null;
  };
  const parentView = (view: HTMLElement): HTMLElement | null => view.parentElement?.closest<HTMLElement>(VIEW) ?? null;

  /** Vistas abiertas: la del hash, las que la contienen y, si es una hoja, la de debajo y las suyas. */
  function openChain(target: HTMLElement | null): Set<HTMLElement> {
    const open = new Set<HTMLElement>();
    const addWithParents = (view: HTMLElement | null) => {
      for (let v = view; v; v = parentView(v)) open.add(v);
    };
    addWithParents(target);
    if (target?.dataset.pmView === "sheet") addWithParents(viewById(currentState().pmUnder));
    return open;
  }

  function release() {
    for (const el of root.querySelectorAll<HTMLElement>("[data-pm-inert]")) {
      el.inert = false;
      el.removeAttribute("data-pm-inert");
    }
    document.documentElement.removeAttribute("data-pm-lock");
  }

  /** Todo lo que no lleva a la vista activa queda `inert` (hermanos en cada nivel hasta la raíz). */
  function isolate(view: HTMLElement) {
    for (let node: HTMLElement = view; node !== root && node.parentElement; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling === node || !(sibling instanceof HTMLElement) || sibling.tagName === "STYLE") continue;
        if (!sibling.inert) {
          sibling.inert = true;
          sibling.setAttribute("data-pm-inert", "");
        }
      }
    }
    document.documentElement.setAttribute("data-pm-lock", "");
  }

  function focusView(view: HTMLElement) {
    const titleId = view.getAttribute("aria-labelledby");
    const title = titleId ? document.getElementById(titleId) : null;
    const target =
      view.querySelector<HTMLElement>("[data-pm-autofocus]") ?? (title && view.contains(title) ? title : view);
    if (!target.hasAttribute("tabindex") && !target.matches(FOCUSABLE)) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }

  function restoreFocus(closed: HTMLElement) {
    const opener = openers.get(closed.id);
    openers.delete(closed.id);
    const candidates = [
      opener,
      ...root.querySelectorAll<HTMLElement>(`a[href="#${CSS.escape(closed.id)}"]`),
    ].filter((el): el is HTMLElement => !!el && el.isConnected && !el.closest("[inert]") && isVisible(el));
    candidates[0]?.focus({ preventScroll: true });
  }

  /** Aplica el estado de la URL (hash + history.state) a las vistas. */
  function sync() {
    const target = viewById(hashId());
    if (pendingHome) {
      pendingHome = false;
      if (target) {
        window.history.replaceState(baseState(), "", window.location.pathname + window.location.search);
        sync();
        return;
      }
    }

    const open = openChain(target);
    for (const view of views) view.toggleAttribute("data-open", open.has(view));

    const previous = active;
    const wasOpen = lastOpen;
    active = target;
    lastOpen = open;
    release();
    if (target) isolate(target);

    if (previous === target) return;
    const opened = target && !wasOpen.has(target) ? target : null;
    // Recién abierta (o anterior/siguiente): arriba del todo.
    if (opened?.dataset.pmView === "screen") opened.scrollTop = 0;
    const closed = previous && !open.has(previous) && (!target || wasOpen.has(target)) ? previous : null;
    // El foco, en el siguiente fotograma: al recorrer el historial, el navegador enfoca después
    // el destino del fragmento si se puede desplazar (Chrome) y pisaría este foco.
    window.cancelAnimationFrame(focusFrame);
    focusFrame = window.requestAnimationFrame(() => {
      // Foco en el título de la vista abierta; al volver a una que seguía abierta debajo, conserva
      // su scroll y el foco vuelve a quien abrió la cerrada.
      if (opened) focusView(opened);
      else if (closed) restoreFocus(closed);
    });
  }

  function push(view: HTMLElement, opener: HTMLElement) {
    const state = currentState();
    const under = view.dataset.pmView === "sheet" ? (active?.id ?? undefined) : undefined;
    openers.set(view.id, opener);
    window.history.pushState(
      { ...baseState(), pmView: view.id, pmDepth: (state.pmView ? (state.pmDepth ?? 1) : 0) + 1, pmUnder: under },
      "",
      `#${view.id}`,
    );
    sync();
  }

  function step(view: HTMLElement) {
    const state = currentState();
    // Conserva si esta entrada la abrió la isla (si no, cerrar haría `back()` fuera de la carta).
    const next = state.pmView ? { ...baseState(), pmView: view.id, pmDepth: state.pmDepth, pmUnder: state.pmUnder } : baseState();
    window.history.replaceState(next, "", `#${view.id}`);
    sync();
  }

  function close(view: HTMLElement, all = false) {
    const state = currentState();
    if (all && state.pmView && (state.pmDepth ?? 1) > 0) {
      pendingHome = true;
      window.history.go(-(state.pmDepth ?? 1));
      return;
    }
    if (!all && state.pmView === view.id) {
      window.history.back();
      return;
    }
    const under = view.dataset.pmView === "sheet" ? viewById(state.pmUnder) : null;
    const destination = all ? null : (parentView(view) ?? under);
    window.history.replaceState(
      baseState(),
      "",
      destination ? `#${destination.id}` : window.location.pathname + window.location.search,
    );
    sync();
  }

  root.addEventListener(
    "click",
    (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href^='#']");
      if (!link || !root.contains(link)) return;

      if (link.hasAttribute("data-pm-close")) {
        const view = link.closest<HTMLElement>(VIEW);
        if (!view) return;
        event.preventDefault();
        close(view, link.getAttribute("data-pm-close") === "all");
        return;
      }

      let id: string;
      try {
        id = decodeURIComponent(link.hash.slice(1));
      } catch {
        return;
      }
      const view = viewById(id);
      // Anclas normales (categorías de la lista): las gestiona el navegador o el host de la vista previa.
      if (!view) return;
      event.preventDefault();
      if (view === active) return;
      if (link.hasAttribute("data-pm-step")) step(view);
      else push(view, link);
    },
    { signal },
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (!active || event.defaultPrevented || event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close(active);
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = [...active.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => isVisible(el) && !el.closest("[inert]") && el.closest(VIEW) === active,
      );
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const current = document.activeElement;
      if (event.shiftKey && (current === first || !active.contains(current))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || !active.contains(current))) {
        event.preventDefault();
        first.focus();
      }
    },
    { signal },
  );

  window.addEventListener("popstate", sync, { signal });
  window.addEventListener("hashchange", sync, { signal });
  sync();
}
