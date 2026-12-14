"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { RotateCcwIcon } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  acceptPreviewEvent,
  PREVIEW_ESCAPE_MESSAGE,
  PREVIEW_READY_MESSAGE,
  previewDraftMessage,
  type DesignPreviewDraft,
} from "@/lib/design/preview-protocol";
import { getApiPublicUrl } from "@/lib/env";
import { cn } from "@/lib/utils";

/** Pantalla de un móvil corriente (CSS px): la carta se ve con sus media queries de móvil. */
export const PREVIEW_SCREEN = { width: 390, height: 844 } as const;
/** Grosor del marco, en las mismas unidades (se escala con todo el teléfono). */
const BEZEL = 12;
const PHONE_WIDTH = PREVIEW_SCREEN.width + BEZEL * 2;
const PHONE_HEIGHT = PREVIEW_SCREEN.height + BEZEL * 2;

/** Sin `ready` tras cargar el documento: sesión caducada (redirige a una página no incrustable) o error. */
const READY_TIMEOUT_MS = 8000;

/**
 * Ancho del teléfono:
 * - `column`: columna lateral de `lg`. Además de su ancho, cabe en el alto de la pantalla (lo que
 *   deja libre el resto de la columna, unos 14rem) y nunca baja de 16rem;
 * - `full`: hoja de móvil, a todo el ancho, sin pasar del tamaño real (escala 1);
 * - `screen`: «Ver como cliente», cabe en el alto de la pantalla bajo su barra (unos 9rem con
 *   márgenes), sin pasar del tamaño real ni bajar de 16rem;
 * - `bare`: sin teléfono (móvil, la pantalla ya es un móvil): el iframe ocupa su contenedor a
 *   tamaño real, sin marco ni escala.
 */
const FIT = {
  column: "max-w-[max(16rem,calc((100svh-19rem)*0.477))]",
  full: "max-w-[414px]",
  screen: "max-w-[min(414px,max(16rem,calc((100svh-9rem)*0.477)))]",
  bare: "",
} as const;

type Status = "loading" | "ready" | "error";

/**
 * Teléfono con la vista previa realista (specs/plantillas-carta-v2/spec.md §8.3): un `iframe` de
 * 390 × 844 px a `/vista-previa` (o `src`), escalado con `transform: scale()` al ancho disponible.
 * Con `fit="bare"`, solo el iframe a tamaño real ocupando su contenedor (móvil, «Ver como cliente»).
 *
 * Protocolo (lib/design/preview-protocol.ts): el iframe envía `ready` cuando la carta está
 * hidratada (y tras cada recarga); aquí se acepta solo si viene del mismo origen y de ESTE iframe,
 * y se responde con el borrador. `escape` (Escape dentro del iframe), con las mismas
 * comprobaciones, llama a `onEscape` (la hoja de móvil se cierra; sin `onEscape`, se ignora). Después, cada cambio del borrador se envía como mucho una vez por fotograma
 * (arrastrar un color genera muchos). `targetOrigin` siempre `window.location.origin`.
 * `lang` (selector de idioma del panel) va con la respuesta a `ready` y cuando cambia; no con cada
 * cambio del borrador, para no deshacer el idioma que se elija dentro de la carta.
 *
 * `overlay`: algo que tapa la pantalla (aviso «Próximamente», D6). El iframe sigue cargado
 * debajo (sin recargas al volver), pero `inert`: no se enfoca ni se usa.
 *
 * El marco es decorativo; el iframe se enfoca con Tab y se usa con el teclado como una página.
 */
export function PreviewPhone({
  active = true,
  draft,
  fit,
  lazy = false,
  onSampleChange,
  onEscape,
  lang,
  overlay,
  src = "/vista-previa",
  title = "Vista previa de tu carta",
}: {
  /** `false`: el teléfono sin iframe (vista previa oculta), con «Cargando…». */
  active?: boolean;
  draft: DesignPreviewDraft;
  fit: keyof typeof FIT;
  /** `loading="lazy"` (hoja de móvil). */
  lazy?: boolean;
  /** La vista previa muestra la carta de ejemplo (la real está vacía). */
  onSampleChange?: (sample: boolean) => void;
  /** Escape dentro de la vista previa que la carta no ha consumido (hoja de móvil: cerrarla). */
  onEscape?: () => void;
  /** Idioma que debe mostrar la carta (de los activos; si no, la vista previa lo ignora). */
  lang?: AppLanguage;
  /** Contenido que tapa la pantalla del teléfono (el iframe queda `inert` debajo). */
  overlay?: ReactNode;
  /** Página del iframe (una variante de `/vista-previa`, la única que se puede incrustar). */
  src?: string;
  /** Nombre accesible del iframe. */
  title?: string;
}) {
  const bare = fit === "bare";
  const wrapperRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  // Cambia al reintentar: vuelve a crear el iframe.
  const [frameKey, setFrameKey] = useState(0);

  // Último borrador, para responder a `ready` y para el envío por fotograma.
  const draftRef = useRef(draft);
  const readyRef = useRef(false);
  const frameRef = useRef(0);
  const onSampleChangeRef = useRef(onSampleChange);
  const onEscapeRef = useRef(onEscape);
  const langRef = useRef(lang);
  useLayoutEffect(() => {
    draftRef.current = draft;
    langRef.current = lang;
    onSampleChangeRef.current = onSampleChange;
    onEscapeRef.current = onEscape;
  });

  const postDraft = useCallback((withLang = false) => {
    const message = previewDraftMessage(draftRef.current, withLang ? langRef.current : undefined);
    iframeRef.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  // Escala: ancho del contenedor / ancho del teléfono (antes de pintar, sin saltos).
  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const measure = (width: number) => setScale(width > 0 ? width / PHONE_WIDTH : null);
    measure(wrapper.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) measure(entry.contentRect.width);
    });
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  // `ready` del iframe → listo y borrador actual. `escape` → `onEscape`.
  useEffect(() => {
    const context = { origin: window.location.origin, apiPublicUrl: getApiPublicUrl() };
    function onMessage(event: MessageEvent) {
      const message = acceptPreviewEvent(event, iframeRef.current?.contentWindow, context);
      if (message?.type === PREVIEW_ESCAPE_MESSAGE) {
        onEscapeRef.current?.();
        return;
      }
      if (message?.type !== PREVIEW_READY_MESSAGE) return;
      readyRef.current = true;
      postDraft(true);
      setStatus("ready");
      onSampleChangeRef.current?.(message.sample);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [postDraft]);

  // Cada cambio del borrador, como mucho una vez por fotograma (con el último valor).
  const { template, primary, accent, background, font, logoUrl } = draft;
  useEffect(() => {
    if (!readyRef.current || frameRef.current) return;
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = 0;
      postDraft();
    });
  }, [template, primary, accent, background, font, logoUrl, postDraft]);
  useEffect(() => () => window.cancelAnimationFrame(frameRef.current), []);

  // Idioma elegido en el panel: se manda en cuanto cambia (con el borrador actual).
  useEffect(() => {
    if (readyRef.current && lang) postDraft(true);
  }, [lang, postDraft]);

  // Documento cargado sin `ready` en un tiempo razonable → error con «Reintentar».
  const timeoutRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timeoutRef.current), []);
  function handleLoad() {
    window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      setStatus((current) => (current === "ready" ? current : "error"));
    }, READY_TIMEOUT_MS);
  }

  function retry() {
    window.clearTimeout(timeoutRef.current);
    readyRef.current = false;
    setStatus("loading");
    setFrameKey((key) => key + 1);
  }

  const iframe = active ? (
    <iframe
      key={frameKey}
      ref={iframeRef}
      src={src}
      title={title}
      width={bare ? undefined : PREVIEW_SCREEN.width}
      height={bare ? undefined : PREVIEW_SCREEN.height}
      loading={lazy ? "lazy" : undefined}
      onLoad={handleLoad}
      inert={overlay ? true : undefined}
      aria-hidden={overlay ? true : undefined}
      className={cn("block border-0", bare && "size-full")}
    />
  ) : null;
  // Hueco de la pantalla para los avisos (sin escalar): dentro del marco o, sin teléfono, todo.
  const screenBox = bare ? { inset: 0 } : { inset: BEZEL * (scale ?? 1), borderRadius: 44 * (scale ?? 1) };

  return (
    <div
      ref={wrapperRef}
      className={cn("relative mx-auto w-full", bare && "h-full", FIT[fit])}
      style={bare ? undefined : { aspectRatio: `${PHONE_WIDTH} / ${PHONE_HEIGHT}` }}
    >
      {bare ? (
        iframe
      ) : (
        <div
          className={cn("absolute top-0 left-0 origin-top-left", scale === null && "invisible")}
          style={{ width: PHONE_WIDTH, height: PHONE_HEIGHT, transform: `scale(${scale ?? 1})` }}
        >
          {/* Marco casi negro (`foreground`), como el teléfono del diseño. */}
          <div
            className="relative size-full rounded-[56px] bg-foreground shadow-xl ring-1 ring-foreground/10"
            style={{ padding: BEZEL }}
          >
            {/* Altavoz y cámara, en el marco: no tapan la carta (su barra sticky va arriba del todo). */}
            <div aria-hidden="true" className="absolute top-1 left-1/2 flex -translate-x-1/2 items-center gap-2">
              <span className="h-1 w-14 rounded-full bg-muted-foreground/50" />
              <span className="size-1 rounded-full bg-muted-foreground/50" />
            </div>

            <div className="relative size-full overflow-hidden rounded-[44px] bg-background">{iframe}</div>
          </div>
        </div>
      )}

      {/* Aviso que tapa la pantalla, sin escalar (textos a tamaño real). */}
      {overlay && scale !== null ? (
        <div
          className="absolute z-[1] flex flex-col items-center justify-center overflow-y-auto bg-card p-6 text-center"
          style={screenBox}
        >
          {overlay}
        </div>
      ) : null}

      {/* Carga y error, sobre la pantalla pero sin escalar (textos y botón a tamaño real). */}
      {!overlay && status !== "ready" && scale !== null ? (
        <div
          className="absolute flex flex-col items-center justify-center gap-3 bg-background p-6 text-center"
          style={screenBox}
        >
          {status === "loading" ? (
            <>
              <Spinner aria-hidden="true" role={undefined} aria-label={undefined} className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Cargando la vista previa…</p>
            </>
          ) : (
            <>
              <p className="text-sm">No hemos podido cargar la vista previa.</p>
              <Button type="button" variant="outline" onClick={retry}>
                <RotateCcwIcon aria-hidden="true" />
                Reintentar
              </Button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
