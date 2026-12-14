# Sistema visual

Versión 4 (12-12-2026): rediseño Cartela v4 (diseño de Pencil), **solo tema claro**. Sustituye a la versión 2 (shadcn neutral, claro y oscuro, Geist), que queda derogada.

Ámbito: toda la UI (landing, legales, auth, onboarding, panel, invitación y carta pública). La carta tiene su especificación en [`plantillas-carta.md`](plantillas-carta.md) y la landing en [`landing.md`](landing.md). El contrato del rediseño está en [`specs/rediseno-v4/spec.md`](../specs/rediseno-v4/spec.md) (D1 sin modo oscuro, D2 tokens y tipos, D3 «Próximamente», sustituida el 2026-12-12 por [`specs/visitas/spec.md`](../specs/visitas/spec.md); D13 navegación del panel).

## Índice

1. Fuentes de verdad
2. Principios
3. Color (tokens, clases y contraste)
4. Tipografía
5. Tamaños, radios, sombras y movimiento
6. Componentes
7. Layout del panel
8. Iconos y marca
9. Accesibilidad (lista para QA)
10. Pendiente

---

## 1. Fuentes de verdad

| Qué | Dónde |
|---|---|
| Diseño | `design/rediseno/cartela-rediseno.pen` (Pencil). Exportación: `design/rediseno/export/` (`INDEX.txt`; «02 · Sistema» = `02-sistema/fP1Tv.png` y `screens.html` con las medidas). Las imágenes mandan sobre el HTML. |
| Nombre del producto (provisional: **Cartela**) | `src/components/marketing/brand.ts` (`PRODUCT_NAME`). |
| Tokens (`:root`), `@theme inline` y ámbito de la carta | [`apps/web/src/app/globals.css`](../apps/web/src/app/globals.css). Es el **único** fichero de tokens. |
| Configuración de shadcn | `apps/web/components.json`: style `new-york`, `cssVariables`, iconos `lucide`. |
| Componentes de shadcn | `src/components/ui/*`, reestilizados según «02 · Sistema» (§6.1). |
| Componentes del proyecto | `src/components/brand/*`, `src/components/common/*`, `src/components/forms/*`, `src/components/flags/*`. |
| Shell del panel | `src/app/panel/layout.tsx` y `src/app/panel/_components/*` (§7). |
| Fuentes | `src/app/layout.tsx` (`next/font/google`). |
| Color del negocio en la carta | `src/lib/menu-colors.ts` y `src/components/public-menu/menu-colors.css`. |
| Iconos de alérgenos | `design/assets/allergens/{code}.svg` → `src/components/allergens`. |

---

## 2. Principios

1. **Claro y cálido-profesional.** Fondo gris azulado (`background`), tarjetas blancas con borde fino y un azul de marca (`primary`). El amarillo de marca (`brand-accent`) se usa poco: novedades, acento del símbolo, acción del toast.
2. **Solo tema claro.** No hay modo oscuro ni selector de tema (D1). La carta pública tiene paletas fijas por plantilla (Noche es oscura por diseño), no temas.
3. **El estado nunca solo por color.** Agotado, sin traducir, error, oculta o «Próximamente» llevan texto o icono.
4. **Táctil siempre.** Controles de 44–48 px también en escritorio (el diseño usa 48 en botones y campos); nunca menos de 44 px en móvil.
5. **Ligero donde importa.** La carta pública no usa Radix y carga en menos de 2 s en 4G.
6. **Deshacer antes que confirmar.** Lo reversible se aplica al momento con un toast con «Deshacer»; lo destructivo pide confirmación (AlertDialog).

---

## 3. Color

### 3.1 Reglas

- La paleta por defecto de Tailwind está deshabilitada (`--color-*: initial`). Solo existen los tokens de la tabla, `white`, `black` y `transparent`: una clase con un color que no existe no compila.
- Prohibidos los hex sueltos en `src/`. Excepciones documentadas (y ninguna más):
  - **Algoritmo de color de la carta** (`src/lib/menu-colors.ts`: tintas, superficies claras de respaldo y mezclas) y **muestras de los selectores de color** (`COLOR_SWATCHES` y `BACKGROUND_SWATCHES` en `src/lib/settings/validation.ts`).
  - **Paleta base fija de cada plantilla de la carta**: el `ground` de su manifiesto (`components/public-menu/templates/*/manifest.ts`: Mantel `#FFFFFF`, Noche `#14101C`, Mañana `#F3F7EF`; `_base` `#FFFFFF`). Es el dato del que `deriveMenuColors` saca todos los colores de la plantilla; los componentes de la carta solo usan tokens y variables `--pm-*`/`--menu-*` (`menu-colors.css`).
  - **Miniaturas «Próximamente»** (`src/lib/design/coming-soon-templates.ts`): fondo, tinta y «foto» de Pizarra, Terraza, Vermut y Mercado, que aún no tienen manifiesto (D5, D6). Cuando una se implemente, su paleta pasa a su `ground`.
  - **Marca de Google** en el botón «Continuar con Google» (`app/(auth)/_components/google-button.tsx`): los cuatro colores oficiales del logotipo (`#4285F4`, `#34A853`, `#FBBC05`, `#EA4335`), que no se pueden cambiar según sus directrices.
  - Banderas (`components/flags`), QR imprimible (`lib/qr*`), email de invitación (`lib/email`), `viewport.themeColor` del root layout y el color principal del negocio en el avatar del local (`app/panel/_components/business-avatar.tsx`, dato validado).
  - La **maqueta de la carta del onboarding** (`app/onboarding/_components/menu-mock.tsx`) ya no tiene hex propios: usa la paleta de la plantilla por defecto (`deriveMenuColors` con su `ground`) y su letra de títulos (`data-menu-font`), como la carta real.
- Sin `.dark`, sin `@custom-variant dark` y sin utilidades `dark:`. El único ámbito oscuro es `[data-theme-scope="dark"]` en la raíz de la carta y sus miniaturas (paleta fija de la plantilla; ver `menu-colors.css`).

### 3.2 Tokens: Pencil → CSS → clases de Tailwind

| Token Pencil | Valor | Variable CSS | Clases |
|---|---|---|---|
| bg | `#F4F6FB` | `--background` | `bg-background` (fondo de página y del panel) |
| surface | `#FFFFFF` | `--card`, `--popover` | `bg-card`, `bg-popover` |
| surface-2 | `#EEF1F8` | `--muted`, `--secondary` | `bg-muted`, `bg-secondary` |
| border | `#DCE1EC` | `--border` | `border` (por defecto), `border-border` |
| border-strong | `#808EB4` (Pencil `#B9C1D6`, oscurecido con el mismo matiz para 3:1) | `--border-strong`, `--input` | `border-border-strong`, `border-input` (campos, botón secundario, casillas, radios) |
| text | `#121A3A` | `--foreground`, `--card-foreground`, `--popover-foreground`, `--secondary-foreground` | `text-foreground` |
| text-2 | `#4A5372` | `--muted-foreground` | `text-muted-foreground` |
| primary | `#2340D0` | `--primary` | `bg-primary`, `text-primary`, `border-primary` |
| primary-hover | `#1A31A8` | `--primary-hover` | `hover:bg-primary-hover` |
| on-primary | `#FFFFFF` | `--primary-foreground` | `text-primary-foreground` |
| primary-soft | `#E8ECFF` | `--primary-soft`, `--accent` | `bg-primary-soft` (ítem activo, insignias info); `bg-accent` = foco de menús de shadcn |
| on-primary-soft | `#1A31A8` | `--on-primary-soft`, `--accent-foreground` | `text-on-primary-soft`, `text-accent-foreground` |
| accent (amarillo de marca) | `#F6B321` | `--brand-accent` | `bg-brand-accent`, `fill-brand-accent` |
| on-accent | `#121A3A` | `--on-brand-accent` | `text-on-brand-accent` |
| accent-soft | `#FFF4D6` | `--warning-soft` | `bg-warning-soft` |
| on-accent-soft | `#7A4F00` | `--warning-foreground`, `--warning` | `text-warning-foreground` (= `text-warning`), `bg-warning` (puntos de estado) |
| danger | `#C62D1F` | `--destructive` (+ `--destructive-foreground` blanco) | `bg-destructive text-destructive-foreground`, `text-destructive` |
| danger-soft | `#FDECEA` | `--destructive-soft` | `bg-destructive-soft` |
| success | `#1E7A46` | `--success` (+ `--success-foreground` blanco) | `bg-success`, `text-success` |
| success-soft | `#E6F4EC` | `--success-soft` | `bg-success-soft` |
| focus | `#2340D0` | `--ring` | `ring-ring`, `outline-ring` |
| control-off | `#7C859F` | `--control-off` | `bg-control-off` (interruptor apagado, carta oculta) |
| toast-bg | `#121A3A` | `--toast` (+ `--toast-foreground` `#F1F3FA`, `--toast-action` `#F6C65A`, `--toast-success` `#5BD08C`, `--toast-error` `#FF8A80`) | `bg-toast`, `text-toast-foreground`, `text-toast-action`… |

Combinaciones de uso (fondo + texto):

| Uso | Clases |
|---|---|
| Insignia / aviso informativo, ítem de navegación activo | `bg-primary-soft text-on-primary-soft` |
| Aviso, «N sin traducir», avatar de cuenta | `bg-warning-soft text-warning-foreground` |
| Éxito («Publicada») | `bg-success-soft text-success` |
| Error («Revisar») | `bg-destructive-soft text-destructive` |
| «Agotado» | `bg-foreground text-background` |
| Destacado («Novedad») | `bg-brand-accent text-on-brand-accent` |
| Neutro («Borrador», contadores) | `bg-muted text-muted-foreground` |

Ya no existen: `chart-*`, `sidebar-*` (el Sidebar de shadcn se ha retirado) ni los valores OKLCH del neutral de shadcn.

### 3.3 Contraste verificado (WCAG 2.x)

AA: 4.5:1 para texto, 3:1 para texto grande y componentes de UI.

| Par | Ratio | Resultado |
|---|---|---|
| `foreground` sobre `background` / `card` | 15.7 / 17.1 | AAA |
| `muted-foreground` sobre `background` / `muted` / `card` | 7.0 / 6.7 / 7.6 | AAA–AA |
| `primary-foreground` sobre `primary` | 7.7 | AAA |
| `primary` (texto, foco) sobre `background` / `card` / `muted` / `primary-soft` | 7.2 / 7.7 / 6.8 / 6.6 | AA |
| `on-primary-soft` sobre `primary-soft` | 8.7 | AAA |
| `warning-foreground` sobre `warning-soft` / `card` | 6.5 / 7.1 | AA |
| `success` sobre `success-soft` / `card` / `background` | 4.7 / 5.4 / 5.0 | AA |
| `destructive` sobre `destructive-soft` / `card` | 4.8 / 5.5 | AA |
| blanco sobre `destructive` / `success` | 5.5 / 5.4 | AA |
| `on-brand-accent` sobre `brand-accent` | 9.2 | AAA |
| `toast-foreground` / `toast-action` sobre `toast` | 15.3 / 10.7 | AAA |
| `control-off` (interruptor apagado) sobre `card` / `background` / `muted` | 3.68 / 3.40 / 3.25 | AA (UI) |
| `border-strong` / `input` (campos, casilla, radio, botón secundario) sobre `card` / `background` | 3.26 / 3.01 | AA (UI) |
| `border` sobre `background` | 1.2 | Decorativo |

Nota sobre los campos: Pencil define `border-strong` = `#B9C1D6` (1.8:1 sobre blanco, no cumple WCAG 1.4.11). Se usa `#808EB4`: mismo matiz y saturación (HSL), solo más oscuro, el más claro que llega a 3:1 sobre `card` (#FFFFFF) y `background` (#F4F6FB). Sobre `muted` (#EEF1F8) queda en 2.88: no poner campos sobre `muted`. Casillas y radios usan el mismo borde (2 px) y, marcados, `primary` (7.7:1).

Foco: anillo opaco de 3 px en `--ring` con 2 px de separación blanca (`focus-visible:ring-[3px] ring-ring ring-offset-2`) en botones, interruptores y casillas; los campos cambian el borde a 2,5 px `ring`. El resto de elementos (enlaces, `<summary>`, botones a mano) usa `outline: 3px solid var(--ring)` con `outline-offset: 2px` (regla base de `globals.css`).

### 3.4 Color del negocio en la carta

Algoritmo en [`plantillas-carta.md` §2](plantillas-carta.md). La raíz de la carta lleva `data-menu-colors` y `data-theme-scope="light|dark"` (tono fijo de la plantilla): `globals.css` da los tokens del tono y `menu-colors.css` sustituye fondo, texto, card, muted, border y ring por los derivados del negocio.

---

## 4. Tipografía

| Familia | Variable → clase | Uso | Carga |
|---|---|---|---|
| **Hanken Grotesk** | `--font-hanken-grotesk` → `font-sans` (por defecto en `body`) | Toda la UI y el cuerpo de la carta | `next/font/google`, `latin` + `latin-ext`, `display: swap`, con preload |
| **Bricolage Grotesque** | `--font-bricolage-grotesque` → `font-display` | Titulares del panel, landing, acceso, onboarding; logotipo; títulos de diálogo, tarjeta y estado vacío | Igual, con el eje `opsz` y `preload: false` para no cargarla en la carta. `font-display` fija `font-variation-settings: "opsz" 96` (`--font-display--font-variation-settings` en `globals.css`): es como la pinta Pencil (más estrecha y de trazo más fino que con el tamaño óptico automático) |
| Pila del sistema | → `font-mono` | URLs y códigos | Sin descarga |
| Fraunces / Nunito | `--font-fraunces` → `font-serif`, `--font-nunito` → `font-rounded` | Títulos de la carta pública (letra «Clásica» y «Redondeada», D7) y sus muestras en el panel: selector de letra de Diseño, vista previa del plato y maqueta del onboarding | `preload: false`: solo se descargan en las páginas que las pintan |
| Big Shoulders | `--font-big-shoulders` (sin clase; `--pm-font-display` de Noche) | Títulos de la plantilla Noche | `preload: false` |

Escala del diseño (px; usar clases arbitrarias si no hay una de Tailwind):

| Elemento | Clases |
|---|---|
| Título de página del panel | `font-display text-[30px] xl:text-[34px] font-bold leading-tight` (`PageHeader`) |
| Título de tarjeta / diálogo | `font-display text-[22px] font-bold leading-tight` (`CardTitle`, `DialogTitle`) |
| Título de estado vacío | `font-display text-2xl font-bold` |
| Etiqueta de campo | `text-[15px] font-bold` (`Label`) |
| Texto de control / botón | `text-base` (16) `font-bold` en botones, `font-normal` en campos |
| Ayuda de campo / error | `text-[13px]` (error `font-semibold text-destructive` con icono) |
| Título de grupo de navegación | `text-xs font-bold tracking-[0.8px] uppercase text-muted-foreground` |
| Insignias | `text-[13px] font-bold` (Badge), `text-xs font-bold` (ComingSoonBadge) |

- Inputs: 16 px siempre (evita el zoom de iOS).
- Precios con `tabular-nums`.
- `latin-ext` cubre `ñ`, `ç`, `ŀl`, `ß`, `œ` y los acentos de los 8 idiomas.

---

## 5. Tamaños, radios, sombras y movimiento

- **Táctil:** botones y campos de 48 px (`h-12`); `size="sm"` 44 px en móvil y 40 en escritorio; botones de icono 44 px; ítems de navegación 44 px (barra lateral) y 56 px (raíl y pestañas); casilla y radio con área táctil de 44 px en móvil (pseudoelemento `after:`, y la fila con su `<label>`); el interruptor (`Switch`) mide de verdad 52 × 44 en móvil (pista de 32 px dibujada en `::before`, margen negativo para no ocupar más) y 52 × 32 desde 768 px. Si un control se ve más pequeño que 44 px, el botón real debe medir 44 (no basta un pseudoelemento: no cuenta en `getBoundingClientRect`, que es lo que miden los E2E).
- **Radios (Pencil):** `rounded-sm` 8 · `rounded-md` 14 (controles, avisos, toasts, tarjeta del local) · `rounded-lg` 22 (tarjetas, diálogos, estado vacío) · `rounded-full` (insignias, interruptor). `rounded-xl` = `rounded-lg` (alias para código anterior); `rounded-xs` 4. `--radius` = 14 px.
- **Sombras:** `shadow-dialog` (diálogos, hojas), `shadow-toast` (toasts, menús), `shadow-tab` (pestaña activa), `shadow-thumb` (pomo del interruptor). Las tarjetas no llevan sombra: borde `border`.
- **Movimiento:** `tw-animate-css` para las animaciones de shadcn. Con `prefers-reduced-motion` las duraciones pasan a casi 0.
- **Barras fijas en móvil:** la barra de pestañas del panel (`data-panel-tab-bar`) expone su altura en `--panel-tab-bar` (el `<main>` la reserva y los toasts se apilan encima). Una barra de acción fija (`data-mobile-action-bar`, editor) la **sustituye**: la barra de pestañas se oculta («Móvil · Editar plato») y la altura pasa a `--mobile-action-bar`.

---

## 6. Componentes

### 6.1 De shadcn (`src/components/ui`)

Reestilizados según «02 · Sistema». Textos en castellano («Cerrar», «Cerrar aviso», «Notificaciones»). Para añadir uno, ver «UI y tema» en `CLAUDE.md` y aplicar los tokens de §3.

| Componente | Variantes / notas |
|---|---|
| `Button` | `variant`: `default` (primario), `secondary` (blanco con borde 1,5 px `border-strong`; `outline` es el mismo), `neutral` (blanco con borde fino: «Botón icono neutro»), `ghost` (texto `primary`, hover `primary-soft`), `destructive` (peligro), `accent` (amarillo), `link`. `size`: `default` (48), `sm` (44/40), `xs` (44/32), `lg` (56), `icon` (44), `icon-sm` (44/36), `icon-xs` (44/32), `icon-lg` (48). «Botón icono primario» = `variant="default" size="icon"`. |
| `Badge` («Etiqueta», 26 px) | `neutral`, `success`, `warning`, `sold-out`, `highlight`, `info`, `error`. Alias: `secondary` = `neutral`, `destructive` = `error`. Se mantienen `default` (primario sólido), `outline`, `ghost`, `link`. |
| `Input`, `Textarea`, `NativeSelect` («Campo») | Caja blanca de 48 px, borde 1,5 px `input`, radio 14, 16 px. Foco: borde 2,5 px `ring`. Error (`aria-invalid`): borde 2 px `destructive`. Clases compartidas: `fieldBoxClasses` (exportado de `ui/input.tsx`). |
| `Switch` («Interruptor») | 52 × 32, encendido `success`, apagado `control-off`, pomo blanco con `shadow-thumb`. `size="sm"` 40 × 24. |
| `Checkbox`, `RadioGroupItem` («Casilla») | 24 px, borde 2 px `input`, marcada `primary`. |
| `Tabs` («Pestaña idioma») | `TabsList` por defecto: segmentado sobre `muted`, pestañas de 44 px radio 10, la activa blanca con `shadow-tab` y negrita. `variant="line"`: subrayado de 3 px `primary`. |
| `Alert` | `default` (tarjeta), `info`, `success`, `warning`, `destructive`: fondo suave del tono y texto del tono. |
| `Dialog`, `AlertDialog`, `Sheet` | `bg-card`, radio 22, `shadow-dialog`, padding 28 (24 en móvil), título `font-display` 22. Overlay `bg-foreground/45`. `AlertDialogMedia`: cuadrado de 44 px `warning-soft`. |
| `Toaster` (sonner) | «Aviso»: fondo `toast`, texto claro, acción en `toast-action`, iconos de éxito/error en `toast-success`/`toast-error`. Solo tema claro. |
| `Card` | Radio 22, borde, sin sombra; `CardTitle` en `font-display` 22. |
| `Empty` | Título en `font-display`; icono en `primary-soft`. Para el panel, preferir `EmptyState` (§6.2). |
| `DropdownMenu` | Ítems de 44/40 px, 15 px; foco `accent` (= `primary-soft`); destructivo con `destructive-soft`. |

Retirados: `sidebar`, `breadcrumb` (y `hooks/use-mobile.ts`).

### 6.2 Del proyecto

| Componente | Fichero | Notas |
|---|---|---|
| `LogoSymbol` | `brand/logo.tsx` | Props: `size?: number` (px, 30), `title?: string` (con título es `role="img"`; sin él, decorativo), `className`. Colores por token (`fill-primary`, `fill-brand-accent`). |
| `LogoHorizontal` | `brand/logo.tsx` | Props: `size?: "sm" \| "md" \| "lg"` (24/22 · 30/28 · 30/36 px símbolo/texto; `md` por defecto, el de la barra lateral; `lg` = `pkivd.svg`), `className`. Texto real «cartela» en `font-display`. Envolver en un enlace con `aria-label` si navega. |
| `ComingSoonBadge` | `common/coming-soon-badge.tsx` | Props: `reason?: "in-development" \| "membership"` (hoy se ven igual), `label?: string` («Próximamente»), `className`. Reloj de arena + texto en `primary-soft`. Es texto, no un control. |
| `MenuTabs` («Pestañas Carta») | `common/menu-tabs.tsx` | Props: `active: "dishes" \| "languages"`, `dishesHref`, `languagesHref`, `dishCount?: number`, `untranslatedCount?: number` (0 o ausente = sin etiqueta), `className`. Son enlaces (`aria-current="page"`), no un tablist. |
| `EmptyState` («Estado vacío») | `common/empty-state.tsx` | Props: `title`, `description?`, `illustration?` (por defecto `EmptyMenuIllustration`; `null` para ninguna), `actions?`, `headingLevel?: "h2" \| "h3"`, `className`. Tarjeta con borde discontinuo de 1,5 px y radio 22. |
| `StatusAlert` | `common/status-alert.tsx` | Alert con `tone` `error`/`success`/`info`/`warning`; `role="alert"` en errores y `role="status"` en el resto. |
| `ConfirmDialog`, `CopyButton` | `common/*` | Sin cambios de API. |
| `TextField`, `TextAreaField`, `SelectField`, `CheckboxField`, `FieldShell` | `forms/fields.tsx` | Ayuda 13 px; error 13 px con icono de aviso. Misma API. |
| `SubmitButton` | `forms/submit-button.tsx` | Sin cambios. |
| `LanguageFlag` | `flags/index.tsx` | Sin cambios. |

### 6.3 Patrones

- **Spinner:** `Spinner` de `ui/spinner`.
- **Toasts:** `toast()` de sonner. Lo reversible, con acción «Deshacer»; error con el mensaje de `src/lib/errors` y, si procede, «Reintentar».
- **Confirmación:** solo para lo destructivo. El botón de confirmar usa `destructive`.
- **Estado vacío:** `EmptyState`.
- **Disponibilidad de un plato:** `Switch` (verde = disponible) con nombre accesible «Disponible: {plato}» + `Badge variant="sold-out"` «Agotado».
- **Funciones futuras:** `ComingSoonBadge` junto al nombre; el enlace lleva a una página con `EmptyState` «Próximamente», nunca a funcionalidad a medias.

---

## 7. Layout del panel

`app/panel/layout.tsx` (server, `instant = false`, `requireCurrentBusiness`). Fondo `bg-background`.

| Anchura | Navegación | Contenido |
|---|---|---|
| ≥ 1280 px (`xl`) | Barra lateral de 272 px, `sticky`, `bg-card` con borde derecho: `LogoHorizontal` (enlace a Inicio) · `BusinessCard` (avatar, nombre, «Carta publicada/oculta» con punto `success`/`control-off`, botón de abrir la carta; con varios locales, el nombre abre el selector) · `SidebarNav` con grupos SERVICIO (Inicio, Carta, Visitas) · ASPECTO (Diseño de la carta, QR y carteles) · LOCAL (Ajustes del local, Equipo «Próximamente») · `AccountMenu` abajo (email y rol; menú con Cerrar sesión). Sin botón de tema. | `px-10 py-8` (`xl`) |
| 768–1279 px (`md`) | Raíl de 96 px (también tablet horizontal, diseño `Z5uGki` a 1180 px): `LogoSymbol` 36 · `RailNav` (Inicio, Carta, Diseño, QR, Local) · `AccountMenu compact` (avatar; menú con locales y Cerrar sesión). | `px-7 py-6` |
| < 768 px | `TabBar` fija abajo (Inicio, Carta, Diseño, QR, Más), 56 px por ítem, `data-panel-tab-bar`. | `px-4 pt-5`, `pb` = barra + 24 px |

- El personal (`staff`) no ve Diseño, Ajustes ni Equipo (`adminOnly` en `nav-items.ts`).
- «Carta» está activa también en `/panel/idiomas` (Idiomas es pestaña de Carta, D10). «Más» está activa en `/panel/mas`, `/panel/ajustes`, `/panel/visitas` y `/panel/equipo`.
- `/panel/mas` (solo móvil; desde 768 px redirige a `/panel`): Visitas, Equipo con «Próximamente», Ajustes del local, Ver carta como cliente, Tus otros locales (si hay más de uno) y Cerrar sesión (formularios con server actions, sin JS). Sin fila «Tema».
- `/panel/visitas`: página de estadísticas (selector de mes, KPIs, visitas por día, idioma del móvil, cómo llegan, cuándo la miran y estados vacíos); ver `specs/visitas/spec.md` §7.3. Sustituye a D3.
- Cada página pinta dentro de `<main id="contenido">` (ancho máximo 1280 px) su `PageHeader` (`app/panel/_components/page-header.tsx`: `title`, `description?`, `badge?`, `actions?`) y sus tarjetas (`bg-card border rounded-lg p-6`). No hay cabecera ni migas en el layout.
- Enlace «Saltar al contenido» al principio.

---

## 8. Iconos y marca

### 8.1 Alérgenos

14 SVG en `design/assets/allergens/{code}.svg` (`code` de la tabla `allergens`), `viewBox 0 0 24 24`, trazo 1.75, `stroke="currentColor"`, `aria-hidden`. Siempre van con su texto. Integrados en `src/components/allergens`.

### 8.2 Interfaz

`lucide-react`, importación por icono. Tamaños del diseño: 20 px en botones y navegación de la barra lateral, 22 px en raíl y pestañas, 14 px en insignias. Navegación: `HouseIcon` (Inicio), `BookOpenIcon` (Carta), `ChartColumnIcon` (Visitas), `PaletteIcon` (Diseño), `QrCodeIcon` (QR), `StoreIcon` (Ajustes/Local), `UsersIcon` (Equipo), `MenuIcon` (Más), `HourglassIcon` (Próximamente).

### 8.3 Marca (provisional: «Cartela»)

- Símbolo: anillo en C `primary` (#2340D0) + cuadrado `brand-accent` (#F6B321), viewBox 100 (`design/rediseno/export/marca-svg/qhI70.svg`). Logotipo: símbolo 30 px + «cartela» en Bricolage Grotesque 700, 36 px, `letter-spacing -1.4px`, color `text`, separación 9 px (`pkivd.svg`).
- En la app se usan `LogoSymbol` y `LogoHorizontal` (§6.2), con colores por token y el nombre como texto real.
- Los ficheros estáticos (favicon, `icon.png`, `apple-icon.png`, imagen OG) son de la tarea de assets (A1).

---

## 9. Accesibilidad (lista para QA)

- [ ] Pares de color del §3.3 respetados (texto ≥ 4.5:1).
- [ ] Objetivos táctiles ≥ 44 px en móvil (botones y campos de 48 px).
- [ ] Foco visible en todo elemento interactivo; orden de tabulación lógico; foco atrapado solo en diálogos y hojas.
- [ ] Ningún estado comunicado solo por color.
- [ ] Formularios: `<label>` asociado, `aria-invalid` + `aria-describedby` en errores.
- [ ] Textos de shadcn, `sr-only` y `aria-label` en castellano (en la carta, en el idioma de la carta).
- [ ] Con `prefers-color-scheme: dark` todo sigue en claro (salvo la paleta fija de Noche en la carta).
- [ ] `lang` correcto en la carta y en cada enlace de idioma.
- [ ] Zoom al 200 % sin pérdida de contenido.
- [ ] `prefers-reduced-motion` respetado.

---

## 10. Pendiente

- Nombre y marca definitivos (Cartela es provisional).
- Revisión por cocina de los iconos `lupin` y `sulphites`.
