"use client";

import type { MenuFont } from "@cartela/shared/business";
import { CircleCheckIcon, EyeIcon } from "lucide-react";
import { Suspense, type ReactNode } from "react";

import { ComingSoonBadge } from "@/components/common/coming-soon-badge";
import { MENU_THUMBNAIL_COMPONENTS } from "@/components/public-menu/templates/thumbnails";
import { Badge } from "@/components/ui/badge";
import { comingSoonThumbnail, type ComingSoonThumbnail } from "@/lib/design/coming-soon-templates";
import { deriveMenuColors } from "@/lib/menu-colors";
import { getMenuTemplateGround, resolveMenuDesign, type MenuTemplateId } from "@/lib/public-menu/template";
import { templateGallery } from "@/lib/settings/template-picker";
import type { TemplateOption } from "@/lib/settings/validation";
import { cn } from "@/lib/utils";

/** Colores elegidos en el borrador; cada miniatura los deriva con la paleta de SU plantilla. */
export type TemplatePickerColors = {
  primary: string;
  accent: string | null;
  background: string | null;
};

const CARD =
  "relative flex h-full w-full flex-col gap-2 rounded-[16px] border bg-card p-2 text-left transition-colors outline-none";
const CARD_SELECTED = "border-2 border-primary bg-primary-soft p-[7px]";
const THUMB = "relative h-[132px] w-full overflow-hidden rounded-[10px]";

/**
 * Galería de plantillas de «Diseño de la carta» (Pencil S1V8xA y o5u4c; spec rediseno-v4 D5/D6):
 *
 * - **Disponibles** (gratuitas del catálogo): radios. La miniatura la pinta la plantilla
 *   (`MENU_THUMBNAIL_COMPONENTS`, con los colores y la letra del borrador). Si la web aún no la
 *   sabe pintar, miniatura genérica y radio deshabilitado. «En uso» marca la guardada.
 * - **Más plantillas · Próximamente** (`is_premium`): botones con un ojo que muestran la plantilla
 *   en la vista previa (con un aviso, D6). Nunca se aplican; sin precios ni planes.
 *
 * Qué va en cada grupo: `templateGallery` (lib/settings/template-picker.ts).
 */
export function TemplatePicker({
  templates,
  value,
  savedId,
  viewing,
  onChange,
  onView,
  colors,
  font = null,
  businessName,
  logoUrl,
  error,
}: {
  templates: readonly TemplateOption[];
  /** Plantilla del borrador. */
  value: string;
  /** Plantilla guardada («En uso»). */
  savedId: string;
  /** Plantilla «Próximamente» que se está mirando, o `null`. */
  viewing: string | null;
  onChange: (id: string) => void;
  onView: (id: string) => void;
  colors: TemplatePickerColors;
  /** Letra de los títulos del borrador; `null` = la de cada plantilla. */
  font?: MenuFont | null;
  businessName: string;
  logoUrl: string | null;
  error?: string | null;
}) {
  const { available, comingSoon } = templateGallery(templates);

  return (
    <div className="flex flex-col gap-5">
      <fieldset aria-describedby={error ? "plantilla-error" : undefined} className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
        <legend className="mb-3 text-sm">
          <span className="font-bold">Disponibles</span>
          <span className="text-muted-foreground"> · elige una</span>
        </legend>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {available.map(({ option, implemented }) => {
            const selected = viewing === null && option.id === value;
            const inUse = option.id === savedId;
            return (
              <li key={option.id}>
                <label
                  className={cn(
                    CARD,
                    "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
                    implemented ? "cursor-pointer hover:border-border-strong" : "cursor-not-allowed",
                    selected && CARD_SELECTED,
                  )}
                >
                  <input
                    type="radio"
                    name="plantilla"
                    value={option.id}
                    checked={option.id === value}
                    disabled={!implemented}
                    onChange={() => onChange(option.id)}
                    className="sr-only"
                  />
                  <div className={THUMB}>
                    {implemented ? (
                      <TemplateThumbnail
                        id={implemented}
                        colors={colors}
                        font={font}
                        businessName={businessName}
                        logoUrl={logoUrl}
                      />
                    ) : (
                      <GenericThumbnail />
                    )}
                    {selected ? (
                      <CircleCheckIcon
                        aria-hidden="true"
                        className="absolute top-2 right-2 size-[22px] rounded-full bg-card text-primary"
                      />
                    ) : null}
                  </div>
                  <CardFooter name={option.name} description={option.description}>
                    {inUse ? <Badge variant="success">En uso</Badge> : null}
                  </CardFooter>
                  {!implemented ? <span className="sr-only">(todavía no disponible)</span> : null}
                </label>
              </li>
            );
          })}
        </ul>
        {error ? (
          <p id="plantilla-error" className="text-[13px] font-semibold text-destructive">
            {error}
          </p>
        ) : null}
      </fieldset>

      {comingSoon.length > 0 ? (
        <section aria-labelledby="plantillas-proximas" className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 id="plantillas-proximas" className="text-sm font-bold">
                Más plantillas
              </h3>
              <ComingSoonBadge reason="membership" />
            </div>
            <p id="plantillas-proximas-ayuda" className="text-[13px] text-muted-foreground">
              Puedes echarles un vistazo, pero aún no aplicarlas.
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {comingSoon.map((option) => {
              const isViewing = viewing === option.id;
              return (
                <li key={option.id}>
                  <button
                    type="button"
                    aria-pressed={isViewing}
                    aria-describedby="plantillas-proximas-ayuda"
                    onClick={() => onView(option.id)}
                    className={cn(
                      CARD,
                      "cursor-pointer hover:border-border-strong focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2",
                      isViewing && CARD_SELECTED,
                    )}
                  >
                    <div className={THUMB}>
                      <StaticThumbnail thumbnail={comingSoonThumbnail(option.id)} />
                    </div>
                    <CardFooter name={option.name} description={option.description}>
                      <EyeIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    </CardFooter>
                    <span className="sr-only">: ver en la vista previa (próximamente)</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function CardFooter({ name, description, children }: { name: string; description: string | null; children?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center justify-between gap-2 px-1 py-0.5">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[15px] font-bold">{name}</span>
        {description ? <span className="truncate text-xs text-muted-foreground">{description}</span> : null}
      </span>
      {children}
    </span>
  );
}

function TemplateThumbnail({
  id,
  colors,
  font,
  businessName,
  logoUrl,
}: {
  id: MenuTemplateId;
  colors: TemplatePickerColors;
  font: MenuFont | null;
  businessName: string;
  logoUrl: string | null;
}) {
  const design = resolveMenuDesign(id, { ...colors, font });
  const Thumbnail = MENU_THUMBNAIL_COMPONENTS[id];
  if (!Thumbnail) return <GenericThumbnail />;
  return (
    // Carga diferida: mientras llega, la genérica (mismo tamaño, sin saltos de maquetación).
    <Suspense fallback={<GenericThumbnail />}>
      <Thumbnail
        colors={deriveMenuColors(design.primary, {
          ground: getMenuTemplateGround(id),
          accent: design.accent,
          background: design.background,
        })}
        font={design.font}
        name={businessName}
        logoUrl={logoUrl}
      />
    </Suspense>
  );
}

/** Miniatura genérica: plantilla sin diseño en la web todavía o mientras carga la suya. */
function GenericThumbnail() {
  return (
    <div aria-hidden="true" className="flex size-full flex-col gap-[5px] bg-muted p-2.5">
      <span className="h-[9px] w-[50px] rounded-xs bg-border-strong" />
      <span className="h-1 w-20 rounded-xs bg-border" />
      {[0, 1, 2].map((row) => (
        <span key={row} className="flex items-center justify-between gap-1.5 pt-1.5">
          <span className="flex flex-col gap-[3px]">
            <span className="h-[5px] w-[52px] rounded-xs bg-border-strong" />
            <span className="h-[3px] w-[70px] rounded-xs bg-border" />
          </span>
          <span className="size-5 rounded-[4px] bg-border" />
        </span>
      ))}
    </div>
  );
}

/** Esquema estático de una plantilla «Próximamente» (paleta propia; ver coming-soon-templates.ts). */
function StaticThumbnail({ thumbnail }: { thumbnail: ComingSoonThumbnail | null }) {
  if (!thumbnail) return <GenericThumbnail />;
  const { layout, background, ink, soft, photo } = thumbnail;
  return (
    <div aria-hidden="true" className="flex size-full flex-col gap-[5px] p-2.5" style={{ backgroundColor: background }}>
      {layout === "photo" ? (
        <>
          <span className="h-10 w-full rounded-[6px]" style={{ backgroundColor: photo }} />
          <span className="mt-1 h-1 w-3/4 rounded-xs" style={{ backgroundColor: ink }} />
          <span className="h-1 w-3/5 rounded-xs" style={{ backgroundColor: soft }} />
          <span className="h-1 w-2/3 rounded-xs" style={{ backgroundColor: soft }} />
        </>
      ) : (
        <>
          <span className="h-[9px] w-[60px] rounded-xs" style={{ backgroundColor: ink }} />
          {[0, 1, 2, 3].map((row) => (
            <span key={row} className={cn("flex items-center justify-between gap-2", layout === "rows" ? "pt-2" : "pt-1")}>
              <span className="h-1 w-14 rounded-xs" style={{ backgroundColor: soft }} />
              <span className="h-1 w-3.5 rounded-xs" style={{ backgroundColor: soft }} />
            </span>
          ))}
        </>
      )}
    </div>
  );
}
