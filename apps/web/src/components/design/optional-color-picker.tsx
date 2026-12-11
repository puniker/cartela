"use client";

import type { ReactNode } from "react";

import { ColorPickerBase, type ColorAutoOption, type ColorSwatch } from "@/components/settings/color-picker";

/**
 * Color opcional de la carta (acento o fondo): «Automático» + muestras + «Otro color»
 * (specs/diseno-carta/spec.md §9.4). `value` es `#RRGGBB` o `null` (= automático).
 */
export function OptionalColorPicker({
  idPrefix,
  legend,
  description,
  swatches,
  value,
  onChange,
  auto,
  error,
  notice,
}: {
  idPrefix: string;
  legend: string;
  description?: ReactNode;
  swatches: readonly ColorSwatch[];
  value: string | null;
  onChange: (hex: string | null) => void;
  auto: ColorAutoOption;
  error?: string | null;
  notice?: string | null;
}) {
  return (
    <ColorPickerBase
      idPrefix={idPrefix}
      legend={legend}
      description={description}
      swatches={swatches}
      value={value}
      onChange={onChange}
      auto={auto}
      error={error}
      notice={notice}
    />
  );
}
