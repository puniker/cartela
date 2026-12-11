import { ChevronDownIcon } from "lucide-react";

import { PRODUCT_NAME } from "./brand";

type Faq = {
  question: string;
  answer: string;
};

/** Textos de design/landing.md §4. */
const FAQS: readonly Faq[] = [
  {
    question: "¿Tengo que cambiar de TPV o de forma de facturar?",
    answer: `No. ${PRODUCT_NAME} solo muestra tu carta. Sigues cobrando y facturando con tu caja de siempre, como hasta ahora.`,
  },
  {
    question: "¿Mis clientes tienen que instalar algo?",
    answer: "No. Escanean el QR con la cámara del móvil y la carta se abre en el navegador, en su idioma.",
  },
  {
    question: "¿Quién traduce la carta?",
    answer:
      "Tú escribes los textos en castellano y añades las traducciones de cada plato desde el panel. Los nombres de los alérgenos ya vienen traducidos a los ocho idiomas.",
  },
  {
    question: "¿Cuánto cuesta?",
    answer: "Crear tu carta, traducirla, marcar alérgenos y descargar el QR es gratis.",
  },
  {
    question: "¿Y si cambio algo de la carta, tengo que imprimir otro QR?",
    answer: "No. El QR siempre lleva a tu carta, y lo que cambies se ve al momento.",
  },
];

/**
 * Preguntas frecuentes con <details>/<summary> (acordeón nativo, sin JS) con el aspecto del
 * Accordion de shadcn.
 */
export function Faq() {
  return (
    <section
      id="preguntas"
      aria-labelledby="faq-title"
      className="scroll-mt-16 px-4 py-16 md:px-6 md:py-24"
    >
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="text-sm font-medium text-muted-foreground">Preguntas</p>
          <h2 id="faq-title" className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
            Preguntas frecuentes
          </h2>
        </div>
        <div className="mt-12">
          {FAQS.map((faq) => (
            <details key={faq.question} className="group border-b last:border-b-0">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 text-left text-sm font-medium transition-all hover:underline md:text-base [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ChevronDownIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <p className="pb-4 text-sm leading-6 text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
