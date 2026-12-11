import { CircleAlertIcon, CircleCheckIcon, InfoIcon, TriangleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

export type AlertTone = "error" | "success" | "info" | "warning";

const variants = {
  error: "destructive",
  success: "success",
  info: "default",
  warning: "warning",
} as const satisfies Record<AlertTone, "destructive" | "success" | "default" | "warning">;

const icons = {
  error: CircleAlertIcon,
  success: CircleCheckIcon,
  info: InfoIcon,
  warning: TriangleAlertIcon,
} satisfies Record<AlertTone, unknown>;

/**
 * Mensaje de estado sobre el Alert de shadcn. Los errores usan `role="alert"` (se anuncian
 * al aparecer); el resto `role="status"`.
 */
export function StatusAlert({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const Icon = icons[tone];
  return (
    <Alert variant={variants[tone]} role={tone === "error" ? "alert" : "status"} className={className}>
      <Icon aria-hidden="true" />
      {title ? <AlertTitle className="line-clamp-none">{title}</AlertTitle> : null}
      {children ? (
        <AlertDescription className={cn(tone === "info" && "text-card-foreground")}>{children}</AlertDescription>
      ) : null}
    </Alert>
  );
}
