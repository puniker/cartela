import Image from "next/image";

import { cn } from "@/lib/utils";

import { Container, SECTION_PADDING, SectionHeader } from "./section";

type TemplateShowcase = {
  name: string;
  audience: string;
  image: string;
  alt: string;
};

const TEMPLATES: readonly TemplateShowcase[] = [
  {
    name: "Mantel",
    audience: "Para restaurantes y casas de comidas",
    image: "/images/rediseno/maqueta-plantilla-mantel.webp",
    alt: "Carta de ejemplo con la plantilla Mantel: fondo claro, títulos con serifa y platos con foto.",
  },
  {
    name: "Noche",
    audience: "Para coctelerías y bares de copas",
    image: "/images/rediseno/maqueta-plantilla-noche.webp",
    alt: "Carta de ejemplo con la plantilla Noche: fondo oscuro, foto de portada y lista de categorías.",
  },
  {
    name: "Mañana",
    audience: "Para cafeterías, brunch y zumerías",
    image: "/images/rediseno/maqueta-plantilla-manana.webp",
    alt: "Carta de ejemplo con la plantilla Mañana: fondo claro, categorías en píldoras y tarjetas con foto.",
  },
];

/**
 * «Plantillas»: las tres cartas en móviles de 406 × 600 (maquetas de A1). Desde 1024 px, en tres
 * columnas; por debajo, carrusel horizontal con desplazamiento por pasos (la región es enfocable
 * para poder desplazarla con el teclado).
 */
export function TemplatesSection() {
  return (
    <section id="plantillas" aria-labelledby="plantillas-title" className="bg-muted">
      <Container className={cn("flex flex-col gap-8 md:gap-12", SECTION_PADDING)}>
        <SectionHeader
          titleId="plantillas-title"
          eyebrow="Plantillas"
          title="Una carta que se parece a tu local"
          description="Elige plantilla, color y tipografía. Lo cambias cuando quieras y tus QR siguen valiendo."
          align="center"
        />
        <div
          role="region"
          aria-label="Plantillas de carta"
          tabIndex={0}
          className="-mx-5 overflow-x-auto overscroll-x-contain px-5 pb-2 [scrollbar-width:thin] max-lg:snap-x max-lg:snap-mandatory md:-mx-8 md:px-8 lg:mx-0 lg:overflow-visible lg:px-0 lg:pb-0"
        >
          <ul className="flex w-max gap-4 md:gap-6 lg:grid lg:w-full lg:grid-cols-3">
            {TEMPLATES.map((template) => (
              <li
                key={template.name}
                className="flex w-[260px] snap-center flex-col items-center gap-4 text-center sm:w-[300px] lg:w-auto"
              >
                <Image
                  src={template.image}
                  alt={template.alt}
                  width={406}
                  height={600}
                  sizes="(min-width: 1440px) 406px, (min-width: 1024px) 30vw, (min-width: 640px) 300px, 260px"
                  className="h-auto w-full max-w-[406px] drop-shadow-xl drop-shadow-foreground/20"
                />
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-display text-2xl font-bold">{template.name}</h3>
                  <p className="text-[15px] text-muted-foreground">{template.audience}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
