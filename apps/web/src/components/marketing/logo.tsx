import { cn } from "@/lib/utils";

import { PRODUCT_NAME } from "./brand";

/** Marca: símbolo (de design/assets/logo-mark.svg) + nombre en texto real. Sigue el tema. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg
        viewBox="0 0 32 32"
        width="28"
        height="28"
        aria-hidden="true"
        focusable="false"
        className="shrink-0 text-primary"
      >
        <rect width="32" height="32" rx="8" fill="currentColor" />
        <rect x="8.5" y="6.5" width="15" height="19" rx="2.5" className="fill-primary-foreground" />
        <path d="M12 12h8M12 16h8M12 20h5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className="text-lg font-semibold tracking-tight text-foreground">{PRODUCT_NAME}</span>
    </span>
  );
}
