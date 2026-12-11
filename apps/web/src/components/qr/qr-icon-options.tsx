"use client";

import { QR_ICON_PRESETS, QR_ICON_SIZE_WARNING, type QrDesign, type QrIconKind, type QrIconPreset, type QrLegibility } from "@cartela/shared/qr";
import {
  BeerIcon,
  BookOpenIcon,
  CheckIcon,
  ChefHatIcon,
  CoffeeIcon,
  CroissantIcon,
  IceCreamConeIcon,
  MartiniIcon,
  PizzaIcon,
  UtensilsCrossedIcon,
  WineIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import {
  QR_ICON_PERCENT_MAX,
  QR_ICON_PERCENT_MIN,
  formatPercent,
  iconSizeToPercent,
  percentToIconSize,
} from "@/lib/qr-design/editor-state";
import { QR_ICON_PRESET_LABELS } from "@/lib/qr-design/icons";
import { cn } from "@/lib/utils";

import { LOGO_SETTINGS_HREF, QrIssueAlerts, qrPanelLinkClass } from "./qr-legibility";
import { QrRadioCards } from "./qr-radio-card";

/** Iconos de lucide para la rejilla (en el QR se usan los paths de `lib/qr-design/icons.ts`). */
const PRESET_ICONS: Record<QrIconPreset, LucideIcon> = {
  cubiertos: UtensilsCrossedIcon,
  copa: WineIcon,
  cafe: CoffeeIcon,
  cerveza: BeerIcon,
  coctel: MartiniIcon,
  carta: BookOpenIcon,
  pizza: PizzaIcon,
  "gorro-chef": ChefHatIcon,
  helado: IceCreamConeIcon,
  cruasan: CroissantIcon,
};

const WARNING_PERCENT = Math.round(QR_ICON_SIZE_WARNING * 100);
/** Posición de la marca del 25 % en la escala del slider (12–30). */
const WARNING_POSITION = `${((WARNING_PERCENT - QR_ICON_PERCENT_MIN) / (QR_ICON_PERCENT_MAX - QR_ICON_PERCENT_MIN)) * 100}%`;

/** Grupo «Icono central» del editor (ux §3.4). */
export function QrIconOptions({
  design,
  onChange,
  legibility,
  logoUrl,
  isAdmin,
}: {
  design: QrDesign;
  onChange: (patch: Partial<QrDesign>) => void;
  legibility: QrLegibility;
  logoUrl: string | null;
  isAdmin: boolean;
}) {
  const hasLogo = logoUrl !== null;
  // Un radio marcado no puede estar deshabilitado: si ya es «logo» (guardado con logo), sigue habilitado.
  const logoDisabled = !hasLogo && design.icon !== "logo";
  const percent = iconSizeToPercent(design.icon_size);
  const percentText = formatPercent(percent);

  const logoHelp = logoDisabled ? (
    <p id="qr-icono-logo-ayuda" className="text-sm text-muted-foreground">
      {isAdmin ? (
        <>
          Tu local aún no tiene logo.{" "}
          <Link href={LOGO_SETTINGS_HREF} className={qrPanelLinkClass}>
            Súbelo en Diseño
          </Link>
        </>
      ) : (
        "Tu local aún no tiene logo. El administrador puede subirlo en Diseño."
      )}
    </p>
  ) : null;

  const kindOptions: {
    value: QrIconKind;
    label: string;
    illustration?: ReactNode;
    extra?: ReactNode;
    disabled?: boolean;
    describedBy?: string;
  }[] = [
    { value: "none", label: "Sin icono" },
    {
      value: "logo",
      label: "Logo del local",
      illustration: logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo del local (fichero público de la API)
        <img src={logoUrl} alt="" width={24} height={24} className="size-6 rounded-sm border bg-white object-contain" />
      ) : undefined,
      extra: logoHelp,
      disabled: logoDisabled,
      describedBy: logoDisabled ? "qr-icono-logo-ayuda" : undefined,
    },
    { value: "preset", label: "Icono" },
  ];

  return (
    <FieldSet className="min-w-0 gap-4">
      <FieldLegend className="mb-0 text-base font-semibold">Icono central</FieldLegend>
      <FieldDescription>
        Un icono en el centro ayuda a reconocer tu QR. Con icono, el QR usa la corrección de errores más alta para que se
        siga leyendo.
      </FieldDescription>

      <QrRadioCards
        id="qr-icono-tipo"
        title="Tipo de icono"
        className="grid-cols-1 sm:grid-cols-3"
        value={design.icon}
        onChange={(icon) => onChange({ icon })}
        options={kindOptions}
      />
      <QrIssueAlerts legibility={legibility} codes={["logo_missing"]} iconSize={design.icon_size} isAdmin={isAdmin} />

      {design.icon === "preset" ? (
        <div className="flex flex-col gap-2">
          <p id="qr-icono-preset" className="text-sm font-medium">
            Elige un icono
          </p>
          <RadioGroup
            value={design.icon_preset}
            onValueChange={(value) => {
              const preset = QR_ICON_PRESETS.find((p) => p === value);
              if (preset) onChange({ icon_preset: preset });
            }}
            aria-labelledby="qr-icono-preset"
            className="grid grid-cols-4 gap-2 sm:grid-cols-5"
          >
            {QR_ICON_PRESETS.map((preset) => {
              const Icon = PRESET_ICONS[preset];
              const selected = design.icon_preset === preset;
              const id = `qr-icono-preset-${preset}`;
              return (
                <Label
                  key={preset}
                  htmlFor={id}
                  className={cn(
                    "relative flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-input p-2 text-center font-normal hover:bg-accent/50",
                    "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring",
                    selected && "border-primary bg-accent",
                  )}
                >
                  <RadioGroupItem
                    id={id}
                    value={preset}
                    className="absolute inset-0 size-full rounded-lg border-0 opacity-0 shadow-none after:hidden focus-visible:ring-0"
                  />
                  {selected ? (
                    <CheckIcon aria-hidden="true" className="absolute top-1 right-1 size-3.5 text-primary" strokeWidth={3} />
                  ) : null}
                  <Icon aria-hidden="true" className="size-6" />
                  <span className="line-clamp-2 text-xs leading-tight">{QR_ICON_PRESET_LABELS[preset]}</span>
                </Label>
              );
            })}
          </RadioGroup>
        </div>
      ) : null}

      {design.icon !== "none" ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span id="qr-icono-tamano-label" className="text-sm font-medium">
              Tamaño del icono
            </span>
            <output aria-hidden="true" className="text-sm tabular-nums">
              {percentText}
            </output>
          </div>
          <Slider
            min={QR_ICON_PERCENT_MIN}
            max={QR_ICON_PERCENT_MAX}
            step={1}
            value={[percent]}
            onValueChange={([value]) => {
              if (value !== undefined) onChange({ icon_size: percentToIconSize(value) });
            }}
            thumbProps={{ "aria-labelledby": "qr-icono-tamano-label", "aria-valuetext": percentText }}
          />
          {/* Escala: los extremos ya los anuncia el slider; la recomendación va en el aviso. */}
          <div aria-hidden="true" className="flex flex-col gap-0.5 text-xs text-muted-foreground">
            <div className="relative flex justify-between tabular-nums">
              <span>{formatPercent(QR_ICON_PERCENT_MIN)}</span>
              <span className="absolute top-0 h-3 border-l border-muted-foreground" style={{ left: WARNING_POSITION }} />
              <span>{formatPercent(QR_ICON_PERCENT_MAX)}</span>
            </div>
            <p className="text-right" style={{ paddingRight: `calc(100% - ${WARNING_POSITION})` }}>
              {formatPercent(WARNING_PERCENT)}: recomendado como máximo
            </p>
          </div>
          <QrIssueAlerts legibility={legibility} codes={["icon_too_large"]} iconSize={design.icon_size} isAdmin={isAdmin} />
        </div>
      ) : null}
    </FieldSet>
  );
}
