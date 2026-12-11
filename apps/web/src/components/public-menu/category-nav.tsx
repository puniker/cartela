import type { MenuTemplateId } from "@/lib/menu-colors";
import type { CategoryView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

/** Estilo de cada chip según la plantilla. El activo lo marca `aria-current` (lo mueve `MenuEnhancements`). */
const LINK: Record<MenuTemplateId, string> = {
  // Contorno en el acento (por defecto, el color del negocio).
  clasica:
    "rounded-full border border-transparent px-4 text-muted-foreground hover:text-foreground aria-[current=true]:border-(--pm-accent-text) aria-[current=true]:text-foreground",
  // Relleno con el color del negocio.
  moderna:
    "rounded-full border border-transparent bg-muted px-4 text-foreground hover:bg-accent aria-[current=true]:border-(--pm-primary-border) aria-[current=true]:bg-(--pm-primary) aria-[current=true]:text-(--pm-on-primary)",
  // Pestañas de texto con subrayado en el acento.
  minimal:
    "rounded-none border-b-2 border-transparent px-3 text-muted-foreground hover:text-foreground aria-[current=true]:border-(--pm-accent-text) aria-[current=true]:text-foreground",
};

/** Barra sticky de categorías por anclas. No se muestra con una sola categoría. */
export function CategoryNav({
  categories,
  label,
  template,
}: {
  categories: readonly CategoryView[];
  label: string;
  template: MenuTemplateId;
}) {
  if (categories.length < 2) return null;

  return (
    <nav
      className={cn(
        "pm-nav sticky top-0 z-20 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80",
        // Indica que hay más categorías a la derecha.
        "after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:w-6 after:bg-linear-to-r after:from-transparent after:to-background",
      )}
      aria-label={label}
    >
      <ul
        className={cn(
          "pm-scroll-x mx-auto flex max-w-2xl snap-x snap-proximity gap-1 px-4 py-2 sm:px-6",
          template === "moderna" && "gap-2",
          template === "minimal" && "pb-0",
        )}
        data-menu-nav=""
      >
        {categories.map((category, index) => (
          <li key={category.id} className="shrink-0 snap-start last:pr-6">
            <a
              className={cn(
                "flex h-11 items-center text-sm font-medium whitespace-nowrap transition-colors",
                // Dentro de un contenedor con overflow el anillo exterior se recortaría: va por dentro.
                "outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset",
                LINK[template],
              )}
              href={`#${category.anchorId}`}
              lang={category.name.isFallback ? category.name.lang : undefined}
              aria-current={index === 0 ? "true" : undefined}
            >
              {category.name.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
