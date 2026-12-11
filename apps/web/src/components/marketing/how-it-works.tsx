import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

type Step = {
  title: string;
  text: string;
};

/** Textos de design/landing.md §3. */
const STEPS: readonly Step[] = [
  {
    title: "Crea tu cuenta",
    text: "Con tu email o con tu cuenta de Google. Escribe el nombre del local y, si quieres, sube el logo.",
  },
  {
    title: "Añade tu carta",
    text: "Categorías, platos, precios, fotos y alérgenos. Escríbela en castellano y añade las traducciones que quieras, cuando quieras.",
  },
  {
    title: "Pon el QR en las mesas",
    text: "Descárgalo o imprímelo y colócalo en las mesas o en la barra. Tus clientes lo escanean con la cámara del móvil y ven la carta al instante.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="como-funciona"
      aria-labelledby="como-funciona-title"
      className="scroll-mt-16 border-y bg-muted/40 px-4 py-16 md:px-6 md:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-muted-foreground">Cómo funciona</p>
          <h2
            id="como-funciona-title"
            className="mt-2 text-3xl font-semibold tracking-tight text-balance md:text-4xl"
          >
            Tu carta digital en tres pasos
          </h2>
        </div>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-4 md:flex-col">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-background font-mono text-sm font-medium shadow-xs"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="text-base font-semibold">
                  <span className="sr-only">Paso {index + 1}: </span>
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-12 flex justify-center">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href="/registro">
              Empezar ahora, es gratis
              <ArrowRightIcon aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
