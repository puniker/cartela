"use client";

import { CircleXIcon, SearchIcon } from "lucide-react";
import { forwardRef, useImperativeHandle, useRef } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Buscador de platos: campo `search` con lupa y botón para borrar (44 px). El nombre accesible
 * va en `label` (no basta el placeholder). Sin `form`: filtra en el cliente al escribir.
 */
export const SearchField = forwardRef<
  HTMLInputElement,
  {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    label: string;
    placeholder?: string;
    className?: string;
    inputClassName?: string;
    autoFocus?: boolean;
    /** Id de la región que se actualiza con los resultados. */
    controls?: string;
  }
>(function SearchField({ id, value, onChange, label, placeholder, className, inputClassName, autoFocus, controls }, ref) {
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);
  return (
    <div role="search" className={cn("relative", className)}>
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        ref={inputRef}
        id={id}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoFocus={autoFocus}
        aria-label={label}
        aria-controls={controls}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.preventDefault();
            onChange("");
          }
        }}
        className={cn(
          "pr-12 pl-11 [&::-webkit-search-cancel-button]:appearance-none",
          inputClassName,
        )}
      />
      {value ? (
        <button
          type="button"
          aria-label="Borrar la búsqueda"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
        >
          <CircleXIcon aria-hidden="true" className="size-5" />
        </button>
      ) : null}
    </div>
  );
});
