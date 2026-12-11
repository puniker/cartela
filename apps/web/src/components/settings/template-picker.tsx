"use client";

import type { MenuFont } from "@cartela/shared/business";
import { useRef, useState } from "react";
import { CheckIcon, LockIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { MenuColors } from "@/lib/menu-colors";
import { isMenuTemplateId, type TemplateOption } from "@/lib/settings/validation";
import { cn } from "@/lib/utils";

import { PremiumTemplateDialog } from "./premium-template-dialog";
import { TemplatePreview } from "./template-preview";

/**
 * Rejilla de plantillas (design/plantillas-carta.md §6). Las gratuitas son radios;
 * las premium, botones `aria-disabled` que abren una hoja informativa.
 */
export function TemplatePicker({
  templates,
  value,
  onChange,
  colors,
  font = null,
  businessName,
  logoUrl,
  error,
  hideLegend = false,
}: {
  templates: TemplateOption[];
  value: string;
  onChange: (id: string) => void;
  /** Colores del borrador (principal, acento y fondo): las miniaturas los reflejan en vivo. */
  colors: MenuColors;
  /** Tipografía de los títulos del borrador; `null` = la de cada plantilla. */
  font?: MenuFont | null;
  businessName: string;
  logoUrl: string | null;
  error?: string | null;
  /** El título de la tarjeta ya dice «Plantilla»: el `legend` pasa a `sr-only`. */
  hideLegend?: boolean;
}) {
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const [premiumName, setPremiumName] = useState("");
  const [premiumOpen, setPremiumOpen] = useState(false);

  return (
    <fieldset aria-describedby={error ? "plantilla-error" : undefined}>
      <legend className={hideLegend ? "sr-only" : "mb-3 text-sm font-medium"}>Plantilla</legend>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {templates.map((template) => {
          const premium = template.is_premium || !isMenuTemplateId(template.id);
          const selected = !premium && template.id === value;

          const thumbnail =
            !premium && isMenuTemplateId(template.id) ? (
              <TemplatePreview
                compact
                template={template.id}
                colors={colors}
                font={font}
                name={businessName}
                logoUrl={logoUrl}
              />
            ) : (
              <div aria-hidden="true" className="flex h-full items-center justify-center bg-muted p-2">
                <span className="text-center text-xl font-semibold tracking-tight text-muted-foreground">{template.name}</span>
              </div>
            );

          const body = (
            <>
              <div className="relative aspect-[3/4] overflow-hidden rounded-md border">
                {thumbnail}
                {selected ? (
                  <Badge className="absolute top-1.5 left-1.5">
                    <CheckIcon aria-hidden="true" />
                    En uso
                  </Badge>
                ) : null}
                {premium ? (
                  <Badge className="absolute top-1.5 right-1.5">
                    <LockIcon aria-hidden="true" />
                    Pro
                  </Badge>
                ) : null}
              </div>
              <span className="mt-2 block text-sm font-medium">{template.name}</span>
              {template.description ? (
                <span className="block text-sm text-muted-foreground">{template.description}</span>
              ) : null}
              {premium ? <span className="mt-1 block text-sm text-muted-foreground">Disponible en el plan de pago</span> : null}
            </>
          );

          const cardBase = "flex h-full min-h-11 w-full flex-col rounded-lg bg-card p-2 text-left transition-colors";

          return (
            <li key={template.id}>
              {premium ? (
                <button
                  type="button"
                  aria-disabled="true"
                  aria-label={`${template.name}, plantilla del plan de pago, no disponible`}
                  aria-haspopup="dialog"
                  onClick={(event) => {
                    openerRef.current = event.currentTarget;
                    setPremiumName(template.name);
                    setPremiumOpen(true);
                  }}
                  className={cn(
                    cardBase,
                    "cursor-pointer border border-dashed border-input outline-none hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring",
                  )}
                >
                  {body}
                </button>
              ) : (
                <label
                  className={cn(
                    cardBase,
                    "cursor-pointer border has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring",
                    selected ? "border-primary bg-accent ring-1 ring-primary" : "border-border hover:bg-accent/50",
                  )}
                >
                  <input
                    type="radio"
                    name="template"
                    value={template.id}
                    checked={selected}
                    onChange={() => onChange(template.id)}
                    className="sr-only"
                  />
                  {body}
                </label>
              )}
            </li>
          );
        })}
      </ul>
      {error ? (
        <p id="plantilla-error" className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      <PremiumTemplateDialog
        open={premiumOpen}
        onOpenChange={setPremiumOpen}
        returnFocusRef={openerRef}
        templateName={premiumName}
      />
    </fieldset>
  );
}
