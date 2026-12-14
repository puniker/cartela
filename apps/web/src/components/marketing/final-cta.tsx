import { ArrowRightIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

import { SIGNUP_HREF } from "./links";

/**
 * «Llamada final»: bloque `primary` con el botón amarillo de marca. En escritorio, tarjeta de
 * radio 36 dentro del contenedor; en móvil, banda a todo el ancho con el título corto del diseño.
 */
export function FinalCta() {
  return (
    <section aria-labelledby="llamada-final-title" className="md:py-16">
      <div className="mx-auto w-full max-w-[1440px] md:px-8 xl:px-16">
        <div className="flex flex-col gap-4 bg-primary px-5 py-10 text-primary-foreground md:gap-8 md:rounded-[36px] md:px-12 md:py-14 lg:flex-row lg:items-center lg:gap-10 xl:px-[72px] xl:py-16">
          <div className="flex flex-1 flex-col gap-3">
            <h2
              id="llamada-final-title"
              className="font-display text-[30px] leading-8 font-bold tracking-[-0.8px] text-pretty md:text-[40px] md:leading-[44px] md:tracking-[-1.2px] xl:text-[44px] xl:leading-[46px]"
            >
              <span className="md:hidden">Esta tarde puedes tener tu carta lista.</span>
              <span className="hidden md:inline">Esta tarde puedes tener tu carta en el móvil de tus clientes.</span>
            </h2>
            <p className="hidden text-lg md:block">Gratis y sin instalar nada.</p>
          </div>
          <Button
            asChild
            variant="accent"
            size="lg"
            className="w-full text-base has-[>svg]:px-7 md:h-[60px] md:w-fit lg:shrink-0"
          >
            <Link href={SIGNUP_HREF}>
              <ArrowRightIcon aria-hidden="true" />
              Crear mi carta gratis
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
