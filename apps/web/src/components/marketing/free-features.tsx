import {
  ArrowRightIcon,
  BookOpenIcon,
  ChartColumnIcon,
  CircleSlashIcon,
  LanguagesIcon,
  PaletteIcon,
  PrinterIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { ComingSoonBadge } from "@/components/common/coming-soon-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { SIGNUP_HREF } from "./links";
import { Container, SECTION_PADDING, SectionHeader } from "./section";

type Feature = {
  icon: LucideIcon;
  title: string;
  text: string;
  /** Función que aún no existe: lleva la insignia «Próximamente» (spec D3). */
  comingSoon?: boolean;
};

const FEATURES: readonly Feature[] = [
  { icon: BookOpenIcon, title: "Carta sin límite", text: "Categorías y platos, con foto, precio y «según mercado»." },
  {
    icon: LanguagesIcon,
    title: "8 idiomas",
    text: "Castellano, euskera, catalán, gallego, inglés, francés, alemán e italiano.",
  },
  { icon: ShieldCheckIcon, title: "14 alérgenos", text: "Con icono y texto, ya traducidos a los 8 idiomas." },
  // El diseño dice «desaparece de la carta»: la carta pública puede pasar a enseñarlo como
  // «Agotado» (plantillas v4), así que se usa una frase válida en los dos casos.
  { icon: CircleSlashIcon, title: "Agotados al momento", text: "Lo marcas en la barra y la carta se actualiza al instante." },
  { icon: PaletteIcon, title: "3 plantillas y tu color", text: "Mantel, Noche y Mañana, con la letra y el color de tu local." },
  { icon: QrCodeIcon, title: "QR personalizable", text: "Colores, forma y título, en PNG y SVG." },
  { icon: PrinterIcon, title: "Carteles para imprimir", text: "A4, A5, tarjeta de mesa, plegable y pegatinas." },
  { icon: ChartColumnIcon, title: "Visitas a tu carta", text: "Cuántos la abren, cuándo y en qué idioma." },
];

/**
 * «Todo esto, gratis»: lo que incluye el producto, sin mencionar planes ni precios. Lo que aún no
 * exista va con «Próximamente» (`comingSoon`).
 */
export function FreeFeatures() {
  return (
    <section aria-labelledby="gratis-title">
      <Container className={cn("flex flex-col items-center gap-8 md:gap-10", SECTION_PADDING)}>
        <SectionHeader
          titleId="gratis-title"
          eyebrow="Gratis"
          title="Todo esto, gratis"
          description="Sin letra pequeña y sin instalar nada. Creas la cuenta y empiezas."
          align="center"
        />
        <ul className="grid w-full max-w-[1100px] gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text, comingSoon }) => (
            <li
              key={title}
              className="flex gap-3.5 rounded-[18px] border bg-card p-4 sm:flex-col sm:gap-2.5 sm:rounded-[20px] sm:p-5 lg:min-h-[184px]"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-primary-soft text-primary sm:mb-1">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div className="flex min-w-0 flex-col gap-1 sm:gap-2.5">
                <h3 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[17px] font-bold">
                  {title}
                  {comingSoon ? <ComingSoonBadge /> : null}
                </h3>
                <p className="text-sm leading-5 text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex w-full flex-col items-center gap-3.5">
          <Button asChild size="lg" className="w-full text-base has-[>svg]:px-[26px] sm:w-auto">
            <Link href={SIGNUP_HREF}>
              <ArrowRightIcon aria-hidden="true" />
              Crear mi carta gratis
            </Link>
          </Button>
          <p className="text-sm text-muted-foreground">Más plantillas, próximamente.</p>
        </div>
      </Container>
    </section>
  );
}
