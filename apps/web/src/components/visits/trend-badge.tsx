import { MinusIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Change } from "@/lib/visits/view-model";
import { cn } from "@/lib/utils";

const ICONS = { up: TrendingUpIcon, down: TrendingDownIcon, flat: MinusIcon } as const;
const SR_TEXT = { up: "sube", down: "baja", flat: "igual" } as const;

/**
 * Insignia de variación («+18 %»): verde si sube, neutra si baja o se queda igual. `points`
 * (diferencia de puntos porcentuales, «+6 pts») va en el azul informativo, como en el diseño.
 * La tendencia también va en texto para lectores de pantalla (nunca solo por color).
 */
export function TrendBadge({ change, points = false, className }: { change: Change; points?: boolean; className?: string }) {
  const Icon = ICONS[change.trend];
  const variant = points ? "info" : change.trend === "up" ? "success" : "neutral";
  return (
    <Badge variant={variant} className={cn("tabular-nums", className)}>
      <Icon aria-hidden="true" />
      <span className="sr-only">{SR_TEXT[change.trend]}: </span>
      {change.text}
    </Badge>
  );
}

/** «+18 % vs. noviembre» como texto (tarjeta pequeña de Inicio en móvil). */
export function TrendText({ change, suffix, className }: { change: Change; suffix: string; className?: string }) {
  const Icon = ICONS[change.trend];
  return (
    <span
      className={cn(
        "flex items-center gap-1 text-[13px] font-bold tabular-nums",
        change.trend === "up" ? "text-success" : "text-muted-foreground",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className="sr-only">{SR_TEXT[change.trend]}: </span>
      <span className="min-w-0">
        {change.text} {suffix}
      </span>
    </span>
  );
}
