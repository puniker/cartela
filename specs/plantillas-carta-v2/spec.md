# Spec — Plantillas de carta v2: variedad de forma, paleta fija y vista previa realista

> **Nota de estado (2026-12-12, rediseño v4).** Las plantillas de lista (Clásica, Moderna y Minimal, `templates/lista/`) se sustituyeron por **Mantel**, **Noche** y **Mañana** ([`specs/rediseno-v4/spec.md`](../rediseno-v4/spec.md) D5; migración V5) y la carpeta `lista/` ya no existe. El **sistema de plantillas sigue vigente**: manifiestos, registro diferido, islas, paleta fija (`ground`), vista previa por iframe y tests de conformidad y coherencia (§3, §4, §4bis, §8). Lo que este documento cuenta de las plantillas concretas, de «Pro» o del plan de pago es histórico: hoy todo es gratis y las plantillas futuras salen como «Próximamente». Especificación vigente de las plantillas: [`design/plantillas-carta.md`](../../design/plantillas-carta.md).

Estado (2026-12-11): fase 0 implementada, con el sistema de plantillas escalable (§4bis). En `main` están registradas Clásica, Moderna y Minimal; las dos plantillas de forma propia de la fase 1 están aparcadas (Anexo A). Las firmas reales están en el código (`templates/define-template.ts`, `templates/types.ts`, `templates/README.md`, `shared/*`, `lib/public-menu/template.ts`, `lib/menu-colors.ts`, `lib/design/preview-protocol.ts`). Referencias: `design/plantillas-carta.md`, `specs/diseno-carta/spec.md` (página Diseño), `specs/backend-propio/plan.md`, `design/sistema-visual.md`.

## 1. Objetivo

Petición del usuario: «Las plantillas de carta son demasiado parecidas. Quiero variedad en la FORMA de mostrar la carta. Pon dos plantillas nuevas y diferentes. En la pantalla de Diseño quiero a la derecha una vista previa REALISTA. Las plantillas no tienen modo claro ni oscuro: son como son, inmutables.»

Petición posterior: «ir añadiendo plantillas con el tiempo, fácil y lo más desacoplado posible» (§4bis).

Usuarios afectados:
- Clientes del local, que leen la carta en el móvil por QR.
- El admin del local, que elige la plantilla y la ve en Diseño (`/panel/diseno`).

## 2. Decisiones

| # | Decisión | Motivo |
|---|---|---|
| D1 | Cada plantilla es su propio árbol de componentes, en `components/public-menu/templates/<carpeta>/`. `public-menu.tsx` solo prepara los datos y elige el componente con un registro. | Variar la forma, no solo las clases. |
| D2 | Clásica, Moderna y Minimal son variantes de una misma maqueta de lista larga. Viven juntas en `templates/lista/` con `variant`, sin triplicar código. Su aspecto no cambia, salvo que pierden el modo oscuro. | Siguen siendo la misma forma. |
| D3 | **Sin claro ni oscuro en la carta.** Cada plantilla tiene una paleta base fija (`ground`, en su manifiesto). La raíz de la carta fuerza su tono con `data-theme-scope`, sea cual sea el tema del dispositivo (`.dark` de next-themes). Se quita el `ThemeToggleButton` de la carta. | «Inmutables». |
| D4 | La personalización sigue: color principal, acento, fondo, tipografía y logo. Se calcula **un solo juego** de colores, con AA contra la paleta de la plantilla. | Supuesto del PM, confirmado. |
| D5 | Fondo elegido por el negocio. En una plantilla de tono claro se usa tal cual, con ajuste a 7:1, y puede quedar oscuro como hasta ahora. En una plantilla de tono **oscuro** se usa su versión oscura (`darkPage`, el tinte del 88 % de siempre): la plantilla sigue siendo oscura. | La plantilla oscura es oscura por diseño. |
| D6 | Dos plantillas nuevas de forma propia: aparcadas, ver Anexo A. | Lo pide el usuario. |
| D7 | Las plantillas son componentes **universales**: sin `"use client"` en la raíz, síncronos, sin datos propios y sin imports `server-only`. Así se renderizan en el servidor en `/c/...` y dentro de un host de cliente en la vista previa. La interacción va en islas `"use client"` con props serializables. | Una sola implementación para la carta y la vista previa. |
| D8 | Vista previa realista: un `iframe` de 390 px dentro de un marco de teléfono, apuntando a **`/vista-previa`**. Es una ruta propia fuera de `/panel` y protegida en `proxy.ts`. Renderiza la carta REAL del negocio con el borrador, que llega por `postMessage`. | Media queries, `position: fixed` y gestos reales. El logo nuevo es un `blob:`. |
| D9 | `/vista-previa` y no `/panel/diseno/vista-previa`. | Un segmento hijo de `/panel` hereda siempre `app/panel/layout.tsx` (sidebar, cabecera) y Next no deja saltarse un layout padre. Moverlo a un route group obligaría a mover todo `/panel`, que tiene trabajo del QR sin commitear. |
| D10 | Las miniaturas del selector de plantillas siguen siendo maquetas estáticas, una por plantilla y en su carpeta. No se usan iframes. | Varios iframes serían demasiado pesados para una rejilla. |
| D11 | Cada plantilla se declara con un **manifiesto** en su carpeta y se registra con una línea en `templates/catalog.ts`. Ningún fichero común conoce ids de plantillas (§4bis). | Añadir plantillas con el tiempo, fácil y desacoplado. |

## 3. Contrato de plantilla

### 3.1 Estructura de ficheros

```
components/public-menu/
  public-menu.tsx            prepara los datos y despacha (D1)
  public-menu.css            estilos comunes (.pm, .pm-scroll-x, .pm-fade-*)
  menu-colors.css            un juego de colores + tipografía (§4)
  menu-status-page.tsx       404 y errores (sin plantilla)
  shared/                    piezas reutilizables (§3.4)
  templates/
    README.md                guía para añadir una plantilla (§4bis.7)
    types.ts                 MenuTemplateProps, MenuThumbnailProps
    define-template.ts       defineMenuTemplate, MenuTemplateManifest, MENU_TEMPLATE_CONTRACT, MENU_TEMPLATE_ID_PATTERN
    catalog.ts               índice: una línea por carpeta (§4bis.3)
    manifests.ts             MENU_TEMPLATE_MANIFESTS (aplanado) e ImplementedMenuTemplate
    registry.ts              MENU_TEMPLATE_COMPONENTS: id → carta con React.lazy (servidor y host de la vista previa)
    thumbnails.ts            MENU_THUMBNAIL_COMPONENTS: id → miniatura con React.lazy (selector del panel)
    conformance.test.tsx     test de conformidad de todas las plantillas (§4bis.6)
    catalog-coherence.test.ts  manifiestos frente a migraciones (§4bis.6)
    lista/                   clasica, moderna y minimal (variant); manifest.ts exporta un array
    _base/                   plantilla de partida copiable, sin registrar
```

### 3.2 Props comunes

```ts
// components/public-menu/templates/types.ts
export type MenuTemplateProps = {
  business: PublicMenuBusiness;        // nombre, slug, ubicación, idiomas activos…
  lang: AppLanguage;                   // idioma de la carta
  view: MenuView;                      // buildMenuView(menu, lang, catálogo de alérgenos): textos con fallback, precios, alérgenos
  texts: MenuTexts;                    // getMenuTexts(lang)
  colors: MenuColors;                  // un solo juego (§4), ya derivado con la plantilla
  font: MenuFont;                      // tipografía efectiva de los títulos (resolveMenuFont)
  logoUrl: string | null;              // URL pública del logo o blob: en la vista previa
};

export type MenuThumbnailProps = {
  colors: MenuColors;                  // derivados CON ESTA plantilla
  font: MenuFont;
  name: string;
  logoUrl: string | null;
};
```

- El catálogo de alérgenos llega ya resuelto en `view`: cada `DishView.allergens` trae código, texto fijo en el idioma y fallback.
- `PublicMenu({ menu, lang, allergenCatalog, logoUrl? })` hace lo siguiente:
  1. Resuelve la plantilla (`resolveMenuTemplate`): la del negocio si está implementada; si no, la `isDefault`.
  2. Deriva los colores (`deriveMenuColors(primary, { ground: getMenuTemplateGround(template), accent, background })`).
  3. Construye `view` y `texts`.
  4. Pinta `MENU_TEMPLATE_COMPONENTS[template]` (registro diferido, §4bis.4).
- `logoUrl` es opcional: `undefined` significa `getLogoUrl(business.logoPath)`. La vista previa pasa aquí el `blob:`.

### 3.3 Reglas de una plantilla

1. **Raíz.** Toda plantilla pinta su raíz con `<MenuRoot>` (`shared/menu-root.tsx`), que pone:
   - `id="carta"`, `lang` y la clase `pm`.
   - `menuColorAttributes(colors)`: `data-menu-colors` y `data-theme-scope="light|dark"`.
   - `data-template`, `data-menu-font` y `style={menuColorStyle(colors)}`.
   - El `<style>` del `body`, con el fondo y `color-scheme` (§4.3).
   - `<MenuEnhancements>`.

   La plantilla añade sus clases con `className`.
2. **Universal (D7).** La raíz y los componentes de servidor de la plantilla no pueden:
   - usar hooks;
   - ser `async`;
   - importar `server-only`, `next/headers` ni nada de `lib/api/server`.

   La interacción va en islas `"use client"`, con props serializables: nada de funciones desde un componente sin directiva.
3. **Colores** solo con tokens (`bg-background`, `text-muted-foreground`, `bg-card`…) y con las variables `--pm-*` del negocio:
   - `--pm-primary`, `--pm-on-primary`, `--pm-primary-text`, `--pm-primary-soft`, `--pm-primary-border`, `--pm-accent-text`;
   - `--pm-font-heading` para los títulos.

   **Nada de utilidades `dark:`** dentro de la carta. El tono lo fija la plantilla, no el tema. Tampoco hex sueltos, salvo degradados sobre foto (`from-black/70`), que van siempre sobre una foto o sobre el color del negocio, nunca sobre texto que dependa de ellos sin contraste comprobado.
4. **Fotos rotas.** El contenedor de la foto lleva `data-dish-photo` y el plato lleva `data-dish` (más `data-photo` si tiene foto). Así `MenuEnhancements` oculta la foto si no carga y la plantilla cae a su versión sin foto. Si una plantilla usa la foto de otra forma (fondo de una ficha, portada de categoría), su isla escucha `error` y cae a la versión sin foto.
5. **Imágenes** con `next/image`, con `sizes` correcto:
   - solo la primera imagen visible lleva `preload` o `fetchPriority="high"`;
   - el resto, `loading="lazy"`.

   El logo va con `<MenuLogo>`, que usa `<img>` si la URL es `blob:`.
6. **Sin Radix** ni componentes de shadcn interactivos (Dialog, Sheet, Tabs, Carousel…) en la carta. Se permiten los presentacionales sin Radix: `Badge` y `Card`.
7. **Textos fijos** de `texts` (los 8 idiomas). Si una plantilla necesita textos propios, van en `templates/<carpeta>/texts.ts`, completos en los 8 idiomas y con fallback a `es`.
8. **Islas y CSS propio** solo a través de `islands.tsx` (§4bis.4). Lo comprueba el test de conformidad.

### 3.4 Piezas compartidas (`components/public-menu/shared/`)

| Pieza | Qué hace |
|---|---|
| `menu-root.tsx` | La raíz (§3.3.1). |
| `menu-enhancements.tsx` | Isla existente, movida aquí: cookie de idioma, categoría activa si hay `[data-menu-nav]` y fotos rotas. |
| `language-switcher.tsx` | Fila de idiomas sin JS. Acepta `className` y `tone` para colocarla sobre fondos distintos. |
| `allergen-list.tsx` | Lista de alérgenos: icono + texto, `aria-label={texts.allergens}`, `lang` en los fallback. No pinta nada si el plato no tiene alérgenos. Acepta `className` y `size` (`sm`/`md`). |
| `dish-price.tsx` | Precio (`dish.price`, ya formateado o «Según mercado»). Lleva `tabular-nums`, y si es «según mercado» puede partir línea. |
| `menu-logo.tsx` | Logo con placa blanca si la página es oscura (`.pm-logo-plate`). Usa `next/image`, o `<img>` con `blob:`. |
| `allergy-notice.tsx` | Aviso fijo de alergias. Acepta `className`. |
| `powered-by.tsx` | Atribución «Carta digital con Cartela». |
| `untranslated-note.tsx` | Aviso de textos sin traducir (solo si `view.hasFallback && lang !== "es"`). |
| `thumbnail-root.tsx` | `MenuThumbnailRoot({ template, colors, font, className?, children })`: la raíz `aria-hidden` de las miniaturas, con colores, tono y tipografía. Toda miniatura la usa. |
| `text-helpers.ts` | `langOf(text)` (atributo `lang` de un `LocalizedText` en fallback) y `fillText(template, vars)` para los textos con `{n}`, `{current}` y `{total}` (§6). |

## 4. Colores: un solo juego por plantilla

### 4.1 Paletas fijas

La paleta base es el campo `ground` del manifiesto de cada plantilla (§4bis.2). `lib/menu-colors.ts` no conoce plantillas: solo define el tipo y recibe la paleta por parámetro.

```ts
// lib/menu-colors.ts
export type MenuTone = "light" | "dark";
export type MenuTemplateGround = { readonly tone: MenuTone; readonly background: string };

// lib/public-menu/template.ts: paleta de una plantilla; id no implementado → la de la plantilla isDefault
export function getMenuTemplateGround(id: string | null | undefined): MenuTemplateGround;
```

| Plantilla (manifiesto) | `ground.tone` | `ground.background` |
|---|---|---|
| `clasica` (`lista/manifest.ts`) | `light` | `#FFFFFF` |
| `moderna` (`lista/manifest.ts`) | `light` | `#FFFFFF` |
| `minimal` (`lista/manifest.ts`) | `light` | `#FFFFFF` |

Paletas de las plantillas aparcadas: Anexo A.

- Las demás superficies (`card`, `muted`, `mutedForeground`, `border`) se derivan de la página con `deriveSurfaces`, el algoritmo existente.
- Con `#FFFFFF` salen exactamente los tokens claros de shadcn. Con un negro, los equivalentes oscuros.
- La paleta la fija cada plantilla en su manifiesto. El test de conformidad comprueba que el tono declarado corresponde al fondo y que cumple los contrastes (§4bis.6).

### 4.2 Derivación

`deriveMenuColors(primary, { ground, accent?, background? }): MenuColors` (`MenuColorOptions = { ground: MenuTemplateGround } & MenuColorChoices`), un juego. Quien llama pasa la paleta con `getMenuTemplateGround(id)`:

| Caso | Página |
|---|---|
| Sin fondo elegido | `ground.background` |
| Con fondo, `ground.tone` `light` | `lightPage(fondo)`, como hoy |
| Con fondo, `ground.tone` `dark` | `darkPage(fondo)` (D5) |

- Siempre hay `surfaces`.
- `tone` es el tono efectivo de la página. Sustituye a `pageIsDark` y puede ser `dark` en una plantilla clara con fondo oscuro.
- El principal, el acento y los textos se corrigen como hoy:
  - superficie `primary`: según el tono de la **plantilla** (hacia negro, suave 0.9, en las claras; hacia blanco, suave 0.8, en las oscuras), como cada tema antes;
  - textos: alejándose de la página.
- Garantías: las de hoy, ahora contra la paleta efectiva.

| Par | Mínimo |
|---|---|
| Texto principal / página | ≥ 7:1 |
| `mutedForeground` / página, card y muted | ≥ 4.5:1 |
| `primaryText` / página, card, muted y `primarySoft` | ≥ 4.5:1 |
| `accentText` / página, card y muted (**no** contra `primarySoft`: el algoritmo nunca lo ha garantizado; sobre `primarySoft` va `primaryText`) | ≥ 4.5:1 |
| `primary` / `onPrimary` | ≥ 4.5:1 |
| `primaryBorder` | Si `primary` no llega a 3:1 con la página, es `primaryText`; si no, `"transparent"` |

- Desaparecen: `MenuColors.dark`, la firma obsoleta `deriveMenuColors(hex, template)`, `TEMPLATE_BACKGROUNDS`, `LIGHT_BACKGROUNDS`/`DARK_BACKGROUNDS` como fondos «de tema» y las variables `--menu-*-dark`.
- `getColorPreview(primary, template, { accent, background })` (`lib/settings/appearance.ts`) obtiene la paleta con `getMenuTemplateGround(template)` y llama a `colorPreviewForGround(primary, ground, opciones)`. Avisa de los ajustes. Añade `backgroundToned: boolean`: el fondo elegido se ha oscurecido porque la plantilla es oscura. El panel lo explica con su propio texto.
- El algoritmo sigue soportando plantillas oscuras aunque hoy no haya ninguna registrada. Los tests de color usan paletas de referencia: marfil `#F6F3EE` (clara) y negro cálido `#0F0E0D` (oscura).

### 4.3 CSS

- `menuColorStyle(colors)` inyecta:
  - `--menu-primary`, `--menu-on-primary`, `--menu-primary-text`, `--menu-primary-soft`, `--menu-primary-border`;
  - `--menu-accent-text`, solo con acento elegido;
  - `--menu-bg`, `--menu-fg`, `--menu-card`, `--menu-muted`, `--menu-muted-fg`, `--menu-border`, siempre.
- `menuColorAttributes(colors)` devuelve `{ "data-menu-colors": "", "data-theme-scope": colors.tone }`.
- `menu-colors.css` aplica en `[data-menu-colors][data-theme-scope]`, con especificidad 0,2,0, por encima de `[data-theme-scope]` de `globals.css`:
  - las `--pm-*`;
  - la sustitución de `--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`, `--border` y `--ring`.

  Ya no hay rama `.dark`. La placa del logo depende de `[data-theme-scope="dark"]`.
- `globals.css`:
  - Se quita `[data-menu-tone="dark"]`; el ámbito oscuro lo da `data-theme-scope`.
  - La variante `dark` de Tailwind respeta los ámbitos: `@custom-variant dark (&:is(.dark *, [data-theme-scope=dark] *):not(:where([data-theme-scope=light] *)));`. El `:where` mantiene la especificidad de siempre. Así `Badge` y cualquier `dark:` heredado de shadcn siguen el tono de la plantilla y no el del dispositivo. En el panel, sin ámbitos, no cambia nada.
- `menuBodyCss(colors)` sustituye a `menuBodyBackgroundCss`. Devuelve `html:has([data-menu-body="<key>"]){color-scheme:<tone>!important}body:has([data-menu-body="<key>"]){background-color:<página>}`, con `key = menuBodyKey(colors)`. `MenuRoot` pone `data-menu-body` en la raíz. El `:has()` hace falta porque React no retira del `<head>` los `<style>` ya subidos: en la vista previa, al volver a una combinación anterior, ganaría el último insertado, que ya estaría obsoleto. Sin `:has()` (Firefox < 121, Safari < 15.4) solo se pierde el fondo al estirar el scroll.
  - El `!important` gana al `style="color-scheme: dark"` que pone next-themes en `<html>`.
  - El `href` del `<style>` depende del contenido (`menu-body-<tone>-<hex>`). React deduplica por `href` y, si no, la vista previa no se actualizaría.
- `viewport.themeColor` de `/c/...`: un solo valor, `colors.primary`, sin `media`.

## 4bis. Sistema de plantillas escalable

Petición del usuario: «ir añadiendo plantillas con el tiempo, fácil y lo más desacoplado posible». Implementado en fase 0. Guía práctica: `apps/web/src/components/public-menu/templates/README.md`.

Principio: **cada plantilla es una carpeta autocontenida** y ningún fichero común conoce ids de plantillas. Todo sale de los manifiestos. La API de metadatos de la web es `lib/public-menu/template.ts`.

### 4bis.1 Estructura de una carpeta

```
templates/<carpeta>/
  manifest.ts      export default defineMenuTemplate({...}) (o un array de manifiestos)
  index.tsx        la carta (componente universal, MenuTemplateProps, raíz MenuRoot)
  thumbnail.tsx    la miniatura del selector (MenuThumbnailProps, raíz MenuThumbnailRoot), estática
  texts.ts         opcional: textos propios en los 8 idiomas, fallback a es
  islands.tsx      opcional: única puerta a las islas y al CSS propio (§4bis.4)
  *.css            opcional: solo importado desde un módulo de isla
  *.test.ts        opcional: tests propios
```

Una carpeta puede aportar **varios manifiestos** exportando un array. Es el caso de `lista/`: Clásica, Moderna y Minimal comparten maqueta y se distinguen con `variant`.

### 4bis.2 Manifiesto (`templates/define-template.ts`)

`defineMenuTemplate(manifest)` es una identidad tipada: valida la forma y conserva el id literal.

| Campo | Tipo | Qué es |
|---|---|---|
| `id` | `string` | = `templates.id` en la BD. Patrón `MENU_TEMPLATE_ID_PATTERN` (`/^[a-z][a-z0-9-]{1,31}$/`). |
| `name` | `string` | Nombre de respaldo. El visible lo da el catálogo de la API. |
| `description` | `string` | Una línea, en castellano, de respaldo. |
| `ground` | `MenuTemplateGround` | Paleta base fija: `tone` y fondo `#RRGGBB` (§4.1). |
| `headingFont` | `MenuFont` | Tipografía de los títulos cuando el negocio no elige otra. |
| `contract` | `typeof MENU_TEMPLATE_CONTRACT` | Versión del contrato de props (hoy `1`). Si cambia de forma incompatible, se sube y las plantillas que declaren otra no compilan. |
| `isDefault?` | `true` | Plantilla de respaldo. Exactamente una: hoy, Clásica. |
| `loadMenu` | `() => Promise<ComponentType<MenuTemplateProps>>` | `() => import("./index").then((m) => m.MiMenu)`. Importar el manifiesto no carga la carta. |
| `loadThumbnail` | `() => Promise<ComponentType<MenuThumbnailProps>>` | Igual, para la miniatura. |

Lo que se deriva de los manifiestos (`lib/public-menu/template.ts`):

| Símbolo | Qué da |
|---|---|
| `MenuTemplateId` | Unión de los ids implementados (`ImplementedMenuTemplate["id"]`). |
| `MENU_TEMPLATE_IDS`, `MENU_TEMPLATE_MANIFESTS` | Ids y manifiestos implementados. |
| `DEFAULT_MENU_TEMPLATE` | Id de la `isDefault`. |
| `isMenuTemplateId(value)` | El valor es una plantilla implementada. |
| `getMenuTemplate(id)` | Manifiesto o `undefined`. |
| `resolveMenuTemplate(id)` | El id si está implementado; si no, la `isDefault`. |
| `getMenuTemplateGround(id)` | `ground` del manifiesto; id no implementado → el de la `isDefault`. |
| `defaultMenuFont(id)` | `headingFont` del manifiesto; id no implementado → el de la `isDefault`. |
| `resolveMenuFont(template, font)` | La tipografía elegida o, si no hay, `defaultMenuFont(template)`. |
| `TEMPLATE_NAMES` (`lib/design/draft.ts`) | `id → name` de los manifiestos. |

Desaparecen las listas paralelas `TEMPLATE_GROUNDS`, `TEMPLATE_HEADING_FONT` y `FREE_MENU_TEMPLATES`, y `MenuTemplateId` deja de ser una unión escrita a mano en `lib/menu-colors.ts` (queda un reexport `@deprecated` de puente).

### 4bis.3 Índice (`templates/catalog.ts`)

Una línea por carpeta:

```ts
export { default as lista } from "./lista/manifest";
```

`manifests.ts` aplana el namespace en `MENU_TEMPLATE_MANIFESTS`. Falla al compilar si algo exportado no es un manifiesto. El orden de los manifiestos no importa: el orden visible lo da la BD (`templates.position`).

### 4bis.4 Registro diferido y regla de islas

**Registro.** `registry.ts` (`MENU_TEMPLATE_COMPONENTS`) y `thumbnails.ts` (`MENU_THUMBNAIL_COMPONENTS`) crean un `React.lazy` por manifiesto sobre `loadMenu` y `loadThumbnail`. Son objetos estables: en un componente se indexan con un id ya resuelto, no se llama a una función. La carta va bajo `<Suspense>` en el host de la vista previa y las miniaturas, en el selector del panel.

**Regla de islas.** Los componentes de servidor de una plantilla importan sus islas **solo** desde `./islands`:
- `islands.tsx` es `"use client"` y exporta cada isla con `dynamic(() => import("./mi-isla").then((m) => m.MiIsla))`: import literal, sin `ssr: false` y sin imports estáticos de módulos locales ni de CSS.
- El CSS propio se importa desde un módulo de isla cargado así. Si hay CSS pero no islas, una isla mínima importa el CSS y devuelve `null` (`_base/base-styles.tsx`).
- Las constantes que use el servidor no van en módulos `"use client"`.
- Las miniaturas no importan islas ni CSS propio.

La vigila una comprobación estática del test de conformidad (§4bis.6).

**Por qué.** Medición con `next build`, en KB gzip, con las dos plantillas hoy aparcadas aún en el árbol (Anexo A):

| Configuración | `/c` con Clásica | `/vista-previa` |
|---|---|---|
| Registro estático | Cargaba 4,9 KB de JS de islas de otras plantillas y su CSS | Cargaba todas las plantillas: 56,8 KB |
| Registro con `React.lazy` | Sin cambio: no separa nada | Unos 23 KB |
| `React.lazy` + regla de islas | Unos 0,3 KB ajenos (los envoltorios de `islands.tsx`) y sin CSS ajeno | Unos 23 KB |

- En `/c`, Turbopack mete en la página todo módulo `"use client"` alcanzable desde el servidor, también por `import()`, y todo CSS importado desde un componente de servidor. Por eso `React.lazy` no basta y hace falta la regla de islas.
- Los platos siguen en el HTML del servidor y la tabla de rutas no cambia.
- Las miniaturas nunca arrastran islas.
- Resultado en `main` (solo la familia lista, misma carta de 32 platos): carta de Clásica 168,5 → 164,8 KB de JS y 23,9 → 21,5 KB de CSS, sin JS ni CSS de otras plantillas; `/vista-previa` 56,8 → 31,1 KB; `/panel/diseno` 98,3 → 96,6 KB.
- Prueba en seco registrando `_base` (con una isla y CSS propio): la carta de Clásica no carga `base.css`; crece 1,8 KB la primera vez que una plantilla registrada usa `next/dynamic` (≈1,5 KB del runtime de `next/dynamic`, una sola vez, y ≈0,3 KB de envoltorio por plantilla con islas).

### 4bis.5 BD frente a código

| Manda | En qué |
|---|---|
| BD (tabla `templates`, catálogo de la API `GET /v1/catalog/templates`) | Disponibilidad, `is_premium`, orden (`position`), nombre y descripción visibles. |
| Código (manifiesto) | Implementación, paleta, tipografía por defecto, y nombre y descripción de respaldo. |

Casos (`templatePickerEntries` en `lib/settings/template-picker.ts`, validación en `lib/settings/validation.ts`, `assertTemplateAllowed` en la API):

| Caso | Selector del panel | Al guardar | Carta pública |
|---|---|---|---|
| Fila gratuita e implementada | Elegible, en el orden de `position` | Se guarda | Su plantilla |
| Fila gratuita sin implementación | Oculta | La web la rechaza (`templateUnknown`) | Cae a la `isDefault` (clasica) |
| Fila premium | Bloqueada como «Pro»; con miniatura si está implementada | La rechaza la web (`templatePremium`) y la API (`premium_template`) | Si está implementada, la suya; si no, la `isDefault` |
| Implementada sin fila | No aparece | La API la rechaza (`template_not_found`) | No se puede llegar a guardar |

### 4bis.6 Tests

`templates/conformance.test.tsx` recorre todas las plantillas registradas y `_base`. Una plantilla nueva lo pasa sin tocar el test. Comprueba:
- **Manifiesto:** id con el patrón y único, nombre y descripción, fondo `#RRGGBB`, tipografía válida, versión del contrato, loaders que devuelven componentes y exactamente una `isDefault`. `_base` no está registrada.
- **Paleta:** el tono declarado corresponde al fondo y cumple AA con varios principales (texto ≥ 7:1; secundario y `primaryText` ≥ 4.5:1 contra página, card y muted; `primary`/`onPrimary` ≥ 4.5:1).
- **Carta** (con `prerender`, que espera a `lazy` y `dynamic`), sin `console.error`: menú de ejemplo, carta vacía, con y sin fotos, «Según mercado», otro idioma con fallback (`lang="es"` y aviso) y sin fallback. Todos los platos en el HTML del servidor, aviso de alergias y raíz con `id="carta"`, `data-template` y `data-theme-scope`.
- **Plantilla sin implementar:** `PublicMenu` cae a la `isDefault`.
- **Miniatura:** pinta sin errores, `aria-hidden` y `data-template`.
- **Islas y CSS:** la regla de §4bis.4, leyendo los ficheros de cada carpeta.

`templates/catalog-coherence.test.ts` compara los ids de las migraciones (`apps/api/db/migrations`) con los manifiestos:
- toda plantilla implementada tiene fila;
- toda plantilla gratuita del catálogo está implementada;
- el `DEFAULT` de `businesses.template_id` es la plantilla `isDefault`.

### 4bis.7 Cómo añadir una plantilla

Pasos completos en `templates/README.md`. Resumen:
1. Copiar `templates/_base/` a `templates/<id>/`.
2. Ajustar `manifest.ts`, la carta, la miniatura, los textos y las islas.
3. Añadir una línea en `catalog.ts`.
4. Añadir la migración `apps/api/db/migrations/V<n+1>__template_<id>.sql` con la fila en `templates`. Hoy la siguiente libre es `V5__…`.
5. `pnpm --filter @cartela/web test`: los tests de conformidad y coherencia la recorren solos.

### 4bis.8 Antes y después

| | Antes | Ahora |
|---|---|---|
| Sitios que tocar para añadir una plantilla | 7 sitios en 5 ficheros comunes de la web (unión de ids y paleta en `menu-colors.ts`; lista de gratuitas y tipografía en `template.ts`; nombres en `draft.ts`; `registry.ts`; `thumbnails.ts`) + la migración + el test del catálogo de la API | Carpeta nueva + 1 línea en `catalog.ts` + la migración (el test del catálogo de la API comprueba invariantes, no la lista exacta) |
| Ficheros comunes que conocen ids | Varios | Ninguno |
| Comprobación de que la plantilla cumple el contrato | Manual | `conformance.test.tsx` y `catalog-coherence.test.ts` |

## 5. Catálogo

En `main` el catálogo es el de `V2__seed_catalogs.sql`, sin cambios:

| `id` | `is_premium` | `position` | Implementada en la web |
|---|---|---|---|
| `clasica` | 0 | 1 | Sí (`isDefault`) |
| `moderna` | 0 | 2 | Sí |
| `minimal` | 0 | 3 | Sí |
| `pizarra` | 1 | 4 | No (bloqueada «Pro») |
| `terraza` | 1 | 5 | No (bloqueada «Pro») |

- No hay V5 en `main`: la siguiente migración libre es `V5__…`. La migración de las plantillas aparcadas está en el Anexo A.
- La API valida `template_id` contra la tabla (`assertTemplateAllowed`): no hay listas en código.
- Web: no hay listas de ids. `MenuTemplateId`, `isMenuTemplateId`, `TEMPLATE_NAMES`, la paleta y la tipografía por defecto salen de los manifiestos (§4bis.2). `lib/settings/validation.ts` reexporta `isMenuTemplateId` y desaparece `FREE_TEMPLATE_IDS`.
- Si se añade una fila al catálogo, hay que actualizar el test de integración del catálogo (`apps/api/test/integration/public-menu.test.ts`, «catálogo de plantillas»).

## 6. Textos comunes nuevos (`lib/public-menu/menu-i18n.ts`)

Se quitan `themeToggle`, `themeNames` y `MenuThemeChoice`, que quedan huérfanos. El `ThemeToggleButton` sigue en auth y onboarding sin cambios.

Se añaden estas claves, de navegación y comunes a las plantillas con vistas propias (fichas, pantallas de categoría). Pendiente de revisión nativa en eu y gl.

| clave | es | eu | ca | gl | en | fr | de | it |
|---|---|---|---|---|---|---|---|---|
| `back` | Volver | Itzuli | Tornar | Volver | Back | Retour | Zurück | Indietro |
| `close` | Cerrar | Itxi | Tanca | Pechar | Close | Fermer | Schließen | Chiudi |
| `next` | Siguiente | Hurrengoa | Següent | Seguinte | Next | Suivant | Weiter | Successivo |
| `previous` | Anterior | Aurrekoa | Anterior | Anterior | Previous | Précédent | Vorherige | Precedente |
| `position` | {current} de {total} | {current} / {total} | {current} de {total} | {current} de {total} | {current} of {total} | {current} sur {total} | {current} von {total} | {current} di {total} |
| `listView` | Ver en lista | Zerrendan ikusi | Veure en llista | Ver en lista | View as list | Voir en liste | Als Liste anzeigen | Vedi come elenco |
| `cardsView` | Ver en fichas | Fitxetan ikusi | Veure en fitxes | Ver en fichas | View as cards | Voir en fiches | Als Karten anzeigen | Vedi come schede |
| `dishCountOne` | 1 plato | Plater 1 | 1 plat | 1 prato | 1 dish | 1 plat | 1 Gericht | 1 piatto |
| `dishCountOther` | {n} platos | {n} plater | {n} plats | {n} pratos | {n} dishes | {n} plats | {n} Gerichte | {n} piatti |

`fillText("{current} de {total}", { current: 2, total: 9 })` devuelve «2 de 9», y `dishCount(texts, n)` elige `One` u `Other`. Los dos viven en `shared/text-helpers.ts` y son puros.

## 7. Requisitos comunes NO negociables de las plantillas nuevas

Valen para cualquier plantilla que se añada. Los que hablan de vistas a pantalla completa o de portada de categorías se aplican a las plantillas que las tengan.

1. **Rendimiento.** Carta en menos de 2 s en 4G.
   - HTML completo en el servidor: todos los platos en el DOM y legibles sin JS, aunque sea en su forma «sin interacción».
   - Islas pequeñas, sin dependencias nuevas, sin librerías de carrusel ni de animación, y sin Radix. Islas y CSS propio según la regla de §4bis.4.
   - Objetivo orientativo: menos de 6 KB gzip de JS propio por plantilla, medido con `next build`.
   - `getPublicMenu` (`'use cache'` + `cacheTag`) no se toca.
2. **Vistas a pantalla completa.** Las plantillas con vistas a pantalla completa (categoría, ficha de plato, lista) cumplen:
   - Son `role="dialog"` con `aria-modal="true"` y `aria-labelledby`.
   - Al abrir, el foco va al título o al botón de cerrar y queda **atrapado**. **Escape** cierra, y al cerrar el foco vuelve al elemento que la abrió.
   - El fondo es `inert`, con el scroll del `html` bloqueado mientras está abierta.
   - El **botón atrás** de Android e iOS cierra la vista. Cada apertura empuja una entrada de historial (hash `#c-<id>` / `#p-<id>`, o `history.pushState`) y `popstate`/`hashchange` cierra.
   - Abrir con un enlace profundo (URL con hash) abre la vista.
   - Recomendado: estado en el hash. Sin JS, la vista funciona con anclas y `:target`, y la isla añade foco, Escape y transiciones.
3. **Táctil y contraste.**
   - Objetivos de al menos 44 × 44 px, con foco visible (`focus-visible:ring-[3px] ring-ring`).
   - AA con la paleta fija y los colores del negocio: solo tokens y `--pm-*`.
   - Texto sobre foto: degradado oscuro que garantiza al menos 4.5:1 para texto blanco en la zona del texto (`from-black/75` o más), con texto blanco fijo.
4. **Sin foto.** Ningún plato ni categoría depende de tener foto. La versión sin foto tiene diseño propio: tipográfica, o bloque de color del negocio con `--pm-primary`/`--pm-on-primary`. También cae a esa versión si la foto no carga.
5. **Idiomas.** Los 8 idiomas con fallback a `es`:
   - atributo `lang` en los textos en fallback (`langOf`);
   - `untranslatedNote` cuando toca;
   - selector de idioma visible en la portada o la cabecera.
6. **Alérgenos** con icono y texto (`AllergenList`), nunca solo icono, también en las fichas. El aviso fijo de alergias es visible en algún punto de la carta (pie o portada).
7. **Precio «Según mercado»** (`dish.isMarketPrice`) sin romper la maqueta.
8. **`prefers-reduced-motion: reduce`.** Sin transiciones de desplazamiento ni escala: cambios instantáneos o solo opacidad. `scroll-behavior` automático.
9. **Nada de tickets, pagos, pedidos, carrito, «añadir» ni cantidades.**
10. **Carta vacía** (`view.categories.length === 0`): mensaje `texts.emptyMenu`. **Una sola categoría:** la plantilla sigue funcionando; una plantilla con portada de categorías puede abrirla directamente.
11. **Pie legal**: aviso de alergias, ubicación si la hay y `PoweredBy`.
12. **Funciona dentro del iframe de la vista previa.**
    - Usar `100dvh` y `position: fixed`, que dentro del iframe miden el teléfono.
    - No usar `window.top` ni `window.parent`.
    - Soportar que el host vuelva a montar la plantilla al cambiar el borrador (§8.4): estado robusto ante `popstate` de entradas antiguas.
13. **Conformidad.** Pasa `conformance.test.tsx` y `catalog-coherence.test.ts` (§4bis.6).

## 8. Vista previa realista

### 8.1 Ruta `/vista-previa`

`app/vista-previa/page.tsx`:
- `requireAdmin("/panel/diseno")` y `export const instant = false`.
- Metadata `robots: { index: false }`.

`proxy.ts`: `/vista-previa` y `/vista-previa/*` exigen sesión, igual que `/panel`.

`next.config.ts`:
- La regla global mantiene `X-Frame-Options: DENY`.
- Una regla posterior para `/vista-previa` pone `X-Frame-Options: SAMEORIGIN` y `Content-Security-Policy: frame-ancestors 'self'`. Si dos reglas fijan la misma cabecera, gana la última (docs de Next 16, `headers.md`).

Datos:
- `getBusinessMenu(businessId)`, con sesión: incluye negocios sin publicar.
- El catálogo de alérgenos.
- El adaptador puro `toPreviewPublicMenu(business, businessMenu)` (`lib/public-menu/from-business-menu.ts`) se queda solo con categorías visibles y platos disponibles, ordena y filtra las traducciones por `enabled_languages`. Es lo mismo que hace la API pública.
- Si la carta queda vacía, menú de ejemplo (tarea C).

**Fase 0** deja la ruta pintando `<PublicMenu>` con el diseño GUARDADO y datos reales, sin borrador. **Tarea C** la convierte en host de cliente con `postMessage`.

### 8.2 Protocolo `postMessage` (`lib/design/preview-protocol.ts`)

```ts
type DesignPreviewDraft = {
  template: MenuTemplateId;
  primary: string;            // #RRGGBB
  accent: string | null;
  background: string | null;
  font: MenuFont | null;      // null = la de la plantilla
  logoUrl: string | null;     // URL pública del logo, blob: del mismo origen o null
};
// panel → iframe
type PreviewDraftMessage = { type: "cartela:preview:draft"; version: 1; draft: DesignPreviewDraft; lang?: AppLanguage };
// iframe → panel (al montar, y tras cada recarga: el panel responde con el borrador actual).
// `sample`: la carta real está vacía y el iframe muestra la carta de ejemplo (el panel lo avisa con texto visible).
type PreviewReadyMessage = { type: "cartela:preview:ready"; version: 1; sample: boolean };
// iframe → panel: Escape dentro de la vista previa que la plantilla no ha consumido (`defaultPrevented`)
// ni cierra un <dialog>/popover nativo. El panel cierra la hoja de móvil; la columna lateral lo ignora.
type PreviewEscapeMessage = { type: "cartela:preview:escape"; version: 1 };
```

- `parsePreviewMessage(data, { origin, apiPublicUrl })` devuelve el mensaje validado o `null`:
  - normaliza los hex;
  - la plantilla debe estar implementada (`isMenuTemplateId`) y la tipografía en `MENU_FONTS`;
  - `logoUrl` debe ser `null`, `blob:<origin>/…` o empezar por `<apiPublicUrl>/files/logos/`.
- Los dos lados comprueban `event.origin === window.location.origin` y la fuente:
  - en el iframe, `event.source === window.parent`;
  - en el panel, `event.source === iframe.contentWindow`.
- Las URLs `blob:` creadas en el panel se pueden leer desde el iframe porque es el mismo origen. El panel no las revoca mientras estén en el borrador (ya es así).

### 8.3 Panel

`DesignPreview`:
- Marco de teléfono con un `iframe` de 390 × 844 px, escalado con `transform: scale()` para caber en la columna lateral (22–24 rem). En la hoja móvil, a ancho completo.
- `title="Vista previa de tu carta"`.
- Sin conmutador de tema.
- Pie: «Muestra los cambios sin guardar. La carta pública cambia al guardar.» y «Ver mi carta».

### 8.4 Host (iframe)

Es una isla de cliente que recibe por props los datos crudos (`PublicMenu` adaptado y catálogo) y el diseño guardado. Al montar envía `ready`. En cada `draft` hace lo siguiente:
1. Combina el borrador en `menu.business`.
2. Vuelve a pintar `<PublicMenu … logoUrl={draft.logoUrl}>` en el cliente, bajo `<Suspense>` (el registro es diferido, §4bis.4) y con `key={template}` para remontar las islas al cambiar de plantilla.

Bloquea la navegación de los enlaces que no sean `#…`, con un listener en captura sobre `document`. Los enlaces de idioma (`a[data-menu-lang]`) cambian el idioma de la vista previa en el estado.

## 9. Reparto de ficheros

### Fase 0 (base, la hace el lead con web-developer y backend-developer)

| Área | Ficheros |
|---|---|
| Colores | `lib/menu-colors.ts` (+ `menu-colors.test.ts`, `menu-colors.design.test.ts`), `components/public-menu/menu-colors.css`, `app/globals.css` (variante `dark` y `data-menu-tone`), `lib/settings/appearance.ts` |
| Metadatos y tipos | `lib/public-menu/template.ts` (+ test), `lib/settings/validation.ts`, `lib/settings/template-picker.ts`, `lib/design/draft.ts` (+ test) |
| Textos | `lib/public-menu/menu-i18n.ts` (+ test) |
| Carta | `components/public-menu/public-menu.tsx`, `public-menu.css`, `shared/*`, `templates/{types,define-template,catalog,manifests,registry,thumbnails}.ts`, `templates/README.md`, `templates/conformance.test.tsx`, `templates/catalog-coherence.test.ts`, `templates/lista/*` (las tres actuales, migradas, con su `manifest.ts`), `templates/_base/*`. Se borran `menu-header.tsx`, `category-nav.tsx`, `dish-card.tsx`, `menu-footer.tsx`, `language-switcher.tsx` y `menu-enhancements.tsx` de la raíz (movidos). |
| Ruta pública | `app/c/[slug]/[lang]/page.tsx` (`themeColor`) |
| Panel | `components/settings/template-preview.tsx` (sin tema; miniaturas por registro), `components/settings/template-picker.tsx` (colores por plantilla), `components/design/design-preview.tsx` (sin conmutador), `components/design/design-editor.tsx` (sin estado de tema; textos de fondo) |
| Vista previa (esqueleto) | `app/vista-previa/page.tsx`, `proxy.ts`, `next.config.ts`, `lib/public-menu/from-business-menu.ts` (+ test), `lib/design/preview-protocol.ts` (+ test) |
| API | Sin cambios en `main` (la migración de las plantillas aparcadas: Anexo A) |
| Docs | Este spec, `design/plantillas-carta.md` (§1–§3, §6 y §7), nota en `specs/diseno-carta/spec.md` §9.7 |

### Fase 1 (cada tarea toca SOLO sus ficheros)

| Tarea | Ficheros exclusivos |
|---|---|
| C · Vista previa | `apps/web/src/app/vista-previa/**`, `apps/web/src/components/design/design-preview.tsx`, `apps/web/src/components/design/design-editor.tsx`, `apps/web/src/components/design/preview-*.tsx` (nuevos), `apps/web/src/lib/design/preview-protocol.ts` (+ test), `apps/web/src/lib/design/sample-menu.ts` (nuevo), `apps/web/src/lib/design/draft.ts` (+ test, solo `previewSummary`), `apps/web/src/components/settings/template-preview.tsx` (quitar el modo no compacto si queda sin uso), `specs/diseno-carta/spec.md` §9.7 |
| Plantilla nueva (cualquiera) | `apps/web/src/components/public-menu/templates/<id>/**`, su línea en `templates/catalog.ts` y su migración. Las tareas A y B originales están aparcadas (Anexo A). |

**Prohibido en la fase 1**, para todas las tareas:
- `shared/*`, `templates/types.ts`, `templates/define-template.ts`, `templates/manifests.ts`, `templates/registry.ts`, `templates/thumbnails.ts` y los dos tests comunes (salvo la línea propia en `catalog.ts`);
- `lib/menu-colors.ts`, `lib/public-menu/template.ts`, `menu-colors.css`, `globals.css` y `menu-i18n.ts`;
- las carpetas de otras plantillas;
- las migraciones de otras tareas;
- `app/panel/page.tsx`, `panel/_components/panel-qr.tsx` y `lib/qr-design/*` (trabajo del QR sin commitear).

Si alguna tarea necesita un cambio ahí, lo pide al lead con el diff propuesto.

## 10. Criterios de aceptación

### Fase 0
1. Clásica, Moderna y Minimal se ven igual que antes en claro, con y sin colores propios, y con el dispositivo en oscuro **no cambian**. No hay botón de tema en la carta.
2. Sistema de plantillas (§4bis): `MenuTemplateId`, la paleta, la tipografía por defecto y los nombres de respaldo salen de los manifiestos; ningún fichero común conoce ids; `conformance.test.tsx` y `catalog-coherence.test.ts` en verde. El criterio original de esta posición está en el Anexo A.
3. Diseño: sin conmutador claro/oscuro. Las 3 miniaturas gratuitas aparecen con colores derivados por plantilla, en el orden del catálogo; Pizarra y Terraza siguen bloqueadas («Pro») en las posiciones 4 y 5.
4. `/vista-previa` con sesión de admin pinta la carta real con el diseño guardado. Sin sesión redirige a `/login`, y con staff a `/panel`. Se puede incrustar en un iframe del mismo origen y en el resto de rutas sigue `DENY`.
5. `pnpm lint && pnpm typecheck` y los tests de web, shared y api en verde.

### Fase 1
- C cumple §8.
- Toda plantilla nueva cumple §7 completo, incluido §7.13.

## 11. Riesgos

- **Historial dentro del iframe.** Las entradas que empuja la plantilla en la vista previa forman parte del historial conjunto de la pestaña. El «atrás» del navegador en Diseño cerrará primero la vista abierta en el teléfono. Es aceptable; las plantillas deben tolerar `popstate` de entradas antiguas.
- **Coste de cambiar la variante `dark`.** Afecta a todo el panel, aunque sin ámbitos el resultado es el mismo. QA debe revisar el panel en oscuro.
- **Cambio visual para quien usaba la carta en oscuro.** Ahora siempre la verá en el tono de la plantilla. Es lo que pide el usuario.
- **Textos en eu y gl** pendientes de revisión nativa.
- **La regla de islas depende de cómo agrupa Turbopack.** Si cambia su comportamiento en una versión de Next, hay que repetir la medición de §4bis.4.

## Anexo A · Plantillas aparcadas (rama `plantillas/escaparate-deslizable`)

Escaparate y Deslizable se aparcan a petición del usuario. Su código, sus manifiestos y su migración están en la rama local `plantillas/escaparate-deslizable` (commit `4599c14`, «trabajo en curso, aparcado»), con una nota propia en `specs/plantillas-carta-v2/pendiente-escaparate-deslizable.md`. En `main` no existen: ni carpetas, ni líneas en `catalog.ts`, ni filas en el catálogo.

### A.1 Decisión original (D6)

Plantillas nuevas, gratuitas y con ids cerrados: `escaparate` (A, posición 4) y `deslizable` (B, posición 5). Pizarra y terraza pasan a las posiciones 6 y 7. Motivo: petición del usuario («Pon dos plantillas nuevas y diferentes»).

### A.2 Manifiestos

| Campo | `escaparate` (A) | `deslizable` (B) |
|---|---|---|
| `name` | Escaparate | Deslizable |
| `description` | Las categorías en tarjetas grandes; cada una se abre a pantalla completa, como una app. | Un plato por pantalla sobre fondo oscuro; se pasan deslizando con el dedo. |
| `ground` | `{ tone: "light", background: "#F6F3EE" }`, marfil cálido, cercano a app | `{ tone: "dark", background: "#0F0E0D" }`, negro cálido |
| `headingFont` | `rounded` (Nunito) | `sans` (Geist) |
| Forma | Portada con las categorías en rejilla; categoría y ficha de plato a pantalla completa (estado en el hash + isla). Con una sola categoría puede abrirla directamente. | Fichas de plato a pantalla completa con scroll-snap horizontal, pestañas de categorías y «Ver en lista». Deslizable es oscura aunque el dispositivo esté en claro. |

Estas dos paletas son las que hoy usan los tests de color como paletas de referencia (§4.2).

### A.3 Migración del catálogo

En la rama se llama `V5__menu_templates_v2.sql`:

```sql
UPDATE templates SET position = 6 WHERE id = 'pizarra';
UPDATE templates SET position = 7 WHERE id = 'terraza';
INSERT INTO templates (id, name, description, is_premium, position) VALUES
  ('escaparate', 'Escaparate', 'Las categorías en tarjetas grandes; cada una se abre a pantalla completa, como una app.', 0, 4),
  ('deslizable', 'Deslizable', 'Un plato por pantalla sobre fondo oscuro; se pasan deslizando con el dedo.', 0, 5);
```

**Al recuperarlas, renumerar la migración** con el número libre de ese momento (hoy sería `V5`, pero puede haberse ocupado). Además hay que actualizar el test de integración del catálogo (`apps/api/test/integration/public-menu.test.ts`, «catálogo de plantillas»).

### A.4 Tareas originales de la fase 1

| Tarea | Ficheros exclusivos |
|---|---|
| A · Escaparate | `apps/web/src/components/public-menu/templates/escaparate/**` (incluido `thumbnail.tsx` y, si hace falta, `texts.ts`, CSS propio y tests `*.test.ts` dentro de la carpeta) |
| B · Deslizable | `apps/web/src/components/public-menu/templates/deslizable/**` (lo mismo) |

Criterio de aceptación de fase 1: A y B cumplen §7 completo y los criterios de su encargo.

Criterio original 2 de la fase 0: «`/c/<slug>` con plantilla `escaparate` o `deslizable` renderiza el stub: lista simple válida con su paleta. Deslizable es oscura aunque el dispositivo esté en claro.» El criterio 3 original pedía 5 miniaturas gratuitas, con Pizarra y Terraza en las posiciones 6 y 7.

### A.5 Para recuperarlas

1. Traer las carpetas `templates/escaparate/` y `templates/deslizable/` encima de `main` y revisar cada `manifest.ts` contra el contrato actual (§4bis.2).
2. Añadir una línea por carpeta en `templates/catalog.ts`.
3. Pasar las islas y el CSS propio a la regla de §4bis.4: hoy el CSS se importaba desde `index.tsx`, lo que la incumple.
4. Renumerar la migración (A.3).
5. Pasar `conformance.test.tsx` y `catalog-coherence.test.ts`, cumplir §7 y medir el JS de la carta con `next build`.
6. Actualizar las paletas y tipografías en §4.1 y en `design/plantillas-carta.md` §2.1 y §3.1.
