"use client";

import { TriangleAlertIcon } from "lucide-react";

import { CheckboxField, SelectField } from "@/components/forms/fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * «Precio y categoría» del editor de plato (diseño eVTMn): precio en euros (`inputmode`
 * decimal, sufijo «€» decorativo, coma o punto), categoría y la casilla «Sin precio fijo:
 * mostrar «Según mercado»» (precio `null`), explícita para no confundirla con un olvido.
 */
export function PriceAndCategoryFields({
  idBase,
  price,
  marketPrice,
  categoryId,
  categories,
  onPriceChange,
  onMarketPriceChange,
  onCategoryChange,
  priceError,
  categoryError,
}: {
  idBase: string;
  price: string;
  marketPrice: boolean;
  categoryId: string;
  categories: readonly { id: string; name: string }[];
  onPriceChange: (value: string) => void;
  onMarketPriceChange: (checked: boolean) => void;
  onCategoryChange: (id: string) => void;
  priceError?: string;
  categoryError?: string;
}) {
  const priceId = `${idBase}-precio`;
  const describedBy = [`${priceId}-ayuda`, priceError ? `${priceId}-error` : null].filter(Boolean).join(" ");
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-5">
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor={priceId}>Precio en euros</Label>
          <div className="relative">
            <Input
              id={priceId}
              name="price"
              inputMode="decimal"
              autoComplete="off"
              value={marketPrice ? "" : price}
              disabled={marketPrice}
              placeholder={marketPrice ? "Según mercado" : "0,00"}
              aria-invalid={priceError ? true : undefined}
              aria-describedby={describedBy}
              onChange={(e) => onPriceChange(e.target.value)}
              onBlur={(e) => onPriceChange(e.target.value.trim())}
              className="pr-10 tabular-nums"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-lg text-muted-foreground"
            >
              €
            </span>
          </div>
          <p id={`${priceId}-ayuda`} className="text-[13px] text-muted-foreground max-md:sr-only">
            Con coma: 18,50
          </p>
          {priceError ? (
            <p id={`${priceId}-error`} className="flex items-start gap-1.5 text-[13px] font-semibold text-destructive">
              <TriangleAlertIcon aria-hidden="true" className="mt-px size-3.5 shrink-0" />
              <span>{priceError}</span>
            </p>
          ) : null}
        </div>
        <SelectField
          id={`${idBase}-categoria`}
          name="categoryId"
          label="Categoría"
          hint={<span className="max-md:sr-only">Puedes moverlo a otra categoría cuando quieras.</span>}
          value={categoryId}
          error={categoryError}
          containerClassName="min-w-0"
          onChange={(e) => onCategoryChange(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
      </div>
      <CheckboxField
        name="marketPrice"
        id={`${priceId}-mercado`}
        label="Sin precio fijo: mostrar «Según mercado»"
        checked={marketPrice}
        onChange={(e) => onMarketPriceChange(e.target.checked)}
      />
    </div>
  );
}
