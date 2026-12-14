import { LanguagesIcon, ListPlusIcon, QrCodeIcon, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { Container, SECTION_PADDING, SectionHeader } from "./section";

type Step = {
  title: string;
  text: string;
  icon: LucideIcon;
  /** El tercer paso lleva el número en amarillo de marca, como en el diseño. */
  accent?: boolean;
};

const STEPS: readonly Step[] = [
  {
    title: "Escribe tu carta",
    text: "Categorías, platos, precios y alérgenos. Desde el móvil o el ordenador, como te sea más cómodo.",
    icon: ListPlusIcon,
  },
  {
    title: "Tradúcela",
    text: "Escribe cada plato en los idiomas que quieras. Los alérgenos ya vienen traducidos a los 8.",
    icon: LanguagesIcon,
  },
  {
    title: "Pon el QR en las mesas",
    text: "Descarga carteles listos para imprimir: A4, A5, tarjeta de mesa o pegatinas.",
    icon: QrCodeIcon,
    accent: true,
  },
];

/**
 * «Cómo funciona»: tres pasos en tarjetas `background` sobre fondo blanco. En escritorio, número
 * + icono arriba y título en Bricolage; en móvil, fila compacta con el número a la izquierda.
 */
export function HowItWorks() {
  return (
    <section id="como-funciona" aria-labelledby="como-funciona-title" className="bg-card">
      <Container className={cn("flex flex-col gap-3.5 md:gap-10", SECTION_PADDING)}>
        <SectionHeader titleId="como-funciona-title" eyebrow="Cómo funciona" title="De la libreta al QR en una tarde" />
        <ol className="grid gap-3.5 md:grid-cols-3 md:gap-5 xl:gap-6">
          {STEPS.map(({ title, text, icon: Icon, accent }, index) => (
            <li
              key={title}
              className="flex gap-3.5 rounded-[18px] bg-background p-4 md:flex-col md:gap-4 md:rounded-[24px] md:p-6 xl:p-7"
            >
              <div className="flex shrink-0 items-center gap-3 self-start">
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-10 items-center justify-center rounded-[12px] font-display text-xl font-bold md:size-11 md:rounded-[14px] md:text-[22px]",
                    accent ? "bg-brand-accent text-on-brand-accent" : "bg-primary text-primary-foreground",
                  )}
                >
                  {index + 1}
                </span>
                <Icon aria-hidden="true" className="hidden size-6 text-muted-foreground md:block" />
              </div>
              <div className="flex min-w-0 flex-col gap-0.5 md:gap-4">
                <h3 className="text-[17px] font-bold md:font-display md:text-2xl md:leading-tight">
                  <span className="sr-only">Paso {index + 1}: </span>
                  {title}
                </h3>
                <p className="text-[15px] leading-[21px] text-muted-foreground md:text-base md:leading-6">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
