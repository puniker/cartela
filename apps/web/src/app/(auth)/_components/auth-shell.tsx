import { NotebookTextIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { PRODUCT_NAME } from "@/components/marketing/brand";
import { ThemeToggleButton } from "@/components/theme/theme-toggle-button";

/**
 * Marco de las páginas de acceso e invitación (bloque login-03 de shadcn): fondo `muted`,
 * marca arriba, contenido centrado y el ThemeToggle ligero arriba a la derecha.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-svh flex-1 flex-col items-center justify-center gap-6 bg-muted px-4 dark:bg-background py-16 md:p-10">
      <div className="absolute top-3 right-3 md:top-4 md:right-4">
        <ThemeToggleButton />
      </div>
      <div className="flex w-full max-w-sm flex-col gap-6">
        <header className="self-center">
          <Link
            href="/"
            aria-label={`${PRODUCT_NAME}, ir a la página de inicio`}
            className="inline-flex min-h-11 items-center gap-2 rounded-md px-1 font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring md:min-h-9"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <NotebookTextIcon aria-hidden="true" className="size-4" />
            </span>
            {PRODUCT_NAME}
          </Link>
        </header>
        <main id="contenido" className="flex flex-col gap-6">
          {children}
        </main>
      </div>
    </div>
  );
}
