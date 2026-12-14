import { CircleCheckIcon, CircleMinusIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { PRODUCT_NAME } from "./brand";
import { Container, SECTION_PADDING, SectionHeader } from "./section";

const INCLUDED = [
  "Carta digital por QR, en 8 idiomas",
  "Platos agotados al momento",
  "Carteles del QR listos para imprimir",
] as const;

/**
 * «Convive con tu TPV»: deja claro que el producto solo es la carta. La última fila (en gris, con
 * el icono de «menos») es lo que no hace: la caja y la comanda siguen en el TPV del local.
 * En móvil el fondo es `muted`, como en el diseño.
 */
export function PosSection() {
  return (
    <section aria-labelledby="tpv-title" className="bg-muted md:bg-background">
      <Container className={cn("flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-16", SECTION_PADDING, "max-md:py-8")}>
        <SectionHeader
          titleId="tpv-title"
          eyebrow="Convive con tu TPV"
          title="Solo la carta. Lo demás, como siempre."
          description={`${PRODUCT_NAME} no se mete en la caja ni en tu TPV. Tus camareros siguen tomando nota como siempre. Nosotros nos ocupamos de una cosa: que la carta esté al día y se entienda en cualquier idioma.`}
          className="flex-1 [&>p]:max-w-none"
        />
        <ul className="flex flex-col gap-3 lg:w-[45%] lg:max-w-[520px] lg:shrink-0">
          {INCLUDED.map((item) => (
            <li
              key={item}
              className="flex items-center gap-3.5 rounded-[16px] border bg-card px-5 py-4 text-base font-bold"
            >
              <CircleCheckIcon aria-hidden="true" className="size-5 shrink-0 text-success" />
              {item}
            </li>
          ))}
          <li className="flex items-center gap-3.5 rounded-[16px] border bg-background px-5 py-4 text-base font-medium text-muted-foreground md:bg-muted">
            <CircleMinusIcon aria-hidden="true" className="size-5 shrink-0" />
            La caja y la comanda: siguen en tu TPV, sin cambios
          </li>
        </ul>
      </Container>
    </section>
  );
}
