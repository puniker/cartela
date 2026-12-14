/** Separador «o con tu email» entre Google y el formulario (decorativo). */
export function Divider({ label = "o" }: { label?: string }) {
  return (
    <div aria-hidden="true" className="flex items-center gap-3 text-sm text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
