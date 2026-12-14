import { ArrowRightIcon, CheckIcon, LanguagesIcon, SmartphoneIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { HeroVisual } from "./hero-visual";
import { SAMPLE_MENU_HREF, SIGNUP_HREF } from "./links";
import { Container } from "./section";

const GUARANTEES = ["Gratis", "Sin instalar nada", "Lista en 10 minutos"] as const;

/**
 * Hero de la landing («Hero» del diseño 03): texto a la izquierda y, desde 1024 px, la foto de la
 * terraza con el móvil de la carta Mantel a la derecha. En móvil el visual va debajo.
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="overflow-x-clip">
      <Container className="flex flex-col gap-8 pt-4 pb-0 md:gap-12 md:pt-10 md:pb-16 lg:flex-row lg:items-center lg:gap-14 lg:pt-14 lg:pb-20">
        <div className="flex min-w-0 flex-1 flex-col gap-5 md:gap-6">
          <Badge variant="highlight" className="gap-1.5">
            <LanguagesIcon aria-hidden="true" />8 idiomas · 14 alérgenos · sin apps
          </Badge>
          {/* Desde 1024 px, corte de línea normal (no `text-pretty`), como Pencil: «… y en su / idioma.».
              1400 px en rem (87.5rem): con px, Tailwind ordena la variante antes de `xl` y no se aplica. */}
          <h1
            id="hero-title"
            className="font-display text-[38px] leading-[40px] font-bold tracking-[-1.2px] text-pretty md:text-[52px] md:leading-[54px] md:tracking-[-1.6px] lg:text-wrap xl:text-[56px] xl:leading-[58px] min-[87.5rem]:text-[64px] min-[87.5rem]:leading-[65px] min-[87.5rem]:tracking-[-2px]"
          >
            Tu carta, en el móvil de cada cliente y en su idioma.
          </h1>
          <p className="max-w-[560px] text-[17px] leading-[26px] text-pretty text-muted-foreground md:text-xl md:leading-[30px]">
            Escanean el QR de la mesa y la leen en inglés, francés o euskera. Cuando se acaba algo, lo
            quitas desde la barra en un toque.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Button asChild size="lg" className="text-base has-[>svg]:px-[26px]">
              <Link href={SIGNUP_HREF}>
                <ArrowRightIcon aria-hidden="true" />
                Crear mi carta gratis
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary" className="h-[52px] text-base sm:h-14">
              <Link href={SAMPLE_MENU_HREF}>
                <SmartphoneIcon aria-hidden="true" />
                Ver una carta de ejemplo
              </Link>
            </Button>
          </div>
          <ul className="flex flex-wrap justify-center gap-x-1.5 gap-y-1 text-sm font-semibold text-muted-foreground sm:justify-start sm:gap-x-5 md:text-[15px]">
            {GUARANTEES.map((item, index) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                {/* Móvil: una sola línea separada por puntos; desde 640 px, con marca de verificación. */}
                {index > 0 ? (
                  <span aria-hidden="true" className="sm:hidden">
                    ·
                  </span>
                ) : null}
                <CheckIcon aria-hidden="true" className="size-[18px] text-success max-sm:hidden" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <HeroVisual />
      </Container>
    </section>
  );
}
