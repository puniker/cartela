import { MinusIcon, PlusIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { PRODUCT_NAME } from "./brand";
import { Container, SECTION_PADDING, SectionHeader } from "./section";

type Faq = {
  question: string;
  answer: string;
};

/** Preguntas del diseño 03 («Preguntas»). Solo la primera trae respuesta en el diseño. */
const FAQS: readonly Faq[] = [
  {
    question: "¿Mis clientes tienen que instalar algo?",
    answer: "No. Escanean el QR con la cámara y la carta se abre en el navegador, en el idioma de su móvil.",
  },
  {
    question: "¿Quién traduce los platos?",
    answer:
      "Tú, desde el panel: escribes cada plato en castellano y añades sus traducciones en los idiomas que quieras. Los 14 alérgenos ya vienen traducidos y revisados a los 8 idiomas.",
  },
  {
    question: "Si cambio un precio, ¿tengo que reimprimir el QR?",
    answer: "No. El QR lleva siempre a tu carta y lo que cambies se ve al momento.",
  },
  {
    question: "¿Puedo usarlo desde el móvil durante el servicio?",
    answer:
      "Sí. El panel está pensado para el móvil: marcas un plato como agotado en un toque desde la barra y vuelves a ponerlo cuando quieras.",
  },
  {
    question: "¿Funciona con mi TPV?",
    answer: `Sí, con cualquiera, porque no se conecta a él. ${PRODUCT_NAME} solo es la carta: la caja y la comanda siguen en tu TPV, como siempre.`,
  },
];

/**
 * Preguntas frecuentes con <details>/<summary> (acordeón nativo, sin JS): fila de 18/700 con «+»
 * (cerrada) o «−» (abierta). La primera empieza abierta, como en el diseño.
 */
export function Faq() {
  return (
    <section id="preguntas" aria-labelledby="preguntas-title" className="bg-card">
      <Container className={cn("flex flex-col items-center gap-6 md:gap-8", SECTION_PADDING)}>
        <SectionHeader
          titleId="preguntas-title"
          eyebrow="Preguntas"
          title="Lo que nos preguntan en la barra"
          align="center"
        />
        <div className="flex w-full max-w-[860px] flex-col gap-3">
          {FAQS.map((faq, index) => (
            <details key={faq.question} open={index === 0} className="group rounded-[18px] bg-background">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-[18px] px-5 py-4 text-left text-base font-bold md:px-6 md:py-5 md:text-lg [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{faq.question}</span>
                <PlusIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground group-open:hidden" />
                <MinusIcon aria-hidden="true" className="hidden size-5 shrink-0 text-muted-foreground group-open:block" />
              </summary>
              <p className="-mt-1.5 px-5 pb-5 text-base leading-[25px] text-muted-foreground md:-mt-2.5 md:px-6">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
