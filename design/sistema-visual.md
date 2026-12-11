# Sistema visual

Versión 2 (13-11-2026): rediseño con shadcn/ui, claro y oscuro. Sustituye a la versión de la iteración 1 (paleta verde y piedra, Inter, `tokens.css`), que queda derogada.

Ámbito: toda la UI (landing, legales, auth, onboarding, panel, invitación y carta pública). La carta tiene su especificación en [`plantillas-carta.md`](plantillas-carta.md) y la landing en [`landing.md`](landing.md). El contrato técnico del rediseño está en [`specs/rediseno-shadcn/spec.md`](../specs/rediseno-shadcn/spec.md).

## Índice

1. Fuentes de verdad
2. Principios
3. Color (tokens y contraste)
4. Tipografía
5. Tamaños, radios y movimiento
6. Componentes
7. Layout del panel
8. Iconos y marca
9. Accesibilidad (lista para QA)
10. Pendiente

---

## 1. Fuentes de verdad

| Qué | Dónde |
|---|---|
| Nombre del producto (provisional: **Cartela**) | `src/components/marketing/brand.ts` (`PRODUCT_NAME`); ver §8.3. |
| Tokens (`:root` y `.dark`) y `@theme inline` | [`src/app/globals.css`](../src/app/globals.css). Es el **único** fichero de tokens. |
| Configuración de shadcn | [`components.json`](../components.json): style `new-york`, baseColor `neutral`, `cssVariables`, iconos `lucide`. |
| Componentes de shadcn | `src/components/ui/*` (ajustados: altura táctil y textos en castellano). |
| Componentes del proyecto | `src/components/forms/*`, `src/components/common/*`, `src/components/theme/*`, `src/components/flags/*`. |
| Fuentes | `src/app/layout.tsx` (`next/font/google`). |
| Color del negocio en la carta | `src/lib/menu-colors.ts` (copia de referencia en [`reference/menu-colors.ts`](reference/menu-colors.ts)) y `src/components/public-menu/menu-colors.css`. |
| Iconos de alérgenos | `design/assets/allergens/{code}.svg` → `src/components/allergens`. |

`design/tokens.css` y `design/tailwind-theme.md` se han eliminado: ya no son la fuente de verdad.

**Histórico:** [`mockups/index.html`](mockups/index.html) es la maqueta de la iteración 1 (paleta verde, Inter, selector de idioma con `<details>`). No refleja la UI actual; se conserva solo como referencia de estructura.

---

## 2. Principios

1. **Neutro.** La plataforma es gris (neutral de shadcn); el único color con personalidad es el del negocio, y solo en su carta.
2. **Se lee con cualquier luz.** AA como mínimo en claro y en oscuro; el tema sigue al sistema por defecto.
3. **El estado nunca solo por color.** Agotado, traducción incompleta, error o idioma desactivado llevan texto o icono.
4. **Táctil en móvil, denso en escritorio.** 44 px por debajo de `md`; la densidad de shadcn (36 px) desde `md`.
5. **Ligero donde importa.** La carta pública no usa Radix y carga en menos de 2 s en 4G.
6. **Deshacer antes que confirmar.** Lo reversible se aplica al momento con un toast; lo destructivo pide confirmación (AlertDialog).

---

## 3. Color

### 3.1 Reglas

- Paleta **neutral** de shadcn en OKLCH, con `success`, `success-foreground`, `warning` y `warning-foreground` añadidos.
- La paleta por defecto de Tailwind está deshabilitada (`--color-*: initial`). Solo existen los tokens, `white`, `black` y `transparent`: una clase con un color que no existe no compila.
- Prohibidos los hex sueltos en `src/`. Excepciones documentadas: algoritmo de color de la carta y muestras de los selectores de color (`COLOR_SWATCHES` y `BACKGROUND_SWATCHES` en `src/lib/settings/validation.ts`; las de fondo, seis claras y dos oscuras, para el color de fondo de la carta en Diseño), banderas (`components/flags`), QR imprimible (`lib/qr.ts`), email de invitación (`lib/email`) y `viewport.themeColor` del root layout.
- Modo oscuro por clase (`.dark` en `<html>`, `@custom-variant dark (&:is(.dark *))`).

### 3.2 Tokens

Hex aproximado (sRGB) del valor OKLCH. Los marcados con * están ajustados respecto al neutral de shadcn para llegar a AA.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `background` / `foreground` | `#FFFFFF` / `#0A0A0A` | `#0A0A0A` / `#FAFAFA` | Página y texto principal |
| `card` / `popover` | `#FFFFFF` | `#171717` | Tarjetas, menús, diálogos |
| `primary` / `primary-foreground` | `#171717` / `#FAFAFA` | `#E5E5E5` / `#171717` | Botón principal |
| `secondary`, `muted`, `accent` | `#F5F5F5` | `#262626` | Fondos secundarios, hover, chips |
| `muted-foreground` | `#6D6D6D`* | `#A1A1A1` | Texto secundario, ayudas |
| `destructive` | `#C10007`* | `#FF6467` | Errores y acciones de borrar |
| `success` / `success-foreground` | `#008236` / `#FFFFFF` | `#05DF72` / `#0A0A0A` | Disponible, confirmaciones |
| `warning` / `warning-foreground` | `#BB4D00` / `#FFFFFF` | `#FFB900` / `#0A0A0A` | Traducción incompleta, avisos |
| `border` | `#E5E5E5` | blanco 10 % | Separadores decorativos |
| `input` | `#8C8C8C`* | `#696969`* | Borde de controles |
| `ring` | `#808080` (oklch 0.6) | `#737373` | Anillo de foco (opaco) |
| `sidebar-*` | como `background`/`accent` | como `card`/`accent`; `sidebar-primary` como `primary` (`#E5E5E5` / `#171717`) | Barra lateral del panel |
| `chart-1…5` | grises | grises | Sin uso de momento |

Radio base `--radius: 0.625rem` (10 px): `rounded-sm` 6, `md` 8, `lg` 10, `xl` 14.

### 3.3 Contraste verificado (WCAG 2.x)

AA: 4.5:1 para texto, 3:1 para texto grande y componentes de UI.

| Par | Claro | Oscuro | Resultado |
|---|---|---|---|
| `foreground` sobre `background` | 19.79 | 18.96 | AAA |
| `foreground` sobre `muted` | 18.15 | 14.48 | AAA |
| `muted-foreground` sobre `background` | 5.17 | 7.63 | AA |
| `muted-foreground` sobre `muted` | 4.74 | 5.83 | AA |
| `muted-foreground` sobre `card` | 5.17 | 6.91 | AA |
| `primary-foreground` sobre `primary` | 17.16 | 14.22 | AAA |
| `destructive` (texto) sobre `background` / `card` | 6.42 | 6.84 / 6.19 | AA |
| `destructive` (texto) sobre `muted` / `accent` | 5.89 | 5.23 | AA |
| `destructive` (texto) sobre `bg-destructive/10` (claro) y `/20` (oscuro), foco de menú | 5.52 | 4.71 | AA |
| blanco sobre `destructive` | 6.42 | 2.89 (no) / 6.48 con `bg-destructive/60` | AA solo con `/60` en oscuro |
| `success-foreground` sobre `success` | 4.94 | 11.15 | AA |
| `success` (texto) sobre `background` | 4.94 | 11.15 | AA |
| `warning-foreground` sobre `warning` | 5.05 | 11.53 | AA |
| `warning` (texto) sobre `background` | 5.05 | 11.53 | AA |
| `input` (borde de control) sobre `background` | 3.36 | 3.59 | AA (UI) |
| `sidebar-primary-foreground` sobre `sidebar-primary` | — | 6.54 | AA |
| `border` sobre `background` | 1.26 | 1.25 | Decorativo: nunca único límite de un control |

Reglas que salen de la tabla:
- En oscuro no se usa `bg-destructive text-white` sin `/60` (lo hacen así `button` y `badge` de shadcn).
- `border` es decorativo; los controles usan `input` como borde.
- Foco: el anillo de shadcn al 50 % (`ring-ring/50`) no llegaba a 3:1. Se usa opaco (`ring-[3px] ring-ring`) con `--ring` oklch 0.6 en claro: 3.95:1 sobre background/card y 3.62:1 sobre muted/accent; en oscuro (0.556) 4.18:1, 3.79:1 y 3.19:1. Los campos inválidos usan `ring-destructive` opaco.

### 3.4 Color del negocio en la carta

Algoritmo en [`plantillas-carta.md` §2](plantillas-carta.md#2-color-principal-del-negocio-primary_color-con-aa-en-los-dos-temas). Garantiza AA en los dos temas sobre los fondos `background`, `card` y `muted` de cada uno. El negocio puede elegir además color de acento y color de fondo (§2.5 de ese documento): con fondo propio, la carta sustituye en su raíz (`[data-menu-bg]`) los tokens `background`, `foreground`, `card`, `muted`, `muted-foreground`, `accent`, `border`, `popover` y `ring` por valores derivados con las mismas garantías; el resto de la app no cambia.

---

## 4. Tipografía

| Familia | Uso | Carga |
|---|---|---|
| **Geist** (`--font-geist-sans` → `font-sans`) | Toda la UI y las plantillas `moderna` y `minimal` | `next/font/google`, `latin` + `latin-ext`, `display: swap` |
| **Geist Mono** (`--font-geist-mono` → `font-mono`) | Slugs, URLs, códigos | Igual |
| **Lora** (`--font-lora` → `font-serif`) | Solo títulos de la carta: plantilla `clasica` por defecto, o tipografía «serif» elegida por el negocio | `preload: false`: solo la descargan las cartas que la usan |
| **Nunito** (`--font-nunito` → `font-rounded`) | Solo títulos de la carta con la tipografía «rounded» elegida por el negocio | `next/font/google`, `latin` + `latin-ext`, `display: swap`, `preload: false` |

- Tipografía de los títulos de la carta (nombre del local, títulos de categoría y nombre del plato): `font_family` del negocio (`serif` Lora, `sans` Geist, `rounded` Nunito) o, si es nulo, la de la plantilla. Se aplica con `data-menu-font` en la raíz y `font-(family-name:--pm-font-heading)` en los títulos (`components/public-menu/menu-colors.css`, que repite las pilas de `globals.css` porque `@theme inline` no expone `--font-*` como variables). Descripciones, precios, alérgenos y avisos siempre en Geist. Detalle en [`plantillas-carta.md` §3.1](plantillas-carta.md#31-tipografía-de-los-títulos).

- Escala: la de Tailwind por defecto (la de shadcn). Cuerpo `text-sm`/`text-base` según el componente de shadcn.
- Inputs: 16 px en móvil como mínimo (`text-base md:text-sm`, como shadcn) para evitar el zoom de iOS.
- Precios con `tabular-nums`.
- `latin-ext` cubre `ñ`, `ç`, `ŀl`, `ß`, `œ` y los acentos de los 8 idiomas.

---

## 5. Tamaños, radios y movimiento

- **Táctil:** por debajo de `md`, 44 px como mínimo. Ajustes aplicados a shadcn: `h-11 md:h-9` en `button`, `input`, `select-trigger` y `native-select`; `size-11 md:size-9` en los botones de icono. Los enlaces de idioma y los chips de categoría de la carta miden 44 px en todas las anchuras.
- **Foco:** `focus-visible:ring-[3px] ring-ring` (opaco, no `/50`) en los componentes; el resto de elementos (enlaces, `<summary>`, botones a mano) usa el mismo anillo como `outline` con `outline-offset: 2px` (regla base en `globals.css`).
- **Radios:** derivados de `--radius` (§3.2).
- **Movimiento:** `tw-animate-css` para las animaciones de shadcn. Con `prefers-reduced-motion` las duraciones pasan a casi 0.
- **Toasts y barra fija:** en móvil, si hay una barra de acción fija (`data-mobile-action-bar`), los toasts suben por encima (`--mobile-action-bar`).

---

## 6. Componentes

### 6.1 De shadcn (`src/components/ui`)

Se usan tal cual, con los ajustes de §5 y textos en castellano ("Cerrar", "Mostrar u ocultar menú"...). Para añadir uno, ver la sección "UI y tema" de [`CLAUDE.md`](../CLAUDE.md).

Variantes propias: `Badge` añade `success` y `warning`.

### 6.2 Del proyecto

| Componente | Fichero | Notas |
|---|---|---|
| `TextField`, `TextAreaField`, `SelectField`, `CheckboxField`, `FieldShell` | `forms/fields.tsx` | Sobre Label, Input, Textarea, NativeSelect y Checkbox. Ids `${id}-ayuda` y `${id}-error`, `aria-describedby`, `aria-invalid`. Funcionan con `FormData`. |
| `SubmitButton` | `forms/submit-button.tsx` | `useFormStatus` + Button; texto de carga y spinner. |
| `ConfirmDialog` | `common/confirm-dialog.tsx` | Sobre AlertDialog. Modo no controlado (con disparador) y controlado (`open`/`onOpenChange`). |
| `CopyButton` | `common/copy-button.tsx` | Button + toast de sonner. |
| `StatusAlert` | `common/status-alert.tsx` | Alert con `tone` `error`/`success`/`info`/`warning`; `role="alert"` en errores y `role="status"` en el resto. |
| `ThemeProvider` | `theme/theme-provider.tsx` | next-themes, una vez en el root layout. |
| `ThemeToggle` | `theme/theme-toggle.tsx` | DropdownMenu Claro/Oscuro/Sistema. Panel y landing. |
| `ThemeToggleButton` | `theme/theme-toggle-button.tsx` | Botón sin Radix que rota sistema → claro → oscuro; acepta etiquetas. Auth y onboarding; la carta usa su variante `MenuThemeToggle` con textos en el idioma de la carta. |
| `LanguageFlag` | `flags/index.tsx` | Banderas SVG inline de los 8 idiomas (server component). |

### 6.3 Patrones

- **Spinner:** `Loader2Icon` con `animate-spin` o el `spinner` de shadcn.
- **Toasts:** `toast()` de sonner. Éxito breve; error con el mensaje de `src/lib/errors`.
- **Confirmación:** solo para lo destructivo (borrar plato o categoría, revocar acceso, cambiar slug). El botón de confirmar usa la variante `destructive`.
- **Estado vacío:** componente `Empty` de shadcn (icono, título, texto y acción).
- **Disponibilidad de un plato:** `Switch` con etiqueta visible y nombre accesible "Disponible: {plato}"; cambio optimista + toast.
- **Formularios:** server actions + `useActionState`; errores por campo bajo el control y `StatusAlert` para el error general.

---

## 7. Layout del panel

- `Sidebar` de shadcn (`SidebarProvider` + `SidebarInset`), con estado guardado en la cookie `sidebar_state`. En móvil se abre como Sheet desde `SidebarTrigger`.
- Contenido de la barra: marca, selector de local (`business-switcher`, DropdownMenu, necesita JS), navegación, `ThemeToggle` y usuario (`nav-user`).
- Navegación: Inicio, Carta, QR, Equipo (solo dueño), Idiomas (solo dueño), Ajustes. El personal no ve los enlaces de dueño y, si entra por URL, se le redirige a `/panel`.
- Cabecera de página con `Breadcrumb`.

---

## 8. Iconos y marca

### 8.1 Alérgenos

14 SVG en `design/assets/allergens/{code}.svg` (`code` de la tabla `allergens`), `viewBox 0 0 24 24`, trazo 1.75, `stroke="currentColor"`, `aria-hidden`. Siempre van con su texto. Integrados en `src/components/allergens`. Pendiente de validar por cocina: `lupin` y `sulphites`.

### 8.2 Interfaz

`lucide-react`, importación por icono. Tamaños por defecto de shadcn (`size-4`).

### 8.3 Marca (provisional: "Cartela")

- El nombre está centralizado en `src/components/marketing/brand.ts` (`PRODUCT_NAME`).
- En la app, el símbolo es un SVG con `currentColor` (`text-primary` / `fill-primary-foreground`) y el nombre es texto HTML: sigue el tema (`src/components/marketing/logo.tsx`).
- Los ficheros estáticos (`design/assets/logo*.svg`, `favicon.svg`, `favicon.ico`, `apple-icon.png`, `icon-512.png` y `src/app/icon.svg`, `favicon.ico`, `apple-icon.png`) usan la marca neutra: fondo `#171717` y documento blanco (en `logo-inverse.svg`, al revés). El texto de los logos usa Geist (con Inter y la pila del sistema como respaldo).

---

## 9. Accesibilidad (lista para QA)

- [ ] Pares de color del §3.3 respetados en claro y en oscuro.
- [ ] Objetivos táctiles ≥ 44 px por debajo de `md`.
- [ ] Foco visible en todo elemento interactivo; orden de tabulación lógico; foco atrapado solo en diálogos y hojas.
- [ ] Ningún estado comunicado solo por color.
- [ ] Formularios: `<label>` asociado, `aria-invalid` + `aria-describedby` en errores.
- [ ] Textos de shadcn, `sr-only` y `aria-label` en castellano (en la carta, en el idioma de la carta).
- [ ] Sin flash de tema al recargar con el tema oscuro guardado.
- [ ] `lang` correcto en la carta y en cada enlace de idioma.
- [ ] Zoom al 200 % sin pérdida de contenido.
- [ ] `prefers-reduced-motion` respetado.

---

## 10. Pendiente

- Nombre y marca definitivos (Cartela es provisional).
- Revisión por cocina de los iconos `lupin` y `sulphites`.
