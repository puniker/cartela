/**
 * Protocolo `postMessage` entre Diseño (`/panel/diseno`) y la vista previa en iframe
 * (`/vista-previa`), specs/plantillas-carta-v2/spec.md §8.2. Puro: válido en cliente y en tests.
 *
 * Los dos lados comprueban ANTES `event.origin === window.location.origin` y la fuente
 * (`event.source === window.parent` en el iframe; `=== iframe.contentWindow` en el panel).
 * `parsePreviewMessage` valida además el contenido: nunca se usa `event.data` sin pasar por aquí.
 */
import { MENU_FONTS, type MenuFont } from "@cartela/shared/business";
import { isAppLanguage, type AppLanguage } from "@cartela/shared/languages";

import { normalizeOptionalHex } from "@/lib/menu-colors";
import { isMenuTemplateId, type MenuTemplateId } from "@/lib/public-menu/template";
import type { PublicMenuBusiness } from "@/lib/public-menu/types";

export const PREVIEW_PROTOCOL_VERSION = 1;

export const PREVIEW_DRAFT_MESSAGE = "cartela:preview:draft";
export const PREVIEW_READY_MESSAGE = "cartela:preview:ready";
export const PREVIEW_ESCAPE_MESSAGE = "cartela:preview:escape";

/** Diseño del borrador, ya normalizado. */
export type DesignPreviewDraft = {
  template: MenuTemplateId;
  /** `#RRGGBB` en mayúsculas. */
  primary: string;
  /** `#RRGGBB` en mayúsculas o `null` (= automático). */
  accent: string | null;
  /** `#RRGGBB` en mayúsculas o `null` (= automático). */
  background: string | null;
  /** `null` = la de la plantilla. */
  font: MenuFont | null;
  /** URL pública del logo, `blob:` del mismo origen o `null` (sin logo). */
  logoUrl: string | null;
};

/** Panel → iframe: el borrador actual (y, opcional, el idioma que debe mostrar). */
export type PreviewDraftMessage = {
  type: typeof PREVIEW_DRAFT_MESSAGE;
  version: typeof PREVIEW_PROTOCOL_VERSION;
  draft: DesignPreviewDraft;
  lang?: AppLanguage;
};

/**
 * Iframe → panel: al montar y tras cada recarga; el panel responde con el borrador actual.
 * `sample`: la carta real está vacía y la vista previa muestra la de ejemplo (el panel lo avisa).
 */
export type PreviewReadyMessage = {
  type: typeof PREVIEW_READY_MESSAGE;
  version: typeof PREVIEW_PROTOCOL_VERSION;
  sample: boolean;
};

/**
 * Iframe → panel: Escape pulsado dentro de la vista previa y que la plantilla no ha consumido
 * (`defaultPrevented`). El teclado dentro del iframe no llega al panel: así la hoja de móvil se
 * cierra con Escape aunque el foco esté en la carta. La columna lateral (`lg`) lo ignora.
 */
export type PreviewEscapeMessage = {
  type: typeof PREVIEW_ESCAPE_MESSAGE;
  version: typeof PREVIEW_PROTOCOL_VERSION;
};

export type PreviewMessage = PreviewDraftMessage | PreviewReadyMessage | PreviewEscapeMessage;

export type PreviewMessageContext = {
  /** `window.location.origin` (el iframe y el panel comparten origen). */
  origin: string;
  /** `NEXT_PUBLIC_API_PUBLIC_URL` sin barra final (`getApiPublicUrl()`), o `null` si no está configurada. */
  apiPublicUrl: string | null;
};

const MAX_URL_LENGTH = 2048;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `null`/ausente → `null`; `#RRGGBB` válido → normalizado; cualquier otra cosa → `undefined` (no válido). */
function optionalHex(value: unknown): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  return normalizeOptionalHex(value) ?? undefined;
}

/**
 * Logo admitido: `null`, `blob:<origin>/<id>` o `<apiPublicUrl>/files/logos/…`. Sin espacios,
 * comillas, `\`, `..` ni nada que no sea una URL corriente.
 */
function logoUrlOf(value: unknown, { origin, apiPublicUrl }: PreviewMessageContext): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || value.length > MAX_URL_LENGTH) return undefined;
  if (/[\s"'<>\\`]/.test(value) || value.includes("..")) return undefined;

  const blobPrefix = `blob:${origin}/`;
  if (value.startsWith(blobPrefix)) {
    return /^[A-Za-z0-9-]+$/.test(value.slice(blobPrefix.length)) ? value : undefined;
  }

  if (apiPublicUrl) {
    const filesPrefix = `${apiPublicUrl.replace(/\/+$/, "")}/files/logos/`;
    if (value.startsWith(filesPrefix) && value.length > filesPrefix.length) return value;
  }
  return undefined;
}

function parseDraft(value: unknown, context: PreviewMessageContext): DesignPreviewDraft | null {
  if (!isRecord(value)) return null;
  if (!isMenuTemplateId(value.template)) return null;

  const primary = typeof value.primary === "string" ? normalizeOptionalHex(value.primary) : null;
  if (!primary) return null;

  const accent = optionalHex(value.accent);
  const background = optionalHex(value.background);
  if (accent === undefined || background === undefined) return null;

  const font = value.font ?? null;
  if (font !== null && !(MENU_FONTS as readonly unknown[]).includes(font)) return null;

  const logoUrl = logoUrlOf(value.logoUrl, context);
  if (logoUrl === undefined) return null;

  return { template: value.template, primary, accent, background, font: font as MenuFont | null, logoUrl };
}

/**
 * Valida y normaliza un mensaje recibido. Devuelve un objeto NUEVO (sin propiedades de más) o
 * `null` si no es un mensaje del protocolo o algo no es válido (versión, plantilla implementada,
 * colores, tipografía de `MENU_FONTS`, logo o idioma).
 */
export function parsePreviewMessage(data: unknown, context: PreviewMessageContext): PreviewMessage | null {
  if (!isRecord(data) || data.version !== PREVIEW_PROTOCOL_VERSION) return null;

  if (data.type === PREVIEW_READY_MESSAGE) {
    return { type: PREVIEW_READY_MESSAGE, version: PREVIEW_PROTOCOL_VERSION, sample: data.sample === true };
  }

  if (data.type === PREVIEW_ESCAPE_MESSAGE) {
    return { type: PREVIEW_ESCAPE_MESSAGE, version: PREVIEW_PROTOCOL_VERSION };
  }

  if (data.type === PREVIEW_DRAFT_MESSAGE) {
    const draft = parseDraft(data.draft, context);
    if (!draft) return null;
    if (data.lang === undefined) return { type: PREVIEW_DRAFT_MESSAGE, version: PREVIEW_PROTOCOL_VERSION, draft };
    if (!isAppLanguage(data.lang)) return null;
    return { type: PREVIEW_DRAFT_MESSAGE, version: PREVIEW_PROTOCOL_VERSION, draft, lang: data.lang };
  }

  return null;
}

/** Lo mínimo de un `MessageEvent` que hace falta para validarlo (así se prueba sin DOM). */
export type PreviewEventLike = { origin: string; source: unknown; data: unknown };

/**
 * Valida un `MessageEvent` completo: mismo origen (`context.origin`, que es
 * `window.location.origin`), la fuente esperada (`window.parent` en el iframe,
 * `iframe.contentWindow` en el panel; nunca `null`) y el contenido (`parsePreviewMessage`).
 * Cualquier otra cosa → `null`, y se ignora.
 */
export function acceptPreviewEvent(
  event: PreviewEventLike,
  expectedSource: unknown,
  context: PreviewMessageContext,
): PreviewMessage | null {
  if (event.origin !== context.origin) return null;
  if (expectedSource === null || expectedSource === undefined || event.source !== expectedSource) return null;
  return parsePreviewMessage(event.data, context);
}

export function previewReadyMessage(sample: boolean): PreviewReadyMessage {
  return { type: PREVIEW_READY_MESSAGE, version: PREVIEW_PROTOCOL_VERSION, sample };
}

export function previewEscapeMessage(): PreviewEscapeMessage {
  return { type: PREVIEW_ESCAPE_MESSAGE, version: PREVIEW_PROTOCOL_VERSION };
}

/**
 * Panel → iframe. Solo el borrador (y, si se pasa, el idioma que debe mostrar): nada más del
 * panel sale hacia la vista previa. El idioma se manda solo cuando el panel lo elige (selector
 * de idioma o recarga), no con cada cambio del borrador: así no deshace el que el cliente haya
 * elegido dentro de la carta.
 */
export function previewDraftMessage(draft: DesignPreviewDraft, lang?: AppLanguage): PreviewDraftMessage {
  const { template, primary, accent, background, font, logoUrl } = draft;
  const message: PreviewDraftMessage = {
    type: PREVIEW_DRAFT_MESSAGE,
    version: PREVIEW_PROTOCOL_VERSION,
    draft: { template, primary, accent, background, font, logoUrl },
  };
  if (lang !== undefined) message.lang = lang;
  return message;
}

/** El negocio de la carta con el diseño del borrador (el logo va aparte, como `logoUrl` de `PublicMenu`). */
export function applyPreviewDraft(business: PublicMenuBusiness, draft: DesignPreviewDraft | null): PublicMenuBusiness {
  if (!draft) return business;
  return {
    ...business,
    templateId: draft.template,
    primaryColor: draft.primary,
    accentColor: draft.accent,
    backgroundColor: draft.background,
    fontFamily: draft.font,
  };
}

/** Qué hace la vista previa con un clic en un enlace de la carta. */
export type PreviewLinkAction =
  | { kind: "allow" }
  | { kind: "language"; lang: AppLanguage }
  | { kind: "block" };

/**
 * Dentro de la vista previa ningún enlace navega fuera:
 * - anclas de la propia página (`#…`): las gestiona la plantilla (vistas, categorías);
 * - selector de idioma (`data-menu-lang` con un idioma activo): cambia el idioma en el estado;
 * - todo lo demás (otro idioma, la carta pública, Cartela, enlaces externos): se bloquea.
 */
export function previewLinkAction(
  link: { href: string | null; lang: string | undefined },
  enabledLanguages: readonly AppLanguage[],
): PreviewLinkAction {
  if (link.lang !== undefined) {
    return isAppLanguage(link.lang) && enabledLanguages.includes(link.lang)
      ? { kind: "language", lang: link.lang }
      : { kind: "block" };
  }
  if (link.href !== null && link.href.startsWith("#")) return { kind: "allow" };
  return { kind: "block" };
}

/**
 * Id del elemento al que apunta un ancla de la página (`#cat-1` → `cat-1`, decodificado), o
 * `null` si no es un ancla (`/c/…`, `?a=1`), está vacía (`#`) o no se puede decodificar.
 * El host la usa para desplazarse sin añadir una entrada al historial.
 */
export function previewAnchorId(href: string | null): string | null {
  if (href === null || !href.startsWith("#") || href.length < 2) return null;
  try {
    return decodeURIComponent(href.slice(1));
  } catch {
    return null;
  }
}
