import { FieldSeparator } from "@/components/ui/field";

/** Separador "o" de los bloques de login de shadcn (decorativo). */
export function Divider({ label = "o" }: { label?: string }) {
  return (
    <FieldSeparator aria-hidden="true" className="*:data-[slot=field-separator-content]:bg-card">
      {label}
    </FieldSeparator>
  );
}
