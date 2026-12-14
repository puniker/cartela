"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";

import { PublicMenu } from "@/components/public-menu/public-menu";
import {
  acceptPreviewEvent,
  applyPreviewDraft,
  PREVIEW_DRAFT_MESSAGE,
  previewAnchorId,
  previewEscapeMessage,
  previewLinkAction,
  previewReadyMessage,
  type DesignPreviewDraft,
} from "@/lib/design/preview-protocol";
import { resolveMenuTemplate } from "@/lib/public-menu/template";
import type { AllergenCatalogEntry, PublicMenu as PublicMenuData } from "@/lib/public-menu/types";

/** Está dentro de un iframe (la vista previa de Diseño) y no abierta directamente. */
function isEmbedded(): boolean {
  return window.parent !== window;
}

/** Hay un `<dialog>` modal o un popover abierto: el navegador lo cierra con Escape. */
function hasNativeLayerOpen(): boolean {
  try {
    return document.querySelector("dialog:modal, :popover-open") !== null;
  } catch {
    // Navegador sin `:modal` o `:popover-open`.
    return document.querySelector("dialog[open]") !== null;
  }
}

/**
 * Avisa al panel con `ready` (y le pide el borrador). Va DENTRO del `<Suspense>`, junto a la
 * carta: su efecto solo corre cuando el contenido del límite está hidratado. Si el `React.lazy`
 * de la plantilla aún no ha cargado, el límite sigue deshidratado (con el HTML del servidor) y el
 * panel mantiene «Cargando…»; un borrador que llegase entonces haría que React descartase ese
 * HTML y pintase el `fallback` (pantalla en blanco). No lleva `key`: no se repite al cambiar de
 * plantilla.
 *
 * El listener de `draft` lo registra el host en su propio efecto, que se ejecuta en el mismo
 * commit o antes; la respuesta del panel llega siempre en otra tarea (`postMessage`).
 */
function ReadySignal({ sample }: { sample: boolean }) {
  useEffect(() => {
    if (isEmbedded()) window.parent.postMessage(previewReadyMessage(sample), window.location.origin);
  }, [sample]);
  return null;
}

/**
 * Host de la vista previa realista (specs/plantillas-carta-v2/spec.md §8.4), dentro del iframe de
 * `/vista-previa`. Pinta primero el diseño GUARDADO (sin pantalla en blanco; también si se abre
 * la ruta directamente) y, en cuanto la carta está hidratada (`ReadySignal`) y el panel responde
 * a `ready`, el BORRADOR que llega por `postMessage` (lib/design/preview-protocol.ts):
 * - solo mensajes del mismo origen, de `window.parent` y válidos (`acceptPreviewEvent`);
 * - combina el borrador en `menu.business` y pinta `<PublicMenu>` en el cliente con
 *   `key={plantilla}`: al cambiar de plantilla se vuelven a montar sus islas;
 * - ningún enlace navega: las anclas `#…` son de la plantilla, los de idioma
 *   (`a[data-menu-lang]`) cambian el idioma en el estado y el resto se bloquea;
 * - un ancla `#…` a un elemento de la carta que la plantilla no ha gestionado (`defaultPrevented`)
 *   desplaza hasta él y cambia el hash con `history.replaceState`: las categorías no llenan el
 *   historial de la pestaña;
 * - Escape que la plantilla no ha consumido → `escape` al panel (cierra la hoja de móvil: el
 *   teclado dentro del iframe no le llega).
 *
 * Historial (spec §11): las entradas que empujan las plantillas aquí dentro son del historial
 * conjunto de la pestaña; el «atrás» del navegador en Diseño cierra primero la vista abierta en el
 * teléfono. Al cambiar de plantilla se limpia el hash con `history.replaceState` (sin
 * `popstate`) para que la nueva no abra una vista de la anterior.
 */
export function PreviewHost({
  menu,
  allergenCatalog,
  initialLang,
  apiPublicUrl,
  sample,
}: {
  /** Carta real (`toPreviewPublicMenu`) o la de ejemplo, con el diseño guardado. */
  menu: PublicMenuData;
  allergenCatalog: readonly AllergenCatalogEntry[];
  initialLang: AppLanguage;
  /** `getApiPublicUrl()`: valida que el logo del borrador sea un logo de la API. */
  apiPublicUrl: string | null;
  /** La carta real está vacía y `menu` es la de ejemplo (se avisa al panel en `ready`). */
  sample: boolean;
}) {
  const [draft, setDraft] = useState<DesignPreviewDraft | null>(null);
  const [lang, setLang] = useState<AppLanguage>(initialLang);
  const [, startTransition] = useTransition();
  const enabledLanguages = menu.business.enabledLanguages;
  // Plantilla del último borrador recibido (o la guardada): detecta los cambios de plantilla.
  const templateRef = useRef(resolveMenuTemplate(menu.business.templateId));

  // Borrador del panel: validar origen, fuente y contenido. `ready` lo envía `ReadySignal`.
  useEffect(() => {
    if (!isEmbedded()) return;
    const context = { origin: window.location.origin, apiPublicUrl };

    function onMessage(event: MessageEvent) {
      const message = acceptPreviewEvent(event, window.parent, context);
      if (message?.type !== PREVIEW_DRAFT_MESSAGE) return;
      const next = message.draft;
      if (next.template !== templateRef.current) {
        templateRef.current = next.template;
        // La plantilla nueva no debe heredar el estado de la anterior (`#c-…`, `#p-…`).
        if (window.location.hash) {
          window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
        }
      }
      // Transición: si llegan muchos cambios seguidos (arrastrar un color), React puede saltarse
      // los intermedios; y si la plantilla nueva se carga en diferido (suspende), se mantiene la
      // carta anterior en pantalla hasta que llegue, sin parpadeo en blanco.
      startTransition(() => {
        setDraft(next);
        const requested = message.lang;
        if (requested && enabledLanguages.includes(requested)) setLang(requested);
      });
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [apiPublicUrl, enabledLanguages]);

  // Enlaces: en captura sobre `document`, antes que cualquier handler de la plantilla.
  useEffect(() => {
    function linkOf(event: Event): Element | null {
      return event.target instanceof Element ? event.target.closest("a[href], a[data-menu-lang]") : null;
    }

    function onClick(event: MouseEvent) {
      const link = linkOf(event);
      if (!link) return;
      const action = previewLinkAction(
        { href: link.getAttribute("href"), lang: link.getAttribute("data-menu-lang") ?? undefined },
        enabledLanguages,
      );
      if (action.kind === "allow") return;
      event.preventDefault();
      if (action.kind === "language") {
        // Sin propagar: `MenuEnhancements` guardaría la cookie de idioma de la carta pública.
        event.stopPropagation();
        startTransition(() => setLang(action.lang));
      }
    }

    // Clic central: abriría el enlace en otra pestaña.
    function onAuxClick(event: MouseEvent) {
      const link = linkOf(event);
      if (link && !link.getAttribute("href")?.startsWith("#")) event.preventDefault();
    }

    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("auxclick", onAuxClick, { capture: true });
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("auxclick", onAuxClick, { capture: true });
    };
  }, [enabledLanguages]);

  // Anclas y Escape: en burbuja sobre `window`, DESPUÉS de los handlers de la plantilla (también
  // los de React, en la raíz). Si la plantilla ya los ha gestionado (`preventDefault`), nada.
  useEffect(() => {
    // Ancla a un elemento de la carta: como la navegación al fragmento, pero sin entrada nueva en
    // el historial (el «atrás» del panel no recorre las categorías). El desplazamiento suave lo
    // decide el CSS de la carta (`scroll-behavior`); con movimiento reducido, siempre inmediato.
    function onAnchorClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const href = link?.getAttribute("href") ?? null;
      const id = previewAnchorId(href);
      const target = id ? document.getElementById(id) : null;
      if (!href || !target) return;
      event.preventDefault();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ block: "start", behavior: reduce ? "instant" : "auto" });
      if (window.location.hash !== href) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search + href);
      }
    }

    // Escape sin consumir (ni por la plantilla ni por un `<dialog>`/popover nativo abierto).
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (hasNativeLayerOpen()) return;
      window.parent.postMessage(previewEscapeMessage(), window.location.origin);
    }

    window.addEventListener("click", onAnchorClick);
    if (isEmbedded()) window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("click", onAnchorClick);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // En el teléfono del panel no hay barra de scroll (como en un móvil); abierta directamente, sí.
  useEffect(() => {
    if (!isEmbedded()) return;
    const root = document.documentElement;
    const previous = root.style.scrollbarWidth;
    root.style.scrollbarWidth = "none";
    return () => {
      root.style.scrollbarWidth = previous;
    };
  }, []);

  const previewMenu = useMemo(
    () => ({ ...menu, business: applyPreviewDraft(menu.business, draft) }),
    [menu, draft],
  );
  const template = resolveMenuTemplate(previewMenu.business.templateId);

  // Plantilla nueva ya montada: arriba del todo, como al abrir la carta.
  const shownTemplateRef = useRef(template);
  useLayoutEffect(() => {
    if (shownTemplateRef.current === template) return;
    shownTemplateRef.current = template;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [template]);

  return (
    // Si el registro carga las plantillas en diferido, `PublicMenu` suspende al cambiar de plantilla.
    // El límite ya está revelado y los cambios llegan en `startTransition`: React mantiene la carta
    // anterior en pantalla hasta que la nueva está lista. Al cargar, el límite llega del servidor
    // y se queda deshidratado (con su HTML) hasta que carga la plantilla; `ReadySignal` espera a
    // eso para pedir el borrador, así que el `fallback` no se llega a ver.
    <Suspense fallback={null}>
      <ReadySignal sample={sample} />
      <PublicMenu
        key={template}
        menu={previewMenu}
        lang={lang}
        allergenCatalog={allergenCatalog}
        // Sin borrador: el logo guardado (`undefined`). Con borrador: el suyo (URL pública, `blob:` o ninguno).
        logoUrl={draft ? draft.logoUrl : undefined}
      />
    </Suspense>
  );
}
