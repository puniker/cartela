import { ALLERGEN_CODES, type AllergenCode } from "@cartela/shared/allergens";

import { AllergenIcon } from "@/components/allergens";
import { cn } from "@/lib/utils";

import { Container, Eyebrow, SECTION_PADDING, SECTION_TITLE } from "./section";

/**
 * Nombres en castellano del catálogo de alérgenos (`apps/api/db/migrations/V2__seed_catalogs.sql`).
 * La landing no llama a la API: si cambia el catálogo, cambiar aquí.
 */
const ALLERGEN_NAMES_ES: Record<AllergenCode, string> = {
  gluten: "Gluten",
  crustaceans: "Crustáceos",
  eggs: "Huevos",
  fish: "Pescado",
  peanuts: "Cacahuetes",
  soy: "Soja",
  milk: "Leche",
  tree_nuts: "Frutos de cáscara",
  celery: "Apio",
  mustard: "Mostaza",
  sesame: "Sésamo",
  sulphites: "Sulfitos",
  lupin: "Altramuces",
  molluscs: "Moluscos",
};

/**
 * «Alérgenos»: bloque oscuro con los 14 de la UE (icono + texto). Fondo `foreground` y textos
 * `background` (el par «Agotado» del sistema, 15.7:1); el antetítulo en amarillo de marca.
 */
export function AllergensSection() {
  return (
    <section aria-labelledby="alergenos-title" className="bg-foreground text-background">
      <Container
        className={cn("flex flex-col gap-8 md:gap-10 xl:flex-row xl:items-center xl:gap-16", SECTION_PADDING)}
      >
        <div className="flex flex-col gap-3 md:gap-5 xl:w-[38%] xl:max-w-[480px] xl:shrink-0">
          <Eyebrow className="text-brand-accent">Alérgenos</Eyebrow>
          <h2 id="alergenos-title" className={cn(SECTION_TITLE, "xl:leading-[46px]")}>
            Los 14 de la UE, con icono y texto. Siempre.
          </h2>
          <p className="max-w-[640px] text-base leading-6 text-pretty text-background/75 md:text-lg md:leading-[27px]">
            Marcas los alérgenos de cada plato en castellano y salen bien traducidos a los 8 idiomas. Nadie
            los traduce a mano ni con una máquina: vienen revisados.
          </p>
        </div>
        <ul
          aria-label="Los 14 alérgenos"
          className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3 md:gap-3 lg:grid-cols-4 xl:grid-cols-3"
        >
          {ALLERGEN_CODES.map((code) => (
            <li
              key={code}
              className="flex min-h-14 items-center gap-2.5 rounded-[16px] border border-white/15 bg-white/8 px-3 py-3 md:gap-3 md:px-4 md:py-3.5"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-brand-accent text-on-brand-accent">
                <AllergenIcon code={code} className="size-5" />
              </span>
              <span className="text-[15px] leading-tight font-bold md:text-base">{ALLERGEN_NAMES_ES[code]}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
