import { ArrowRightIcon, CheckIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { MenuPreview } from "./menu-preview";

const REASSURANCES = ["Gratis", "Sin tarjeta", "Tus clientes no instalan nada"];

/**
 * Hero de la landing (design/landing.md §1).
 * "Ya tengo cuenta" vive en la cabecera (un único enlace con ese nombre en la página); aquí el
 * CTA secundario lleva a "Cómo funciona".
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="px-4 py-16 md:px-6 md:py-24 lg:py-32">
      <div className="mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-[1fr_auto] lg:gap-12">
        <div className="flex flex-col items-start">
          <Badge variant="outline" className="rounded-full px-3 py-1 text-sm font-medium">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
            Para bares y restaurantes
          </Badge>
          <h1
            id="hero-title"
            className="mt-6 max-w-2xl text-4xl font-semibold tracking-tight text-balance md:text-6xl"
          >
            Tu carta, en el idioma de cada cliente.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">
            Crea la carta digital de tu local en unos minutos. Tus clientes escanean el QR y la
            leen en su idioma, con los alérgenos bien claros. Y tú la cambias desde el móvil
            cuando quieras.
          </p>
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button asChild size="lg">
              <Link href="/registro">
                Crear mi carta gratis
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/#como-funciona">Ver cómo funciona</Link>
            </Button>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {REASSURANCES.map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <CheckIcon aria-hidden="true" className="size-4 text-success" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <MenuPreview />
      </div>
    </section>
  );
}
