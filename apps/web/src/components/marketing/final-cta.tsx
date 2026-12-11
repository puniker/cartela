import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

/** Llamada final (design/landing.md §5). */
export function FinalCta() {
  return (
    <section aria-labelledby="cta-final-title" className="px-4 pb-16 md:px-6 md:pb-24">
      <div className="mx-auto flex max-w-6xl flex-col items-center rounded-2xl border bg-muted/40 px-6 py-14 text-center md:py-20">
        <h2
          id="cta-final-title"
          className="text-3xl font-semibold tracking-tight text-balance md:text-4xl"
        >
          Tu carta digital, lista hoy.
        </h2>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          Crea tu cuenta, añade tus platos y pon el QR en las mesas.
        </p>
        <div className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/registro">
              Crear mi carta gratis
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="ghost" className="w-full sm:w-auto">
            <Link href="/login">¿Ya tienes cuenta? Entra</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
