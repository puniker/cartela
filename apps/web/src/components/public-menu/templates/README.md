# Plantillas de la carta

Cada plantilla vive en su carpeta, autocontenida. Ningún fichero común conoce ids de plantillas: todo sale de los manifiestos (`lib/public-menu/template.ts` es la API de metadatos). Contrato completo: `specs/plantillas-carta-v2/spec.md` §3.

## Añadir una plantilla

1. **Copia `_base/`** a `templates/<id>/`. El id es el de la BD: `/^[a-z][a-z0-9-]{1,31}$/`. En la copia:
   - borra `_base/README.md` y el comentario «NO está en ../catalog.ts» de `manifest.ts`;
   - renombra `BaseMenu`, `BaseThumbnail`, `BaseStyles`, `getBaseTexts`/`BASE_TEXTS`, `base-styles.tsx` y `base.css` con el nombre de tu plantilla;
   - renombra la clase global `.pm-base-heading`: las clases del CSS propio llevan el prefijo de la plantilla (`.pm-<id>-…`) para no chocar con las de otras.
2. **`manifest.ts`** (export `default`, con `defineMenuTemplate`): `id`, `name` y `description` de respaldo (los visibles los da el catálogo de la API), `ground` (`tone` + fondo `#RRGGBB`, paleta fija), `headingFont`, **`editable`** (los parámetros que Diseño deja personalizar: `primary`, `accent`, `background` y `fonts`, la lista de letras permitidas; sin declarar no se edita nada y la carta usa su `ground` y `headingFont`; lo no declarado se ignora en la carta, la vista previa y Diseño, pero se conserva en la BD), `contract: MENU_TEMPLATE_CONTRACT` y los loaders `loadMenu`/`loadThumbnail` (`() => import("./index").then((m) => m.MiMenu)`). Solo una plantilla lleva `isDefault` (la de respaldo; hoy, Mantel).
3. **`index.tsx`**: la carta, con `MenuTemplateProps` (`types.ts`) y la raíz `<MenuRoot template={manifest.id} …>`. Usa las piezas de `../../shared/`: alérgenos (`AllergenList`), precio, logo o monograma (`BusinessMark`), selector y hoja de idiomas (`LanguagePill` + `LanguageSheet`), icono de categoría (`CategoryIcon`, deducido del nombre: `lib/public-menu/category-icons.ts`), agotado (`SoldOutBadge`), avisos de alergias y de textos sin traducir (global y por plato), carta vacía (`EmptyMenu`), pie (`MenuFooter`) y el pie «hecha con Cartela» (`MadeWithCartela`, **siempre lo último de la página**, spec rediseno-v4 D9).
4. **`thumbnail.tsx`**: la miniatura del selector, con `MenuThumbnailProps` y `<MenuThumbnailRoot template={manifest.id} …>`. Estática: sin islas ni CSS propio.
5. **`texts.ts`** si necesitas textos propios: los 8 idiomas completos, con fallback a `es`.
6. **Islas y CSS** con `islands.tsx` (ver abajo).
7. **Una línea en `catalog.ts`**: `export { default as <nombre> } from "./<carpeta>/manifest";`. El nombre del export tiene que ser un identificador JS: `mi-plantilla` → `miPlantilla`.
8. **Migración** `apps/api/db/migrations/V<n+1>__template_<id>.sql` con la fila: `INSERT INTO templates (id, name, description, is_premium, position) VALUES ('<id>', '<Nombre>', '<Descripción>', 0, <posición>);`. Las migraciones aplicadas no se tocan.
9. Comprueba: `pnpm lint && pnpm typecheck`, `pnpm --filter @cartela/web test` y `pnpm --filter @cartela/api test`. El test de conformidad y el de coherencia la recorren solos.

**Familias de variantes:** una carpeta puede exportar un array de manifiestos que comparten maqueta (con una prop `variant`).

Plantillas registradas (spec rediseno-v4 D5): `mantel/` (restaurante, `isDefault`), `noche/` (bar de copas, siempre oscura) y `manana/` (cafetería). Tipografía de títulos (D7): `serif` → Fraunces, `rounded` → Nunito, `sans` → la display de la plantilla (`--pm-font-display` en su raíz; Noche: Big Shoulders; si no, Hanken Grotesk en negrita, la del cuerpo, sin descarga extra). Las fuentes están en el root layout con `preload: false`: solo se descarga la que se pinta.

## Reglas (spec §3.3, resumen)

- Raíz con `MenuRoot` (miniatura con `MenuThumbnailRoot`). La plantilla añade sus clases con `className`.
- Universal: la carta y sus componentes de servidor sin hooks, sin `async` y sin `server-only`, `next/headers` ni `lib/api/server`. Interacción en islas `"use client"` con props serializables.
- Colores solo con tokens (`bg-background`, `text-muted-foreground`, `bg-card`…) y `--pm-*`. Nada de `dark:` ni hex sueltos (salvo degradados sobre foto).
- Fotos: `data-dish` (+ `data-photo`) en el plato y `data-dish-photo` en el contenedor; `next/image` con `sizes`; solo la primera imagen visible se precarga.
- Sin Radix ni componentes interactivos de shadcn. Se permiten `Badge` y `Card`.
- Textos fijos de `texts` (`MenuTexts`); los propios, en `texts.ts`.
- Vistas (hojas inferiores y pantallas completas): `data-pm-view="sheet|screen"` con `id`, `role="dialog"`, `aria-modal` y `aria-labelledby`, más la clase `pm-view` (la visibilidad la decide `public-menu.css`; no pongas `display` en utilidades). Se abren con enlaces `#<id>`; `data-pm-close` cierra (`="all"`, todas) y `data-pm-step` cambia de vista sin entrada en el historial. Sin JS funcionan con `:target`; la lógica (foco, Escape, `inert`, «atrás») está en `shared/menu-views.ts`, dentro de `MenuEnhancements`: no hace falta isla propia.
- Agotados: `dish.soldOut` → `SoldOutBadge`, texto apagado y foto apagada. La API pública envía los agotados con `is_available: false` (plan backend-propio §6.5), así que toda plantilla tiene que pintarlos.

## Islas y CSS

En `/c`, Turbopack mete en la página **todo** módulo `"use client"` alcanzable desde el servidor (también por `import()`) y todo CSS importado por un componente de servidor, aunque sea de otra plantilla. Medido (con la antigua plantilla Clásica): con imports directos, la carta cargaba 4,9 KB gzip de islas ajenas y su CSS; con esta regla, 0,3 KB y sin CSS ajeno. Por eso:

- Los componentes de servidor importan islas **solo** desde `./islands`.
- `islands.tsx` es `"use client"` y exporta cada isla como `dynamic(() => import("./mi-isla").then((m) => m.MiIsla))`: import literal, sin `ssr: false` y sin imports estáticos de módulos locales ni CSS.
- El CSS propio se importa desde un módulo de isla cargado así. Si hay CSS pero no islas, una isla mínima que importa el CSS y devuelve `null` (`_base/base-styles.tsx`).
- Las constantes que use el servidor no van en módulos `"use client"`.

Coste medido: el runtime de `next/dynamic` añade unos 1,5 KB gzip una sola vez a todas las cartas cuando la primera plantilla registrada tiene islas; después, unos 0,3 KB por cada plantilla con islas.

El registro (`registry.ts`, `thumbnails.ts`) carga la carta y la miniatura con `React.lazy` desde el manifiesto. Eso aligera la vista previa y el selector, pero **no** sustituye a esta regla en `/c`.

## Qué valida el test

`conformance.test.tsx`, para cada plantilla registrada y para `_base`:

- Manifiesto: id con el patrón y único, nombre y descripción, fondo `#RRGGBB` con un tono coherente (texto ≥ 7:1, secundario y principal ≥ 4.5:1), tipografía válida, versión del contrato y exactamente una `isDefault`.
- Carta (con `prerender`, que espera a `lazy`/`dynamic`), sin `console.error`, con: carta de ejemplo, carta vacía, con y sin fotos, «Según mercado», otro idioma y fallback (`lang="es"` y aviso). Todos los platos en el HTML del servidor, aviso de alergias y raíz con `id="carta"`, `data-template` y `data-theme-scope`.
- Miniatura: pinta, `aria-hidden` y `data-template`.
- Islas y CSS: la regla de arriba, leyendo los ficheros de la carpeta.

`catalog-coherence.test.ts` compara con las migraciones: toda implementada tiene fila, toda gratuita del catálogo está implementada y el `DEFAULT` de `businesses.template_id` es la `isDefault`.

## BD frente a código

- **Manda la BD** (catálogo de la API): disponibilidad, `is_premium`, orden, nombre y descripción visibles.
- **Manda el código** (manifiesto): implementación, paleta, tipografía por defecto y textos de respaldo.
- Fila sin implementación: premium → «Más plantillas · Próximamente» en Diseño (se puede mirar, nunca aplicar; miniatura estática de `lib/design/coming-soon-templates.ts`); gratuita → miniatura genérica deshabilitada en la galería y rechazada al guardar. Si un negocio la tiene, la carta usa la plantilla por defecto.
- Implementación sin fila: no sale en el selector y la API la rechaza.
