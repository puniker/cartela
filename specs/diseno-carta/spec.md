# Spec — Página «Diseño» y personalización de la carta pública

Estado: contrato cerrado (2026-12-11). Referencias: `specs/backend-propio/plan.md`, `design/plantillas-carta.md`, `design/sistema-visual.md`.

## 1. Objetivo

El admin del local personaliza el aspecto de su carta pública (`/c/[slug]/[lang]`) desde una página nueva del panel, **Diseño** (`/panel/diseno`), con listado de plantillas, editor mínimo y vista previa en vivo.

Usuarios: admin (edita). Staff no ve la entrada ni la página (igual que Ajustes). Clientes del local: ven la carta con el nuevo aspecto.

## 2. Decisiones cerradas (usuario)

1. Plantillas: Clásica, Moderna y Minimal disponibles. Pizarra y Terraza visibles, bloqueadas (candado + diálogo premium actual). Sin plantillas nuevas.
2. Campos editables: color principal (ya existe), **color de acento**, **color de fondo**, **tipografía** (lista cerrada) y **logo**.
3. «Aspecto de la carta» sale de Ajustes; en su lugar, un enlace a Diseño como el de Idiomas.
4. Alcance de punta a punta: migración, API, shared, web y carta pública.

## 3. Decisiones técnicas (lead)

- **Valores por defecto = `NULL` = «automático»**: comportamiento actual exacto. Un negocio existente se ve idéntico.
  - `accent_color NULL`: el acento es el color principal (lo de hoy: `primaryText`).
  - `background_color NULL`: fondos neutral de shadcn de cada tema (lo de hoy).
  - `font_family NULL`: la tipografía de la plantilla (Clásica: Lora en títulos; Moderna/Minimal: Geist).
- **Tipografías** (`font_family`): `serif` (Lora), `sans` (Geist) y `rounded` (Nunito). Se aplican a los **títulos** de la carta (nombre del local, títulos de categoría y nombre del plato). Descripciones, precios, alérgenos y avisos siguen en Geist (legibilidad). Lora y Nunito con `next/font/google`, `preload: false`, `display: "swap"`, subsets `latin` + `latin-ext`: solo se descargan si la carta las usa.
- **Logo**: solo en Diseño (sale de «Datos del local»). Una sola fuente de verdad junto a la vista previa, donde se ve el efecto; evita dos formularios con el mismo estado. En «Datos del local» queda una línea con enlace a Diseño.
- **Fondo en modo oscuro**: ver §6.
- **Acento** (`accent_color`): sustituye al color principal en todo lo que hoy usa `--pm-primary-text` (adornos de título de Clásica, subrayado de cabecera, contorno/subrayado del chip activo en Clásica y Minimal, precio en Moderna) y, **solo si está definido**, colorea también el precio en Clásica y Minimal. El principal se queda en superficies (chip activo de Moderna, franja de Minimal, `themeColor`).
- Personalización disponible en el plan gratuito (no es premium).

## 4. Modelo de datos — `V3__menu_design.sql`

```sql
ALTER TABLE businesses ADD COLUMN accent_color TEXT
  CONSTRAINT businesses_accent_color_format CHECK (accent_color IS NULL OR (length(accent_color) = 7 AND accent_color GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'));
ALTER TABLE businesses ADD COLUMN background_color TEXT  -- mismo CHECK
ALTER TABLE businesses ADD COLUMN font_family TEXT
  CONSTRAINT businesses_font_family_check CHECK (font_family IS NULL OR font_family IN ('serif', 'sans', 'rounded'));
```

Las tres nulas por defecto. V1 y V2 no se tocan.

## 5. Contrato

### 5.1 `@cartela/shared`

`src/business.ts` (sin zod):

```ts
export const MENU_FONTS = ["serif", "sans", "rounded"] as const;
export type MenuFont = (typeof MENU_FONTS)[number];
```

`src/schemas/businesses.ts`:

```ts
/** `#RRGGBB` o `null` (= automático); sale en mayúsculas. */
export const optionalColorSchema = primaryColorSchema.nullable();   // error: invalid_color
export const menuFontSchema = z.enum(MENU_FONTS, { error: "invalid_font" }).nullable();

updateBusinessRequestSchema += {
  accent_color: optionalColorSchema.optional(),
  background_color: optionalColorSchema.optional(),
  font_family: menuFontSchema.optional(),
}

BusinessSummary += { accent_color: string | null; background_color: string | null; font_family: MenuFont | null }
```

`src/schemas/public-menu.ts`: `PublicMenuBusiness` += los mismos tres campos.

`src/errors.ts`: nuevo código `invalid_font` (HTTP 400). Traducción en `apps/web/src/lib/errors.ts`: «Elige una de las tipografías disponibles.»

### 5.2 Endpoints (sin rutas nuevas)

| Método y ruta | Cambio |
|---|---|
| `PATCH /v1/businesses/:businessId` | Acepta `accent_color`, `background_color` (`#RRGGBB` o `null`) y `font_family` (`serif`/`sans`/`rounded` o `null`). `requireBusiness("business:update")` (solo admin), filtro por `business_id`. Errores: `invalid_color` (400, `field_errors` con el campo), `invalid_font` (400), además de los actuales. Respuesta `UpdateBusinessResponse` con los campos nuevos. |
| `GET /v1/me` y cualquier `BusinessSummary` | Incluye los tres campos. |
| `GET /v1/public/menus/:slug` | `business` incluye los tres campos. |
| `PUT /v1/businesses/:businessId/logo` | Sin cambios (la página Diseño lo usa). |

OpenAPI documentado en cada ruta afectada (esquema de request/response y códigos de error).

## 6. Colores con AA (web, `src/lib/menu-colors.ts`)

`deriveMenuColors(primary, options?: { accent?: string | null; background?: string | null })` sigue siendo compatible con las llamadas actuales (sin opciones = resultado idéntico al de hoy).

Por tema se calcula el juego de fondos y textos:

- **Sin fondo personalizado**: los tokens actuales (claro `#FFFFFF`/`#F5F5F5`; oscuro `#0A0A0A`/`#171717`/`#262626`). No se inyectan variables de fondo.
- **Con fondo personalizado — claro**: página = el color elegido. `foreground` = tinta `#0A0A0A` o `#FAFAFA`, la que más contraste dé. Si el fondo es un tono medio y el texto no llega a 7:1, se desplaza el fondo hacia blanco o negro (el extremo más cercano) en pasos del 5 % hasta lograrlo, y se marca `backgroundAdjusted`. `card` y `muted` se derivan del fondo (ligeramente más claro/oscuro). `mutedForeground` es una mezcla de `foreground` hacia la página que cumple ≥ 4.5:1 contra página, card y muted. `border` derivado (≥ 1.5:1 decorativo, no lleva texto).
- **Con fondo personalizado — oscuro**: si el fondo elegido ya es oscuro (contraste con `#FAFAFA` ≥ 12:1) se usa tal cual; si no, **tinte oscuro**: mezcla del 88 % del color hacia `#0A0A0A`, que conserva el matiz sin romper el modo oscuro. Texto `#FAFAFA`; el resto se deriva igual que en claro.
- `primaryText` y `accentText` se ajustan (algoritmo `adjustUntil` actual) contra **los fondos efectivos** de cada tema (página, card, muted y su tinte suave), ≥ 4.5:1. `primaryBorder` contra la página efectiva (< 3:1 → borde).
- `getColorPreview` devuelve `adjusted` por separado: `primaryAdjusted`, `accentAdjusted`, `backgroundAdjusted`, para avisar al usuario de qué se ha corregido. Nunca se bloquea el guardado.

Variables CSS nuevas (inyectadas por `menuColorStyle`, elegidas por tema en `menu-colors.css`): `--menu-accent-text(-dark)` y, solo con fondo personalizado, `--menu-bg`, `--menu-fg`, `--menu-card`, `--menu-muted`, `--menu-muted-fg`, `--menu-border` (y `-dark`), que dentro de `[data-menu-colors][data-menu-bg]` sobrescriben `--background`, `--foreground`, `--card`, `--card-foreground`, `--muted`, `--muted-foreground`, `--border`, `--accent`, `--accent-foreground` y `--popover*` si aplica. Tipografía con `data-menu-font` en la raíz y una variable `--pm-font-heading`.

Carta pública: sigue con `'use cache'` + `cacheTag`; cero JS de cliente nuevo.

## 7. Web

- `/panel/diseno` (`export const instant = false`, `requireAdmin`), entrada «Diseño» en `nav-items.ts` (admin) y en la portada del panel.
- Estructura de la página: definida por ui-ux (§9).
- Mutaciones: server action (`updateBusinessSettingsAction` ampliado o una de diseño) → `PATCH` → `revalidateMenu(businessId)`. Logo: `uploadImage` + `setBusinessLogoAction` (ya revalidan).
- Ajustes: sin «Aspecto de la carta»; enlace a Diseño como el de Idiomas. «Datos del local»: sin logo; línea con enlace a Diseño.

## 8. Criterios de aceptación

1. Con los tres campos nulos, la carta pública y la vista previa se ven idénticas a hoy en las 3 plantillas y en los 2 temas (tests de `deriveMenuColors` sin opciones = valores actuales).
2. `PATCH` acepta y persiste los tres campos; `null` los restablece; hex inválido → 400 `invalid_color` con `field_errors`; fuente fuera de lista → 400 `invalid_font`; staff → 403; otro negocio → 403/404 según el guard actual; plantilla premium → 403 `premium_template`.
3. `GET /v1/public/menus/:slug` y `GET /v1/me` devuelven los campos nuevos.
4. Para cualquier combinación de principal, acento y fondo: texto, `mutedForeground`, `primaryText`, `accentText` ≥ 4.5:1 contra página, card y muted, en claro y en oscuro; `onPrimary` ≥ 4.5:1 sobre `primary`.
5. Si se corrige algún color, aviso en la página Diseño (texto, `role="status"`).
6. Al guardar, la carta pública refleja el cambio en la siguiente carga (revalidación por tag).
7. `/panel/diseno` solo para admin; staff redirigido. Entrada «Diseño» en el menú lateral.
8. UI en castellano, objetivos táctiles ≥ 44 px en móvil, foco visible, móvil primero, sin hex sueltos fuera de las excepciones documentadas.
9. `pnpm lint && pnpm typecheck`, tests de los tres paquetes y `pnpm --filter @cartela/web build` en verde.

## 9. Estructura de la página Diseño (ui-ux)

Modelo mental: **la página entera es un borrador**. Todo lo que se toca (plantilla, colores, tipografía y logo) se ve al momento en la vista previa y solo llega a la carta pública al pulsar «Guardar diseño». Un único botón, una única fuente de verdad.

### 9.1 Ficheros y componentes

| Pieza | Dónde | Notas |
|---|---|---|
| Página | `app/panel/diseno/page.tsx` (+ `error.tsx` como el de Idiomas) | Server component: `requireAdmin("/panel/diseno")`, `getTemplateOptions()`, `metadata = { title: "Diseño", robots: { index: false } }`, `instant = false`. Renderiza la cabecera y `<DesignEditor key={`diseno-${business.id}`} …/>`. |
| Editor | `components/design/design-editor.tsx` (`"use client"`) | Estado del borrador, vista previa, barra de guardado. |
| Bloques | `SettingsSection` (sin `state` ni `footer`) | Una tarjeta por bloque: Plantilla, Colores, Tipografía, Logo. |
| Plantilla | `TemplatePicker` actual | Recibe además `font` y los colores completos (acento y fondo) para que las miniaturas reflejen el borrador. Rejilla: `grid-cols-2 sm:grid-cols-3` (se quita `lg:grid-cols-5`: la columna del editor es estrecha). |
| Color principal | `ColorPicker` actual | Hay que parametrizarlo: `idPrefix` (hoy `ajustes-color-hex` y `name="color-muestra"` están fijos y chocarían con tres selectores en la página), `legend`. |
| Acento y fondo | `ColorPicker` con modo opcional (`allowAuto`) o `components/design/optional-color-picker.tsx` que lo envuelva | Valor `string \| null`. Ver §9.4. |
| Tipografía | `components/design/font-picker.tsx` sobre `RadioGroup` de shadcn | Ver §9.5. |
| Logo | `components/design/logo-picker.tsx` | Reutiliza `validateImageFile`, `ALLOWED_IMAGE_TYPES` y `maxImageMegabytes` de `lib/api/files`. `LogoInput` se queda para el onboarding. Ver §9.6. |
| Vista previa | `components/design/design-preview.tsx` | Teléfono con un iframe de `/vista-previa` (ver §9.7). Se monta en el `aside` (lg) y en el `Sheet` (móvil). |
| Barra de guardado | `components/design/design-save-bar.tsx` | Ver §9.8. |

Tipografías en el panel: Nunito se declara igual que Lora en `app/layout.tsx` (`variable: "--font-nunito"`, `preload: false`, `display: "swap"`, `latin` + `latin-ext`), así el selector de tipografía y la vista previa la usan sin que se descargue en otras páginas.

### 9.2 Disposición

Cabecera de la página (fuera del grid, como Idiomas):

- `h1` «Diseño» (`text-2xl font-semibold tracking-tight`).
- Descripción (`text-sm text-muted-foreground`): «Elige cómo se ve tu carta: plantilla, colores, tipografía y logo. Revisa el resultado en la vista previa y guarda cuando te guste.»

**Escritorio (`lg` y más):** `grid lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem] gap-8 items-start`. Sin `max-w-3xl` (usa el ancho del layout, `max-w-6xl`).

- Columna 1 (editor): `flex flex-col gap-6`, en este orden: Plantilla, Colores, Tipografía, Logo, error general (si lo hay) y barra de guardado `sticky bottom-0`.
- Columna 2: `<aside aria-label="Vista previa de la carta" className="hidden lg:block lg:sticky lg:top-20">` con `DesignPreview`. `top-20` deja libre la cabecera sticky del panel (`h-14`). Si la vista previa no cabe en alto: `max-h-[calc(100svh-6rem)] overflow-y-auto`.

**Móvil y tablet (< `lg`):** una sola columna con los mismos bloques. La vista previa no se pinta en línea (empujaría el editor hacia abajo): se abre desde el botón «Vista previa» de la barra de guardado, en un `Sheet side="bottom"` (`max-h-[85svh] overflow-y-auto rounded-t-xl`). Al cerrar, el foco vuelve al botón y la página sigue en el mismo scroll: no se pierde el sitio. Mientras se edita, las miniaturas del selector de plantillas ya reflejan colores, fondo y tipografía en vivo.

`Sheet`: `SheetTitle` «Vista previa»; `SheetDescription` «Así se verá tu carta con los cambios sin guardar.»; botón de cerrar de shadcn (con `sr-only` «Cerrar»). Dentro, el mismo `DesignPreview` (`mx-auto max-w-sm`).

### 9.3 Bloques del editor (textos)

| Bloque (`SettingsSection`) | `id` | Título | Descripción |
|---|---|---|---|
| Plantilla | `diseno-plantilla` | Plantilla | La estructura de la carta. Puedes cambiarla cuando quieras; tus platos no cambian. |
| Colores | `diseno-colores` | Colores | Los colores de tu local en la carta. Siempre ajustamos lo justo para que todo se lea bien. |
| Tipografía | `diseno-tipografia` | Tipografía | La letra del nombre del local, las categorías y los platos. |
| Logo | `diseno-logo` | Logo | Aparece en la cabecera de la carta y en la hoja del QR. |

Dentro de Plantilla, el `legend` «Plantilla» del `TemplatePicker` pasa a `sr-only` (el título de la tarjeta ya lo dice). Dentro de Colores, tres `FieldSet` separados por `Separator`: «Color principal», «Color de acento», «Color de fondo».

Ayudas (`FieldDescription` bajo cada `legend`):

- Color principal: «Botones, la categoría activa y los detalles de la plantilla.»
- Color de acento: «Precios, subrayados y adornos de los títulos. En automático, el mismo que el principal.»
- Color de fondo: «El fondo de la carta. En automático, blanco en modo claro y casi negro en modo oscuro.» Con un color elegido, se añade: «En modo oscuro usamos una versión oscura de este color para que la carta siga siendo oscura.»

### 9.4 Selector de color opcional (acento y fondo)

Misma estructura que `ColorPicker` (`role="radiogroup"` con radios nativos + «Otro color»), con una opción más **al principio** del grupo:

- **«Automático»**: radio con el mismo `name` que las muestras, pintado como píldora `h-11 rounded-full border px-4 text-sm font-medium` con un punto de 16 px del color efectivo (acento: el principal; fondo: el `background` del tema, con `ring-1 ring-input`). Seleccionada: mismo anillo que una muestra (`ring-2 ring-foreground ring-offset-2 ring-offset-card`) y `CheckIcon`. `aria-label` del radio: «Automático (el color principal)» en acento y «Automático (blanco o negro según el tema)» en fondo.
- **Muestras**:
  - Acento: `COLOR_SWATCHES` (las 8 del principal).
  - Fondo: lista nueva `BACKGROUND_SWATCHES` en `lib/settings/validation.ts` (excepción de hex ya documentada: muestras del selector de color): Crema `#FBF7EF`, Arena `#F3EBDD`, Salvia `#EEF2EA`, Celeste `#EEF4F8`, Rosa palo `#F8EEEE`, Gris perla `#F2F2F0`, Pizarra `#2B2F36`, Verde noche `#16302A`.
  - El `CheckIcon` de la muestra elegida es `text-white` o `text-black`, el que más contraste dé con la muestra (los fondos claros no admiten el check blanco actual).
- **«Otro color»**: `<input type="color">` + campo hex como en `ColorPicker`. En automático, el campo hex está vacío (`placeholder="#RRGGBB"`) y el input de color muestra el color efectivo. Escribir un hex válido o usar la paleta selecciona ese color. **Vaciar el campo y salir de él vuelve a «Automático»** (sin error). Hex incompleto al salir: el error actual «{SETTINGS_MESSAGES.colorInvalid}».
- Volver a automático: pulsar «Automático» (o vaciar el hex). No hace falta otro botón.
- `idPrefix` por selector: `diseno-principal`, `diseno-acento`, `diseno-fondo` (ids, `name` de los radios y ids de ayuda/error distintos).

### 9.5 Tipografía

`RadioGroup` de shadcn (flechas para moverse, foco visible). Valor `"auto" | "serif" | "sans" | "rounded"`; `"auto"` ↔ `null` al guardar. `aria-labelledby` al título de la tarjeta; ayuda debajo (`aria-describedby`): «El resto del texto (descripciones, precios y alérgenos) no cambia, para que se lea bien.»

Rejilla `grid grid-cols-1 sm:grid-cols-2 gap-3`. Cada opción es una tarjeta `<Label>` (`min-h-11 rounded-lg border p-3`, seleccionada `border-primary bg-accent ring-1 ring-primary`, foco `has-[:focus-visible]:ring-[3px] ring-ring`) con el `RadioGroupItem` visible a la izquierda, el nombre (`text-sm font-medium`, en Geist), la muestra «Croquetas caseras» en su fuente (`text-lg font-semibold`, `aria-hidden`) y una línea `text-sm text-muted-foreground`:

| Valor | Nombre | Muestra en | Línea |
|---|---|---|---|
| `auto` | Según la plantilla | La fuente de la plantilla elegida | «Ahora: Serif (Clásica)» / «Ahora: Sans (Moderna)» / «Ahora: Sans (Minimal)» |
| `serif` | Serif | Lora | Clásica y elegante. |
| `sans` | Sans | Geist | Limpia y actual. |
| `rounded` | Redondeada | Nunito | Cercana y desenfadada. |

### 9.6 Logo

Decisión: **el logo forma parte del borrador y se sube al pulsar «Guardar diseño»**, no al elegirlo. Motivos: (1) la carta es pública y está viva; probar un logo no debe publicarlo a medias junto a colores sin guardar; (2) un solo botón y una sola regla («nada cambia hasta guardar») sin excepciones que explicar; (3) quitar el logo deja de necesitar confirmación, porque es reversible con «Descartar cambios» hasta guardar. La vista previa usa la URL `blob:` local.

Contenido del bloque:

- Fila `flex items-center gap-4`: miniatura `size-16 rounded-lg border bg-white object-contain` (`alt="Logo actual"`, o `alt="Logo nuevo, sin guardar"` si viene del borrador). Sin logo: cuadro `size-16 rounded-lg border border-dashed bg-muted` con `ImageIcon` `aria-hidden` y texto visible al lado «Sin logo».
- Botones (`variant="outline"`, `h-11 md:h-9`), un `<input type="file" accept={ALLOWED_IMAGE_TYPES} className="sr-only" tabIndex={-1} aria-hidden>` que se abre con `inputRef.current.click()`:
  - Sin logo: «Subir logo» (`UploadIcon`).
  - Con logo (guardado o nuevo): «Cambiar logo» y «Quitar logo» (`variant="ghost"`, `Trash2Icon`). Sin diálogo de confirmación.
- Ayuda (`id` en `aria-describedby` de los botones): «PNG, JPG o WebP. Máximo 2 MB. Mejor con fondo transparente.» (el número sale de `maxImageMegabytes("logo")`).
- Validación al elegir (`validateImageFile(file, "logo")`): si falla, error bajo la ayuda (`FieldError`) y el borrador no cambia.
- Aviso de borrador (`text-sm text-muted-foreground`, `role="status"` siempre presente): «El logo nuevo se guardará al pulsar «Guardar diseño».» / «El logo se quitará al pulsar «Guardar diseño».»

Estado del logo en el borrador: `{ kind: "keep" } | { kind: "new", file, url } | { kind: "remove" }`. Cuenta para el estado sucio y lo revierte «Descartar cambios» (revocar la `blob:`).

### 9.7 Vista previa (`DesignPreview`)

> Vista previa realista (specs/plantillas-carta-v2/spec.md §8). Sustituye a la maqueta `TemplatePreview` y al conmutador de tema: la carta no tiene claro ni oscuro y `TemplatePreview` se ha eliminado (las miniaturas del selector salen de `templates/thumbnails.ts`).

```
Vista previa
(i) Tu carta está vacía: te mostramos un ejemplo.      ← solo con la carta vacía
╭─────────────────────╮
│ ┌─────────────────┐ │  teléfono: marco con tokens, altavoz y cámara en el marco
│ │ iframe          │ │  (no tapan la carta), pantalla 390 × 844 px escalada
│ │ /vista-previa   │ │
│ └─────────────────┘ │
╰─────────────────────╯
Muestra los cambios sin guardar. La carta pública cambia al guardar.
Ver mi carta ↗
```

**Piezas**

| Pieza | Dónde | Qué hace |
|---|---|---|
| `DesignPreview` | `components/design/design-preview.tsx` | `<figure>` con `figcaption`, aviso de carta vacía, teléfono y pie. Props: `draft` (`DesignPreviewDraft`), `summary`, `menuUrl`, `placement` (`aside` \| `sheet`) y `active`. |
| `PreviewPhone` | `components/design/preview-phone.tsx` | Marco, `iframe`, escalado, carga/error y mensajería con el iframe. |
| `PreviewHost` | `components/design/preview-host.tsx` | Isla de cliente dentro del iframe: pinta `<PublicMenu>` con el borrador. |
| Página | `app/vista-previa/page.tsx` | Solo admin. Carta real (`toPreviewPublicMenu`) o de ejemplo, catálogo de alérgenos, idioma inicial (`default_language`) y `apiPublicUrl` → `PreviewHost`. |
| Protocolo | `lib/design/preview-protocol.ts` | Tipos, `parsePreviewMessage`, `acceptPreviewEvent` (origen + fuente + contenido), `previewDraftMessage`, `previewReadyMessage`, `previewEscapeMessage`, `applyPreviewDraft`, `previewLinkAction` y `previewAnchorId`. |
| Carta de ejemplo | `lib/design/sample-menu.ts` | `previewMenuOrSample(menu)`: si ninguna categoría visible tiene platos disponibles, 4 categorías y 9 platos en los 8 idiomas (filtrados por los activos), con alérgenos, un «Según mercado» y sin fotos. El negocio (nombre, logo, ubicación y diseño) es el real. |

**Teléfono**

- Pantalla de 390 × 844 CSS px más un marco de 12 px. Todo el teléfono se escala con `transform: scale(ancho disponible / 414)`, medido con `ResizeObserver` antes de pintar (invisible hasta medir). Dentro del iframe la carta ve un móvil de 390 px: media queries, `100dvh`, `position: fixed` y gestos reales.
- Marco solo con tokens: `bg-foreground` en claro y `bg-muted` con `ring-border` en oscuro; `rounded-[56px]`, pantalla `rounded-[44px]`. El altavoz y la cámara van en el marco, sin muesca sobre la pantalla, porque taparían la barra sticky de categorías.
- Columna lateral (`lg`): cabe a lo ancho de la columna y en el alto de la pantalla, `max-w-[max(16rem,calc((100svh-14rem)*0.477))]`. Hoja de móvil: a todo el ancho, como mucho a escala 1 (414 px).
- La columna sigue en `22rem` (`lg`) y `24rem` (`xl`). No se ensancha porque en portátiles (≤ 1000 px de alto) manda el alto: el teléfono queda por debajo de 24rem y ensanchar solo quitaría sitio al editor.
- Dentro del iframe no hay barra de scroll (como en un móvil). Abierta directamente, `/vista-previa` sí la tiene.

**Protocolo**

1. El iframe pinta el diseño GUARDADO, para que no haya pantalla en blanco, y envía `cartela:preview:ready` a `window.parent` cuando la carta ya está hidratada. Con `sample: true` si muestra la carta de ejemplo.
   - Lo envía `ReadySignal`, un hijo del `<Suspense>` de la carta, desde su efecto. Mientras no carga el chunk diferido de la plantilla (`React.lazy`), el límite sigue deshidratado con el HTML del servidor y su efecto no corre. Así el panel mantiene «Cargando la vista previa…» hasta que la carta está lista.
   - Por qué: si llega un `draft` con el límite aún deshidratado, React descarta el HTML del servidor y pinta el `fallback` (`null`), y el teléfono se queda en blanco hasta que carga la plantilla.
2. El panel acepta `ready` solo si `event.origin === location.origin`, `event.source === iframe.contentWindow` y el mensaje pasa `parsePreviewMessage`. Responde con el borrador y quita «Cargando la vista previa…». Si `sample`, muestra el aviso «Tu carta está vacía: te mostramos un ejemplo.».
3. Cada cambio del borrador (`template`, `primary`, `accent`, `background`, `font`, `logoUrl`) se envía como mucho una vez por fotograma (`requestAnimationFrame`), con el último valor. Solo viaja el borrador. `targetOrigin` es siempre `window.location.origin`.
4. El host acepta `draft` solo del mismo origen, de `window.parent` y válido. Lo combina en `menu.business` (`applyPreviewDraft`) y vuelve a pintar `<PublicMenu … logoUrl={draft.logoUrl}>` con `key={plantilla}`, dentro de `startTransition`. Así, si la plantilla nueva tarda en cargar, se mantiene la anterior.
5. Al cambiar de plantilla, el host limpia el hash con `history.replaceState`, que no dispara `popstate`, para que la nueva no abra una vista de la anterior. Ya montada la nueva, vuelve arriba del todo.
6. Si el documento carga y no llega `ready` en 8 s (sesión caducada: la redirección a `/login` no se puede incrustar), aparece «No hemos podido cargar la vista previa.» con «Reintentar», que crea el iframe de nuevo. El plazo incluye la carga del chunk de la plantilla.
7. Escape dentro del iframe: el teclado del iframe no llega al panel. El host escucha `keydown` en burbuja sobre `window`, después de los handlers de la plantilla, y envía `cartela:preview:escape` a `window.parent`. No lo envía si la plantilla lo ha consumido (`defaultPrevented`: una vista a pantalla completa se cierra primero) ni si hay un `<dialog>` modal o un popover nativo abierto, que el navegador cierra con Escape. El panel lo acepta con las mismas comprobaciones que `ready` (origen, `iframe.contentWindow` y `parsePreviewMessage`). La hoja de móvil se cierra; la columna lateral (`lg`) lo ignora.

**Enlaces dentro del teléfono** (listener en captura sobre `document`, `previewLinkAction`)

- `#…`: primero la plantilla (categorías, vistas a pantalla completa). Si apunta a un elemento que existe en la carta y la plantilla no lo ha gestionado (`defaultPrevented`), el host lo hace en burbuja sobre `window`, solo con clic principal sin modificadores:
  - desplaza con `scrollIntoView({ block: "start" })`, que respeta `scroll-padding-top`;
  - el desplazamiento suave lo decide el CSS de la carta (`scroll-behavior`) y, con `prefers-reduced-motion: reduce`, siempre es inmediato;
  - cambia el hash con `history.replaceState`, conservando `history.state`, sin añadir una entrada al historial.

  Así las categorías no llenan el historial de la pestaña y el «atrás» del panel sale de Diseño. Una plantilla que use el hash como estado y quiera su propia entrada en el historial llama a `preventDefault` y la gestiona ella (`pushState`); el host entonces no hace nada.
- `a[data-menu-lang]` con un idioma activo: cambia el idioma de la vista previa en el estado, sin navegar. No se propaga, para que `MenuEnhancements` no guarde la cookie de idioma de la carta pública.
- Todo lo demás se bloquea (`preventDefault`), también el clic central.

**Una sola vista previa cargada**

- El iframe de la columna lateral solo se crea desde `lg` (`matchMedia("(min-width: 64rem)")`). Por debajo, y antes de hidratar, se pinta el teléfono sin iframe.
- El de la hoja se crea al abrirla (el `Sheet` monta su contenido al abrirse) con `loading="lazy"`. Desde `lg` la hoja se cierra sola y su `DesignPreview` pasa a `active={false}` (sin iframe) en el mismo render, así que ni durante la animación de cierre hay dos iframes.
- «Descartar cambios» y «Guardar diseño» cambian el borrador: la vista previa vuelve a lo guardado o pasa a la URL pública del logo nuevo. La URL `blob:` no se revoca mientras siga en el borrador.

**Historial (riesgo aceptado, plantillas-carta-v2 §11)**: las entradas que empujan las plantillas dentro del iframe (hash `#c-…`/`#p-…`, con `pushState` propio) son del historial conjunto de la pestaña. El «atrás» del navegador en Diseño cierra primero la vista abierta en el teléfono; las plantillas toleran `popstate` de entradas antiguas. Las anclas que no gestiona la plantilla, como las categorías, no añaden entradas (ver «Enlaces dentro del teléfono»).

**Accesibilidad**

- `<figure>` con `figcaption` «Vista previa» y, en `sr-only`: «: plantilla {Nombre}, color principal {hex}, acento {automático | hex}, fondo {automático | hex}, tipografía {opción}{, con logo}. Es tu carta con los cambios sin guardar, dentro de un móvil.» (`previewSummary`). No es región viva.
- El iframe lleva `title="Vista previa de tu carta"`, se enfoca con Tab y se usa con el teclado como una página. El marco es decorativo (`aria-hidden` en altavoz y cámara) y no atrapa el foco.
- Hoja de móvil: al abrirse, el foco va al título «Vista previa» (`tabIndex={-1}`, anillo con `focus-visible`) y no al iframe, que es el primer enfocable. Con el foco en el iframe, Escape no le llegaría a Radix. Escape cierra la hoja con el foco en la hoja o dentro de la carta (paso 7 del protocolo), y el foco vuelve al botón «Vista previa».
- «Reintentar» va a tamaño real (`h-11 md:h-9`), fuera del escalado.
- Pie: «Muestra los cambios sin guardar. La carta pública cambia al guardar.» (`text-sm text-muted-foreground`) y el enlace «Ver mi carta» (`ExternalLinkIcon`, `target="_blank" rel="noopener"`, `sr-only` « (se abre en una pestaña nueva)», `min-h-11 md:min-h-0`).

### 9.8 Guardado: barra sticky

Un único `DesignSaveBar` al final de la columna del editor, `sticky bottom-0 z-10 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur pb-[max(0.75rem,env(safe-area-inset-bottom))] md:mx-0 md:rounded-lg md:border`. Sirve para móvil y escritorio.

| Elemento | Móvil (< `lg`) | `lg` |
|---|---|---|
| Estado (`aria-live="polite"`, `text-sm`) | Fila 1: «Tienes cambios sin guardar.» o «Todo guardado.» | A la izquierda, misma frase |
| «Descartar cambios» (`variant="ghost"`) | Fila 1, a la derecha, solo con cambios | A la derecha, solo con cambios |
| «Vista previa» (`variant="outline"`, `EyeIcon`, `aria-haspopup="dialog"`) | Fila 2, `flex-1` | Oculto |
| «Guardar diseño» (principal) | Fila 2, `flex-1` | A la derecha |

- **Estado sucio**: el borrador (plantilla, principal, acento, fondo, tipografía, logo) difiere de la última versión guardada. Sin cambios: «Guardar diseño» `disabled` (el texto de estado lo explica). No hay aviso al salir.
- **Descartar cambios**: restaura la última versión guardada (sin confirmación), limpia errores y avisos.
- **Guardando**: botón con `Spinner` y «Guardando…», `aria-busy`; los bloques del editor en un `<fieldset disabled>` (sin borde ni margen).
- **Orden del guardado**: 1) `PATCH` con solo los campos cambiados (`template_id` solo si hay catálogo; `accent_color`, `background_color`, `font_family` como `null` en automático). Si falla, se para ahí. 2) Logo: nuevo → `uploadImage` + `setBusinessLogoAction(path)`; quitar → `setBusinessLogoAction(null)`. 3) La versión guardada pasa a ser el borrador actual (valores normalizados que devuelve la API) y `router.refresh()`.
- **Éxito**: toast «Diseño guardado.»
- **Errores**:
  - Por campo (`field_errors`): bajo su control. `primary_color`, `accent_color`, `background_color` → bajo el selector correspondiente; `template_id` / `premium_template` → bajo el selector de plantillas; `invalid_font` → bajo la tipografía.
  - General: `StatusAlert tone="error"` justo encima de la barra con el mensaje de `mapApiError` (o `NETWORK_ERROR`), y el mismo texto en `toast.error`.
  - El `PATCH` va bien y el logo falla: el resto queda guardado y el logo sigue en el borrador. Mensaje: «Hemos guardado el diseño, pero no el logo. {error}» (alerta + `toast.error`), y la barra sigue en «Tienes cambios sin guardar.»

### 9.9 Avisos de ajuste de color

Bajo cada selector, un contenedor `role="status"` **siempre presente** (vacío si no aplica, para que el lector de pantalla lo anuncie al rellenarse), `flex items-start gap-2 text-sm text-muted-foreground` con `InfoIcon aria-hidden`. Informan; nunca bloquean.

| Señal (`getColorPreview`) | Bajo | Texto |
|---|---|---|
| `primaryAdjusted` | Color principal | «Hemos ajustado un poco el tono del color principal en los textos para que se lean bien en el móvil.» |
| `accentAdjusted` (solo con acento elegido) | Color de acento | «Hemos ajustado un poco el tono del acento para que se lea bien sobre el fondo.» |
| `backgroundAdjusted` (solo con fondo elegido) | Color de fondo | «Hemos aclarado u oscurecido un poco el fondo para que el texto se lea bien.» |

### 9.10 Sin catálogo de plantillas

Si `getTemplateOptions()` devuelve `null`: en el bloque Plantilla, `StatusAlert tone="error"`: «No hemos podido cargar las plantillas. Recarga la página para cambiar de plantilla; el resto del diseño sí se puede guardar.» La vista previa y la tipografía «Según la plantilla» usan la plantilla guardada. El `PATCH` no incluye `template_id`.

### 9.11 Cambios fuera de la página

- **Menú lateral** (`nav-items.ts`): `{ href: "/panel/diseno", label: "Diseño", icon: "design", adminOnly: true }` justo **después de Carta** (contenido y aspecto juntos). Icono `PaletteIcon` de lucide (clave `design` en `PanelNavIcon` y `NAV_ICONS`). El breadcrumb sale solo de `PANEL_NAV`.
- **Portada** (`app/panel/page.tsx`, `SHORTCUT_TEXT`):
  - `"/panel/diseno"`: «Plantilla, colores, tipografía y logo de tu carta.»
  - `"/panel/ajustes"`: «Nombre, ubicación, dirección de la carta y publicación.»
- **Ajustes** (`app/panel/ajustes/page.tsx`): se quita `AppearanceSection` (y el fichero, si nadie más lo usa). Descripción de la página: «Datos de tu local, dirección de la carta y publicación.» Tras `SlugSection`, antes de la línea de Idiomas, una línea con el mismo patrón (borde, `PaletteIcon`): «Personaliza la plantilla, los colores, la tipografía y el logo de la carta en [Diseño].» (enlace a `/panel/diseno`).
- **Datos del local** (`details-section.tsx`): se quitan `LogoInput`, la subida y «Quitar logo». Descripción: «El nombre y la ubicación aparecen en la cabecera de la carta y en la hoja del QR.» Al final del contenido, `text-sm text-muted-foreground` con `ImageIcon aria-hidden`: «El logo se cambia en [Diseño], junto a la vista previa de la carta.» Enlace con las mismas clases que el de Idiomas.
- **Documentación**: `design/plantillas-carta.md` §2.4 y §6 citan «Ajustes → Aspecto»; actualizar a «Diseño (`/panel/diseno`)» y la rejilla del selector (2/3 columnas).

### 9.12 Accesibilidad (lista para QA)

- Todos los objetivos ≥ 44 px por debajo de `md`: botones e inputs `h-11 md:h-9`, muestras `size-11`, píldora «Automático» `h-11`, tarjetas de plantilla y tipografía `min-h-11`, conmutador de tema `h-11 md:h-9`.
- Foco visible en todo (`focus-visible:ring-[3px] ring-ring`; en radios ocultos, `has-[:focus-visible]` en su `label`).
- Grupos de radios navegables con flechas: plantillas, cada selector de color (Automático + muestras), tipografía y tema de la vista previa. Cada grupo con nombre accesible (`legend` o `aria-label`).
- Errores con `aria-invalid` + `aria-describedby` al mensaje; error general con `role="alert"` (`StatusAlert`); avisos de ajuste y del logo con `role="status"` siempre montado.
- `Sheet` de vista previa: foco atrapado, Escape cierra, foco de vuelta a «Vista previa».
- El color nunca es el único indicador: selección con check y anillo; plantillas premium con candado, «Pro» y borde discontinuo; diálogo premium sin precios ni pagos (el actual, sin cambios).
- Contraste AA de la vista previa garantizado por `deriveMenuColors` en los dos temas (§6); el resto de la página usa solo tokens.
