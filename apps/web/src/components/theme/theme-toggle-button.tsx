"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

const ORDER = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof ORDER)[number];

const DEFAULT_LABEL = "Cambiar tema";
const DEFAULT_NAMES: Readonly<Record<ThemeChoice, string>> = { system: "sistema", light: "claro", dark: "oscuro" };

const subscribe = () => () => {};

/**
 * Botón de tema ligero, sin Radix (carta pública y layouts ligeros).
 * Cada pulsación rota sistema → claro → oscuro. El `aria-label` es `label (nombre del tema
 * actual)`, en castellano por defecto; la carta pública pasa `label` y `names` en su idioma.
 * Hasta montar en cliente no se conoce el tema guardado: se pinta el icono de "sistema" y
 * solo `label`, igual en servidor y en cliente (sin desajuste de hidratación).
 */
export function ThemeToggleButton({
  label = DEFAULT_LABEL,
  names = DEFAULT_NAMES,
  className,
}: {
  /** Acción del botón, p. ej. "Cambiar tema". */
  label?: string;
  /** Nombre de cada tema, p. ej. `{ system: "sistema", light: "claro", dark: "oscuro" }`. */
  names?: Readonly<Record<ThemeChoice, string>>;
  className?: string;
}) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const current: ThemeChoice = mounted && (ORDER as readonly string[]).includes(theme ?? "") ? (theme as ThemeChoice) : "system";
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length] ?? "system";
  const Icon = current === "light" ? SunIcon : current === "dark" ? MoonIcon : MonitorIcon;

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={mounted ? `${label} (${names[current]})` : label}
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-md text-foreground transition-colors hover:bg-accent hover:text-accent-foreground md:size-9",
        "outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-5 md:size-4" />
    </button>
  );
}
