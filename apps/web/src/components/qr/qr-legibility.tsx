"use client";

import type { QrLegibility, QrLegibilityIssueCode } from "@cartela/shared/qr";
import { CircleAlertIcon, CircleCheckIcon, TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  QR_ISSUE_TITLES,
  legibilityAnnouncement,
  legibilityBadgeLabel,
  legibilityContrastLabel,
  legibilitySignature,
  qrIssueDescription,
} from "@/lib/qr-design/editor-state";
import { cn } from "@/lib/utils";

/** Enlace de texto del panel, con 44 px de alto en móvil. */
export const qrPanelLinkClass =
  "inline-flex min-h-11 items-center rounded-sm font-medium text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring md:min-h-0";

/** Página de solo admin donde se sube el logo («Datos del local» de Ajustes). */
export const LOGO_SETTINGS_HREF = "/panel/ajustes";

/**
 * Avisos contextuales (ux §3.5 a) para los códigos indicados, en el orden de `legibility`.
 * Sin rol live (`role={undefined}`): los anuncia una única región (`QrLegibilityLive`).
 */
export function QrIssueAlerts({
  legibility,
  codes,
  iconSize,
  isAdmin,
  className,
}: {
  legibility: QrLegibility;
  codes: readonly QrLegibilityIssueCode[];
  iconSize: number;
  isAdmin: boolean;
  className?: string;
}) {
  const issues = legibility.issues.filter((issue) => codes.includes(issue.code));
  if (issues.length === 0) return null;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {issues.map((issue) => {
        const error = issue.severity === "error";
        const Icon = error ? CircleAlertIcon : TriangleAlertIcon;
        return (
          <Alert key={issue.code} role={undefined} variant={error ? "destructive" : "warning"}>
            <Icon aria-hidden="true" />
            <AlertTitle className="line-clamp-none">{QR_ISSUE_TITLES[issue.code]}</AlertTitle>
            <AlertDescription>
              <p>
                {qrIssueDescription(issue.code, { contrast: legibility.contrast, iconSize, isAdmin })}
                {issue.code === "logo_missing" && isAdmin ? (
                  <>
                    {" "}
                    <Link href={LOGO_SETTINGS_HREF} className={qrPanelLinkClass}>
                      Ir a Ajustes del local
                    </Link>
                  </>
                ) : null}
              </p>
            </AlertDescription>
          </Alert>
        );
      })}
    </div>
  );
}

/** Badge de legibilidad + contraste (ux §3.5 b). */
export function QrLegibilityBadge({ legibility, className }: { legibility: QrLegibility; className?: string }) {
  const variant = legibility.level === "ok" ? "success" : legibility.level === "warning" ? "warning" : "destructive";
  const Icon =
    legibility.level === "ok" ? CircleCheckIcon : legibility.level === "warning" ? TriangleAlertIcon : CircleAlertIcon;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <Badge variant={variant}>
        <Icon aria-hidden="true" />
        {legibilityBadgeLabel(legibility)}
      </Badge>
      <span className="text-sm text-muted-foreground tabular-nums">{legibilityContrastLabel(legibility)}</span>
    </div>
  );
}

/** Lista compacta de avisos (solo títulos) junto a la vista previa. */
export function QrLegibilityList({ legibility, className }: { legibility: QrLegibility; className?: string }) {
  if (legibility.issues.length === 0) return null;
  return (
    <ul className={cn("flex flex-col gap-1 text-sm", className)}>
      {legibility.issues.map((issue) => {
        const error = issue.severity === "error";
        const Icon = error ? CircleAlertIcon : TriangleAlertIcon;
        return (
          <li key={issue.code} className={cn("flex items-start gap-2", error ? "text-destructive" : "text-warning")}>
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{QR_ISSUE_TITLES[issue.code]}</span>
          </li>
        );
      })}
    </ul>
  );
}

const ANNOUNCE_DELAY_MS = 700;

/**
 * Única región `aria-live` del editor (ux §3.6): anuncia cuando cambia el conjunto de avisos
 * (no el contraste ni el tamaño), 700 ms después del último cambio, y nunca en la carga inicial.
 */
export function QrLegibilityLive({ legibility }: { legibility: QrLegibility }) {
  const signature = legibilitySignature(legibility);
  const text = legibilityAnnouncement(legibility);
  const lastSignature = useRef(signature);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (signature === lastSignature.current) return;
    const timer = window.setTimeout(() => {
      lastSignature.current = signature;
      setAnnouncement(text);
    }, ANNOUNCE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [signature, text]);

  return (
    <p id="qr-legibilidad-live" className="sr-only" aria-live="polite" aria-atomic="true">
      {announcement}
    </p>
  );
}
