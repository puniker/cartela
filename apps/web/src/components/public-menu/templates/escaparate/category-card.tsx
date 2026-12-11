import Image from "next/image";
import { ArrowUpRightIcon } from "lucide-react";

import type { MenuTexts } from "@/lib/public-menu/menu-i18n";
import type { CategoryView } from "@/lib/public-menu/view-model";
import { cn } from "@/lib/utils";

import { dishCount, langOf } from "../../shared/text-helpers";
import { cardLayout, categoryCover, EAGER_CARDS, initialOf, type CardTone } from "./layout";
import { cardAnchorId, categoryViewId } from "./navigation";

/** Bloque sin foto: color del negocio (`primary`/`onPrimary`) o su tinte (`primarySoft`/`primaryText`), ≥ 4.5:1. */
export const TONE_BLOCK: Record<CardTone, string> = {
  primary: "border-(--pm-primary-border) bg-(--pm-primary) text-(--pm-on-primary)",
  soft: "border-transparent bg-(--pm-primary-soft) text-(--pm-primary-text)",
};

/** Círculo de la flecha (decorativo) según el bloque; sobre foto, blanco con tinta. */
const TONE_ARROW: Record<CardTone, string> = {
  primary: "bg-(--pm-on-primary) text-(--pm-primary)",
  soft: "bg-(--pm-primary) text-(--pm-on-primary)",
};

/**
 * Tarjeta de categoría de la portada. Con foto (la del primer plato que la tenga): la foto con
 * un degradado negro y el texto en blanco fijo (≥ 4.5:1 en la zona del texto). Sin foto, o si
 * la foto no carga (`data-dish-photo`, `MenuEnhancements`): bloque de color con el nombre en
 * grande y la inicial de fondo. El enlace va en el nombre y su `::after` cubre la tarjeta.
 */
export function CategoryCard({
  category,
  index,
  total,
  texts,
}: {
  category: CategoryView;
  index: number;
  total: number;
  texts: Pick<MenuTexts, "dishCountOne" | "dishCountOther">;
}) {
  const cover = categoryCover(category);
  const { wide, tone } = cardLayout(index, total);
  const name = category.name;

  return (
    <li className={wide ? "col-span-2 md:col-span-1" : undefined}>
      <article
        id={cardAnchorId(category.id)}
        data-dish=""
        data-photo={cover ? "" : undefined}
        className={cn(
          "pm-esc-press group relative isolate flex h-full overflow-hidden rounded-3xl border shadow-sm",
          wide ? "aspect-[16/10] md:aspect-[4/5]" : "aspect-[4/5]",
          TONE_BLOCK[tone],
          "data-photo:border-transparent data-photo:text-white",
          "has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring has-[a:focus-visible]:ring-offset-2 has-[a:focus-visible]:ring-offset-background",
        )}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-8 -right-2 font-(family-name:--pm-font-heading) text-[10rem] leading-none font-black opacity-15 select-none group-data-photo:hidden"
        >
          {initialOf(name.text)}
        </span>

        {cover ? (
          <div data-dish-photo="" className="absolute inset-0 -z-10 bg-muted">
            {/* Decorativa: el nombre de la categoría va encima. */}
            <Image
              src={cover}
              alt=""
              fill
              sizes={
                wide
                  ? "(min-width: 1024px) 240px, (min-width: 768px) 33vw, calc(100vw - 2rem)"
                  : "(min-width: 1024px) 240px, (min-width: 768px) 33vw, 50vw"
              }
              loading={index < EAGER_CARDS ? "eager" : "lazy"}
              fetchPriority={index === 0 ? "high" : undefined}
              className="object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:group-hover:scale-105"
            />
            <div className="absolute inset-x-0 bottom-0 h-4/5 bg-linear-to-t from-black/85 from-10% via-black/60 via-55% to-transparent" />
          </div>
        ) : null}

        <span
          aria-hidden="true"
          className={cn(
            "absolute top-3 right-3 grid size-9 place-items-center rounded-full shadow-sm",
            TONE_ARROW[tone],
            "group-data-photo:bg-white group-data-photo:text-black",
          )}
        >
          <ArrowUpRightIcon className="size-4.5" strokeWidth={2.25} />
        </span>

        <div className="mt-auto flex w-full min-w-0 flex-col gap-1 p-4 pt-12">
          <h3
            lang={langOf(name)}
            className={cn(
              "line-clamp-3 font-(family-name:--pm-font-heading) leading-[1.1] font-extrabold tracking-tight [overflow-wrap:anywhere] group-data-photo:[text-shadow:0_1px_3px_rgb(0_0_0/0.45)]",
              wide ? "text-2xl" : "text-xl",
            )}
          >
            <a href={`#${categoryViewId(category.id)}`} className="outline-none after:absolute after:inset-0 after:content-['']">
              {name.text}
            </a>
          </h3>
          <p className="text-sm font-semibold">{dishCount(texts, category.dishes.length)}</p>
        </div>
      </article>
    </li>
  );
}
