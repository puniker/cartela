"use client";

import {
  QR_EYE_DOT_STYLES,
  QR_EYE_FRAME_STYLES,
  QR_MODULE_STYLES,
  type QrDesign,
  type QrEyeDotStyle,
  type QrEyeFrameStyle,
  type QrModuleStyle,
} from "@cartela/shared/qr";
import type { ReactNode } from "react";

import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field";
import { QR_EYE_STYLE_LABELS, QR_MODULE_STYLE_LABELS } from "@/lib/qr-design/editor-state";

import { QrRadioCards } from "./qr-radio-card";

/*
 * Ilustraciones de 32×32 con `currentColor` (tema claro y oscuro). Son un esquema de la forma
 * (3×3 módulos o un ojo), no el render real: `render-svg.ts` no expone sus primitivas.
 */

const MODULE_PATTERN = [
  [1, 0, 1],
  [0, 1, 1],
  [1, 1, 0],
] as const;

function ModuleIllustration({ style }: { style: QrModuleStyle }) {
  const cell = 9;
  const offset = 2.5;
  return (
    <svg viewBox="0 0 32 32" width={32} height={32} aria-hidden="true" focusable="false" fill="currentColor">
      {MODULE_PATTERN.flatMap((row, y) =>
        row.map((on, x) => {
          if (!on) return null;
          const px = offset + x * cell;
          const py = offset + y * cell;
          return style === "dots" ? (
            <circle key={`${x}-${y}`} cx={px + cell / 2} cy={py + cell / 2} r={cell / 2 - 0.5} />
          ) : (
            <rect
              key={`${x}-${y}`}
              x={px}
              y={py}
              width={cell}
              height={cell}
              rx={style === "rounded" ? 3 : 0}
            />
          );
        }),
      )}
    </svg>
  );
}

function EyeFrame({ style, faded = false }: { style: QrEyeFrameStyle; faded?: boolean }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 4, opacity: faded ? 0.35 : 1 };
  return style === "circle" ? (
    <circle cx={16} cy={16} r={12} {...common} />
  ) : (
    <rect x={4} y={4} width={24} height={24} rx={style === "rounded" ? 7 : 0} {...common} />
  );
}

function EyeDot({ style, faded = false }: { style: QrEyeDotStyle; faded?: boolean }) {
  const common = { fill: "currentColor", opacity: faded ? 0.35 : 1 };
  return style === "circle" ? (
    <circle cx={16} cy={16} r={6} {...common} />
  ) : (
    <rect x={10} y={10} width={12} height={12} rx={style === "rounded" ? 3 : 0} {...common} />
  );
}

function EyeIllustration({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 32 32" width={32} height={32} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

/** Grupo «Forma» del editor (ux §3.2): módulos, marco y centro de los ojos. */
export function QrShapeOptions({
  design,
  onChange,
}: {
  design: QrDesign;
  onChange: (patch: Partial<QrDesign>) => void;
}) {
  return (
    <FieldSet className="min-w-0 gap-4">
      <FieldLegend className="mb-0 text-base font-semibold">Forma</FieldLegend>
      <FieldDescription>Los ojos son los tres cuadrados grandes de las esquinas: ayudan al móvil a encontrar el QR.</FieldDescription>
      <QrRadioCards
        id="qr-forma-modulos"
        title="Módulos"
        layout="vertical"
        className="grid-cols-3"
        value={design.module_style}
        onChange={(module_style) => onChange({ module_style })}
        options={QR_MODULE_STYLES.map((style) => ({
          value: style,
          label: QR_MODULE_STYLE_LABELS[style],
          illustration: <ModuleIllustration style={style} />,
        }))}
      />
      <QrRadioCards
        id="qr-forma-marco"
        title="Marco de los ojos"
        layout="vertical"
        className="grid-cols-3"
        value={design.eye_frame_style}
        onChange={(eye_frame_style) => onChange({ eye_frame_style })}
        options={QR_EYE_FRAME_STYLES.map((style) => ({
          value: style,
          label: QR_EYE_STYLE_LABELS[style],
          illustration: (
            <EyeIllustration>
              <EyeFrame style={style} />
              <EyeDot style="square" faded />
            </EyeIllustration>
          ),
        }))}
      />
      <QrRadioCards
        id="qr-forma-centro"
        title="Centro de los ojos"
        layout="vertical"
        className="grid-cols-3"
        value={design.eye_dot_style}
        onChange={(eye_dot_style) => onChange({ eye_dot_style })}
        options={QR_EYE_DOT_STYLES.map((style) => ({
          value: style,
          label: QR_EYE_STYLE_LABELS[style],
          illustration: (
            <EyeIllustration>
              <EyeFrame style="square" faded />
              <EyeDot style={style} />
            </EyeIllustration>
          ),
        }))}
      />
    </FieldSet>
  );
}
