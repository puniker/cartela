import { CircleSlashIcon } from "lucide-react";
import Image, { getImageProps } from "next/image";

import { Badge } from "@/components/ui/badge";

const PHONE_ALT =
  "Carta de ejemplo de Casa Lucía abierta en un móvil: platos con precio, descripción, foto y alérgenos.";

/**
 * Visual del hero: foto de la terraza con el móvil de la carta Mantel encima.
 *
 * - Desde 768 px, composición «Visual hero» del diseño (660 × 700 a 1440 px) escalada en
 *   porcentajes: foto 500 × 600 (radio 32) y móvil de 406 × 700 desplazado a la derecha, con el
 *   aviso flotante «Agotado» abajo a la izquierda.
 * - En móvil, «Visual» (390 × 420, recortado): foto de 350 × 340 (radio 28) y móvil pequeño.
 *
 * El móvil cambia de maqueta según el ancho (`<picture>` con `getImageProps`, dirección de arte):
 * solo se descarga una. La foto es la única imagen con `preload` de la página.
 */
export function HeroVisual() {
  const common = { alt: PHONE_ALT, quality: 75 };
  const {
    props: { srcSet: desktopSrcSet, sizes: desktopSizes },
  } = getImageProps({
    ...common,
    src: "/images/rediseno/maqueta-hero-movil-mantel.webp",
    width: 406,
    height: 700,
    sizes: "(min-width: 1440px) 406px, (min-width: 1024px) 28vw, 345px",
  });
  const {
    props: { srcSet: mobileSrcSet, ...mobileImg },
  } = getImageProps({
    ...common,
    src: "/images/rediseno/maqueta-hero-movil-mantel-pequena.webp",
    width: 226,
    height: 440,
    sizes: "226px",
    loading: "eager",
  });

  return (
    <div className="flex justify-center max-md:-mx-5 lg:w-[44%] lg:max-w-[660px] lg:shrink-0 xl:w-1/2">
      <div className="relative h-[420px] w-full max-w-[390px] overflow-hidden md:aspect-[660/700] md:h-auto md:max-w-[560px] md:overflow-visible lg:max-w-none">
        <div className="absolute inset-x-5 top-10 h-[340px] overflow-hidden rounded-[28px] bg-muted md:inset-x-auto md:top-[7.15%] md:left-0 md:h-[85.7%] md:w-[75.75%] md:rounded-[32px]">
          <Image
            src="/images/rediseno/foto-terraza-bar.webp"
            alt=""
            fill
            preload
            sizes="(min-width: 1440px) 500px, (min-width: 1024px) 34vw, (min-width: 768px) 425px, (min-width: 430px) 350px, calc(100vw - 40px)"
            className="object-cover"
          />
        </div>
        <picture className="absolute top-0 right-3.5 h-[440px] w-[226px] md:right-auto md:left-[38.5%] md:h-full md:w-[61.5%]">
          <source media="(min-width: 768px)" srcSet={desktopSrcSet} sizes={desktopSizes} />
          <img
            {...mobileImg}
            srcSet={mobileSrcSet}
            alt={PHONE_ALT}
            className="size-full object-contain drop-shadow-2xl drop-shadow-foreground/25"
          />
        </picture>
        {/* Aviso flotante («Aviso flotante» del diseño): ilustra el agotado en tiempo real. */}
        <div
          aria-hidden="true"
          className="absolute top-[85.7%] -left-2 z-10 hidden items-center gap-2.5 rounded-[16px] bg-card px-4 py-3 shadow-toast md:flex"
        >
          <Badge variant="sold-out">
            <CircleSlashIcon />
            Agotado
          </Badge>
          <span className="text-sm font-semibold whitespace-nowrap text-foreground">Gambas al ajillo · hace 1 min</span>
        </div>
      </div>
    </div>
  );
}
