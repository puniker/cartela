"use client";

import { isAppLanguage } from "@cartela/shared/languages";
import { useEffect } from "react";

import { MENU_LANG_COOKIE, ONE_YEAR_SECONDS } from "@/lib/cookies";

import { setupMenuViews } from "./menu-views";

/*
 * Única isla de cliente de la carta (no pinta nada). Todo funciona sin ella; añade:
 * 1. Cookie `carta_lang` al elegir idioma (el proxy la lee en `/c/<slug>` en el próximo escaneo)
 *    y, si la fila de idiomas no cabe, la desplaza lo justo para que se vea el idioma actual
 *    (con desvanecido al inicio cuando hay idiomas ocultos a la izquierda).
 * 2. Categoría activa en la barra sticky según el scroll; con `data-menu-tabs` (Mantel), pestañas
 *    que muestran solo la sección elegida.
 * 3. Oculta el hueco de las fotos que no cargan.
 * 4. Vistas (hojas y pantallas completas): foco, Escape, fondo inert y «atrás» (./menu-views.ts).
 */

/** Ancho del desvanecido de los bordes (`.pm-fade-*` en public-menu.css: 1.5rem). */
const FADE_PX = 24;

function rememberLanguage(code: string) {
  if (!isAppLanguage(code)) return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${MENU_LANG_COOKIE}=${code}; Path=/c; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
}

function hideBrokenPhoto(img: HTMLImageElement) {
  const photo = img.closest<HTMLElement>("[data-dish-photo]");
  if (!photo) return;
  photo.hidden = true;
  // El plato (`[data-dish]`) o el bloque que muestra la foto de otra forma (portada, ficha) pasa
  // a su versión sin foto: las plantillas lo estilan con `data-photo`.
  photo.parentElement?.closest<HTMLElement>("[data-photo]")?.removeAttribute("data-photo");
}

export function MenuEnhancements({ rootId }: { rootId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const controller = new AbortController();
    const { signal } = controller;

    // 1: cookie del idioma elegido.
    root.addEventListener(
      "click",
      (event) => {
        const target = event.target as Element | null;
        const link = target?.closest<HTMLAnchorElement>("a[data-menu-lang]");
        if (link?.dataset.menuLang) rememberLanguage(link.dataset.menuLang);
      },
      { signal },
    );
    const langs = root.querySelector<HTMLElement>("[data-menu-langs]");
    if (langs) {
      // Lo mínimo para que se vea el idioma actual (como `inline: "nearest"`, sin tocar el scroll
      // vertical): así los primeros idiomas no quedan escondidos sin necesidad.
      const currentLang = langs.querySelector<HTMLElement>("a[aria-current='true']");
      if (currentLang) {
        const right = currentLang.offsetLeft - langs.offsetLeft + currentLang.offsetWidth;
        if (right > langs.clientWidth) langs.scrollLeft = right - langs.clientWidth + FADE_PX;
      }
      // Desvanecido al inicio (`.pm-fade-start`) solo cuando hay idiomas escondidos a la izquierda.
      const syncFadeStart = () => langs.toggleAttribute("data-scrolled", langs.scrollLeft > 0);
      langs.addEventListener("scroll", syncFadeStart, { passive: true, signal });
      syncFadeStart();
    }

    // 2: categoría activa.
    const nav = root.querySelector<HTMLElement>("[data-menu-nav]");
    const links = nav ? [...nav.querySelectorAll<HTMLAnchorElement>("a[href^='#']")] : [];
    const sections = links
      .map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))))
      .filter((section): section is HTMLElement => section !== null);

    if (nav && nav.hasAttribute("data-menu-tabs") && sections.length === links.length && links.length > 1) {
      // Pestañas que sustituyen el contenido (Mantel): solo se muestra la sección elegida. Sin JS
      // se ven todas (el servidor las marca `hidden` y un <noscript> las muestra) y los enlaces son anclas.
      const select = (index: number, adjustScroll: boolean) => {
        sections.forEach((section, i) => {
          section.hidden = i !== index;
        });
        links.forEach((link, i) => {
          if (i === index) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        });
        const link = links[index];
        if (link) {
          const left = link.offsetLeft - nav.offsetLeft;
          if (left < nav.scrollLeft || left + link.offsetWidth > nav.scrollLeft + nav.clientWidth) {
            nav.scrollTo({ left: Math.max(0, left - 16) });
          }
        }
        // Si la página estaba más abajo de donde empieza el contenido, vuelve ahí (sin ancla).
        const header = root.querySelector("header");
        if (adjustScroll && header) {
          const start = header.getBoundingClientRect().bottom + window.scrollY;
          if (window.scrollY > start) window.scrollTo({ top: start });
        }
      };
      const fromHash = () => {
        const id = decodeURIComponent(window.location.hash.slice(1));
        return sections.findIndex((section) => section.id === id);
      };
      select(Math.max(0, fromHash()), false);
      nav.addEventListener(
        "click",
        (event) => {
          const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href^='#']");
          const index = link ? links.indexOf(link) : -1;
          if (index < 0) return;
          event.preventDefault();
          select(index, true);
          window.history.replaceState(null, "", link!.hash);
        },
        { signal },
      );
      window.addEventListener(
        "hashchange",
        () => {
          const index = fromHash();
          if (index >= 0) select(index, true);
        },
        { signal },
      );
    } else if (nav && sections.length === links.length && links.length > 1) {
      let activeIndex = -1;
      let frame = 0;
      const setActive = (index: number) => {
        if (index === activeIndex) return;
        activeIndex = index;
        links.forEach((link, i) => {
          if (i === index) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        });
        // Mantiene visible el chip activo sin mover la página en vertical.
        const link = links[index];
        if (link) {
          const left = link.offsetLeft - nav.offsetLeft;
          if (left < nav.scrollLeft || left + link.offsetWidth > nav.scrollLeft + nav.clientWidth) {
            nav.scrollTo({ left: Math.max(0, left - 16) });
          }
        }
      };
      const update = () => {
        frame = 0;
        const offset = nav.getBoundingClientRect().bottom + 16;
        let index = 0;
        sections.forEach((section, i) => {
          if (section.getBoundingClientRect().top <= offset) index = i;
        });
        // Al final de la página, la última categoría aunque sea corta.
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
          index = sections.length - 1;
        }
        setActive(index);
      };
      const schedule = () => {
        if (!frame) frame = window.requestAnimationFrame(update);
      };
      window.addEventListener("scroll", schedule, { passive: true, signal });
      window.addEventListener("resize", schedule, { passive: true, signal });
      nav.addEventListener(
        "click",
        (event) => {
          const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[href^='#']");
          const index = link ? links.indexOf(link) : -1;
          if (index >= 0) setActive(index);
        },
        { signal },
      );
      signal.addEventListener("abort", () => {
        if (frame) window.cancelAnimationFrame(frame);
      });
      update();
    }

    // 3: fotos rotas (las que fallaron antes de hidratar y las que fallen después).
    root.querySelectorAll<HTMLImageElement>("[data-dish-photo] img").forEach((img) => {
      if (img.complete && img.naturalWidth === 0 && img.currentSrc) hideBrokenPhoto(img);
    });
    root.addEventListener(
      "error",
      (event) => {
        if (event.target instanceof HTMLImageElement) hideBrokenPhoto(event.target);
      },
      { capture: true, signal },
    );

    // 4: vistas (hoja de idiomas, categorías y fichas a pantalla completa).
    setupMenuViews(root, signal);

    return () => controller.abort();
  }, [rootId]);

  return null;
}
