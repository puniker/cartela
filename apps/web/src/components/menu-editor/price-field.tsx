"use client";

import { CheckboxField } from "@/components/forms/fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Precio en euros (§7.2): `inputmode="decimal"`, sufijo "€" decorativo, admite coma o punto.
 * "Sin precio (según mercado)" es un checkbox explícito para no confundirlo con un olvido.
 */
export function PriceField({
  id,
  value,
  marketPrice,
  onValueChange,
  onMarketPriceChange,
  error,
}: {
  id: string;
  value: string;
  marketPrice: boolean;
  onValueChange: (value: string) => void;
  onMarketPriceChange: (checked: boolean) => void;
  error?: string;
}) {
  const describedBy = [`${id}-ayuda`, error ? `${id}-error` : null].filter(Boolean).join(" ");
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={id}>Precio en euros</Label>
        <div className="relative max-w-48">
          <Input
            id={id}
            name="price"
            inputMode="decimal"
            autoComplete="off"
            value={marketPrice ? "" : value}
            disabled={marketPrice}
            placeholder={marketPrice ? "Según mercado" : "0,00"}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onChange={(e) => onValueChange(e.target.value)}
            onBlur={(e) => onValueChange(e.target.value.trim())}
            className="pr-9 tabular-nums"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
          >
            €
          </span>
        </div>
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          Con coma o punto, por ejemplo 12,50.
        </p>
        {error ? (
          <p id={`${id}-error`} className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <CheckboxField
        name="marketPrice"
        id={`${id}-mercado`}
        label="Sin precio (según mercado)"
        checked={marketPrice}
        onChange={(e) => onMarketPriceChange(e.target.checked)}
      />
    </div>
  );
}
