# UX/UI — Editor de QR (`/panel/qr`) y plantillas imprimibles

Estado: listo para implementar · Fecha: 2026-12-11 · Complementa a [`spec.md`](spec.md) (decisiones técnicas cerradas; aquí no se reabren).

Referencias: `design/sistema-visual.md` (tokens, §3.3 contraste, §5 táctil y foco, §6.3 patrones), `CLAUDE.md` (UI y tema). Todo texto de este documento es el texto final en castellano.

---

## 0. Resumen de decisiones

| Tema | Decisión |
|---|---|
| Distribución | Una columna en móvil y tableta (< `lg`); dos columnas en escritorio (`lg+`): controles a la izquierda, vista previa **sticky** a la derecha con los avisos y los botones Guardar/Descartar. |
| Vista previa en móvil | **Tira compacta sticky** bajo la cabecera del panel (QR de 96 px + estado de legibilidad + «Cambios sin guardar» + botón «Ampliar»). Solo es sticky mientras el editor está en pantalla. |
| Guardar en móvil | Barra de acciones sticky abajo (patrón `SaveBar` existente) con «Descartar» y «Guardar diseño». |
| Descargas con cambios sin guardar | Botones de descarga **deshabilitados** + aviso con «Guardar diseño» y «Descartar cambios». No hay «Guardar y descargar» (ver §5.3). |
| Restablecer | Sin confirmación: vuelve al diseño por defecto **sin guardar** y ofrece «Deshacer» en el toast. |
| Avisos | Mensaje contextual junto al control que lo causa + resumen (badge) junto a la vista previa. Una sola región `aria-live="polite"` con anuncio resumido y con retardo. |
| Intercambiar colores | **No** se incluye: su único uso real es invertir el QR, que es justo lo que desaconsejamos (`inverted`). |
| shadcn nuevo | **`slider`** (no existe). `toggle-group` no: las opciones de estilo son radios (`RadioGroup`, ya existe), semánticamente correctos. |
| Plantillas | Galería de miniaturas (radios) con el diseño **en vivo** + un botón «Descargar {plantilla} (PDF)». Hoja siempre blanca, también en tema oscuro. |

---

## 1. Página y orden de secciones

Server component `app/panel/qr/page.tsx`. Ancho del contenedor: `max-w-5xl` (hoy `max-w-3xl`; el editor necesita las dos columnas).

| # | Sección | Contenido |
|---|---|---|
| 1 | Cabecera | `h1` «Código QR» + `p.text-sm.text-muted-foreground`: «Diseña el QR de tu carta, descárgalo o imprime carteles y tarjetas para las mesas. Al escanearlo se abre la carta en el idioma del móvil del cliente.» |
| 2 | Aviso de carta no publicada (si `!business.is_published`) | Igual que hoy (`StatusAlert tone="warning"`, mismos textos). |
| 3 | Card «Dirección de la carta» | Ver §1.1. |
| 4 | Card «Diseño del QR» (editor) | Ver §2–§4. |
| 5 | Card «Descargar el QR» | Ver §5. |
| 6 | Card «Plantillas para imprimir» | Ver §6. |

Las secciones 4, 5 y 6 comparten estado (diseño en edición, `dirty`, guardar): van dentro de un único componente de cliente (`components/qr/qr-editor.tsx` o un provider de contexto que envuelva las tres cards). Cada card: `Card role="region" aria-labelledby="<id del h2>"`, como hoy. `key={business.id}` en el componente de cliente para reiniciar el estado al cambiar de local.

### 1.1 Card «Dirección de la carta»

- `CardTitle > h2#qr-direccion` «Dirección de la carta». `CardDescription`: «Es la dirección que abre el QR. Si la cambias en Ajustes, el QR cambia y el antiguo sigue funcionando.»
- Contenido (lo de hoy, sin la imagen del QR): `Label` «Dirección» + `Input readOnly font-mono` + `CopyButton label="Copiar enlace"`; debajo `Button variant="outline" asChild` → `Link` «Ver carta» + `sr-only` « (se abre en una pestaña nueva)».
- Móvil: input y «Copiar enlace» apilados (`flex-col sm:flex-row`).

### 1.2 Estado de error de carga

Si `GET /v1/.../qr-design` falla, en lugar de las cards 4–6 se muestra `StatusAlert tone="error"` con título «No hemos podido cargar el diseño del QR» y texto «Recarga la página para intentarlo de nuevo.» + `Button variant="outline"` «Recargar» (`router.refresh()`). **No** se pinta el editor con el diseño por defecto: guardar desde ahí sobrescribiría el diseño real. La card 3 sí se muestra.

Carga: añadir `app/panel/qr/loading.tsx` con `Skeleton`s (cabecera, card de dirección, card de editor de 480 px de alto).

---

## 2. Distribución del editor

### 2.1 Escritorio (`lg+`, ≥ 1024 px)

```
┌ Card «Diseño del QR» ─────────────────────────────────────────────────────┐
│ h2 + descripción                                                          │
│ ┌ controles (minmax(0,1fr)) ───────────┐  ┌ columna sticky (20rem) ─────┐ │
│ │ Colores                              │  │ ┌ bandeja bg-muted ───────┐ │ │
│ │ ─────────                            │  │ │      [ QR 288 px ]      │ │ │
│ │ Forma                                │  │ └─────────────────────────┘ │ │
│ │ ─────────                            │  │ [badge legibilidad] 21:1    │ │
│ │ Título                               │  │ ● Cambios sin guardar       │ │
│ │ ─────────                            │  │ [Descartar] [Guardar diseño]│ │
│ │ Icono central                        │  │ motivo si no se puede       │ │
│ │ ─────────                            │  └─────────────────────────────┘ │
│ │ [Restablecer diseño]                 │                                  │
│ └──────────────────────────────────────┘                                  │
└───────────────────────────────────────────────────────────────────────────┘
```

- `CardContent`: `grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]`.
- Columna derecha: `hidden lg:flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start` (cabecera del panel `h-14` + 24 px). La `Card` no debe tener `overflow-hidden` (rompería el sticky).
- En `lg+` no se renderiza la tira móvil ni la `SaveBar` (`lg:hidden`).

### 2.2 Móvil y tableta (< `lg`)

```
┌ cabecera del panel (h-14, sticky) ─────┐
├ tira sticky (top-14) ─────────────────┤
│ [QR 96px] │ [badge] Contraste 7,2:1    │
│           │ ● Cambios sin guardar      │
│           │ [⤢ Ampliar]                │
├────────────────────────────────────────┤
│ Colores …                              │
│ Forma …                                │   ← controles con scroll
│ Título …                               │
│ Icono central …                        │
│ [Restablecer diseño]                   │
├ SaveBar sticky (bottom-0) ────────────┤
│ [ Descartar ]   [ Guardar diseño ]     │
└────────────────────────────────────────┘
```

- **Tira de vista previa** (primer hijo del `CardContent`, `lg:hidden`): `sticky top-14 z-[5] -mx-6 px-6 py-2 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80`, `flex items-center gap-4`. Alto total ≈ 112 px.
  - Izquierda: bandeja `bg-muted rounded-md p-1.5` con el QR en `size-24` (96 px; el SVG con título se encaja en `object-contain`).
  - Derecha (`flex-col gap-1.5 min-w-0`): badge de legibilidad (§3.2) + contraste; estado de guardado (§4.1) solo `md:hidden` (en `md` ya está en la barra); `Button variant="outline" size="sm"` (alto `h-11 md:h-9`) con `Maximize2Icon` «Ampliar»`<span class="sr-only"> vista previa</span>`.
  - Al estar dentro de la card del editor, deja de ser sticky cuando el editor sale de pantalla: no tapa Descargas ni Plantillas.
- **«Ampliar»** abre `Dialog` (ya existe): título «Vista previa del QR», QR a ancho completo (`max-w-sm`), lista completa de avisos (§3.1, versión resumida sin enlaces duplicados) y `DialogClose` «Cerrar». Sirve para comprobar el QR en grande sin perder el editor.
- **Barra de guardar**: `SaveBar` de `components/menu-editor/editor-top-bar.tsx` (sticky abajo < `md`, con `data-mobile-action-bar` para que los toasts suban), renderizada con `lg:hidden`. Contenido < `md`: `grid grid-cols-2 gap-2`: «Descartar»`<span class="sr-only"> cambios</span>` (`variant="outline"`) y «Guardar diseño». En `md`–`lg` (estática al pie del editor): estado de guardado a la izquierda, botones a la derecha.
  - Presupuesto vertical en un móvil de 667 px: cabecera 56 + tira 112 + barra ≈ 72 + zona segura → quedan ≈ 420 px para los controles.

### 2.3 Vista previa (común)

- Bandeja: `rounded-lg border bg-muted p-3` (el `muted` separa el QR de fondo blanco del `card` en claro y en oscuro). El QR se pinta con los colores del diseño (son datos validados, no tokens) y su propia zona de silencio.
- Se renderiza con `renderQrSvg` (memoizado por `design` + `url` + `logo`); el mismo SVG alimenta la columna de escritorio, la tira, el diálogo y las miniaturas de plantillas. Se puede pintar dos veces (tira y columna) porque una de las dos está `display:none`.
- Accesibilidad: contenedor `role="img"` con `aria-label="Vista previa del código QR de la carta de {nombre}"` y `aria-describedby="qr-preview-desc"`, donde `#qr-preview-desc` (`sr-only`, NO live) describe el diseño: «Módulos {cuadrados|redondeados|puntos}, ojos con marco {cuadrado|redondeado|circular} y centro {cuadrado|redondeado|circular}, {sin título|título «{texto}» arriba|abajo}, {sin icono|con el logo del local|con el símbolo de Cartela|con icono de {nombre}} {al 22 %}.» El SVG interior lleva `aria-hidden="true"`.

---

## 3. Controles del editor

Cuatro grupos, cada uno `FieldSet` + `FieldLegend` (`text-base font-semibold`), separados con `FieldSeparator`. Debajo de todo, «Restablecer diseño». Los subgrupos de radios usan `RadioGroup` de shadcn con `aria-labelledby` apuntando a un título visible (patrón de `qr-print.tsx`).

Tarjeta de opción (patrón común «radio-card», el de `qr-print.tsx`): `Label` con `htmlFor` que envuelve `RadioGroupItem` + ilustración `aria-hidden` + texto; clases `relative flex min-h-11 cursor-pointer rounded-lg border border-input p-3 font-normal hover:bg-accent/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent`. El punto del radio siempre visible (indicador de selección que no es solo color). Foco: el `RadioGroupItem` ya tiene el anillo opaco.

### 3.1 Colores — `legend` «Colores»

Dos selectores de color apilados. Se reutiliza `components/settings/color-picker.tsx` generalizándolo (moverlo a `components/forms/color-picker.tsx`) con props: `legend`, `swatches`, `idPrefix`, `swatchesLabel`, `describedBy`, `invalid`. Cambio obligatorio al generalizar: el check de la muestra elegida es `text-white` fijo; debe ser `text-black` en muestras claras (luminancia > 0.5 con `relativeLuminance` de `@cartela/shared/qr`), si no, no se ve en el fondo blanco.

| Control | Legend | Muestras (orden) | Ids |
|---|---|---|---|
| Color de los módulos (`foreground`) | «Color de los módulos» | Negro `#000000`; «Color de tu carta» (`business.primary_color`, si no coincide con otra muestra); las de `COLOR_SWATCHES` menos `#1C1A17` (Azul marino, Verde, Granate, Rojo, Teja, Marrón, Oliva) | radiogroup `aria-label="Colores sugeridos para los módulos"`, hex `qr-color-modulos-hex` |
| Color del fondo (`background`) | «Color del fondo» | Blanco `#FFFFFF`, Marfil `#FBF7EE`, Gris claro `#F0F0F0`, Arena `#F3E8D2` | radiogroup `aria-label="Colores sugeridos para el fondo"`, hex `qr-color-fondo-hex` |

- Cada uno: muestras (círculos de 44 px, `title` y `aria-label` con el nombre) + «Otro color»: `input type="color"` (`aria-label="Elegir otro color de los módulos en la paleta"` / «…del fondo…») + `Input` hex (`font-mono uppercase w-36`), ayuda «Elige en la paleta o escribe el código, por ejemplo #1F4E79.». El hex a medio escribir no cambia el diseño; error al salir del campo: el mensaje actual de `SETTINGS_MESSAGES.colorInvalid`.
- Los hex de las muestras son la excepción documentada «muestras del selector de color» (`sistema-visual.md` §3.1). Definirlos en `lib/qr-design/` junto al resto de constantes del editor.
- **Mensaje contextual de colores** (último hijo del fieldset, `id="qr-colores-aviso"`), siempre presente:
  - OK: `p.text-sm.text-muted-foreground` con `CircleCheckIcon` (`text-success`): «Contraste {x}:1: se lee bien.»
  - `low_contrast`, `contrast_below_recommended`, `inverted`: ver §3.5 (pueden salir `inverted` + uno de contraste a la vez).
- Con `low_contrast`, los dos inputs hex llevan `aria-invalid="true"` y `aria-describedby` incluye `qr-colores-aviso`.

### 3.2 Forma — `legend` «Forma»

`FieldDescription` bajo el legend: «Los ojos son los tres cuadrados grandes de las esquinas: ayudan al móvil a encontrar el QR.»

Tres `RadioGroup` de 3 radio-cards cada uno, `grid grid-cols-3 gap-2` en todas las anchuras. Radio-card en vertical: punto del radio arriba a la izquierda (`absolute top-2 left-2`), ilustración centrada (SVG 32×32 `aria-hidden`, `currentColor`, muestra de 3×3 módulos o un ojo), texto `text-sm` centrado debajo. Alto mínimo 88 px.

| Grupo (título visible, id) | Opciones (valor → texto) |
|---|---|
| «Módulos» `qr-forma-modulos` | `square` Cuadrados · `rounded` Redondeados · `dots` Puntos |
| «Marco de los ojos» `qr-forma-marco` | `square` Cuadrado · `rounded` Redondeado · `circle` Círculo |
| «Centro de los ojos» `qr-forma-centro` | `square` Cuadrado · `rounded` Redondeado · `circle` Círculo |

Las ilustraciones salen del mismo código de formas de `render-svg.ts` (un módulo o un ojo dibujado con el estilo), para que coincidan con el resultado.

### 3.3 Título — `legend` «Título»

1. `RadioGroup` «Posición» (`qr-titulo-posicion`), `grid grid-cols-3 gap-2`, radio-cards en horizontal (punto + texto): `none` «Sin título» · `top` «Arriba» · `bottom` «Abajo».
2. Si la posición es `top` o `bottom` (si es `none` se ocultan; el texto se conserva en el estado):
   - `Field`: `FieldLabel` «Texto del título» + `Input id="qr-titulo-texto" maxLength={40}` + fila bajo el input: `FieldDescription id="qr-titulo-ayuda"` «Hasta 40 caracteres. No se traduce: escríbelo como quieras que se lea.» y a la derecha contador `aria-hidden` `{n}/40` (`tabular-nums text-muted-foreground`; `text-warning` desde 35).
   - Sugerencias: título visible `p#qr-titulo-sugerencias` «Sugerencias» + `div role="group" aria-labelledby` con `Button variant="outline" size="sm"` (`h-11 md:h-8`, `flex-wrap gap-2`): «Escanea para ver la carta» · «Nuestra carta» · «Carta · Menu · Karta» · «Escanéame · Scan me». Al pulsar, sustituye el texto (el foco se queda en el botón).
3. Al pasar de «Sin título» a Arriba/Abajo con el texto vacío, se rellena con «Escanea para ver la carta» (evita el estado inválido nada más elegir).
4. Texto vacío con posición ≠ `none` (el usuario lo borra): `FieldError id="qr-titulo-error"` «Escribe el título o elige «Sin título».», `aria-invalid` en el input, y Guardar bloqueado con ese motivo (§4.2). Es el `invalid_qr_title` de la API.

### 3.4 Icono central — `legend` «Icono central»

`FieldDescription`: «Un icono en el centro ayuda a reconocer tu QR. Con icono, el QR usa la corrección de errores más alta para que se siga leyendo.»

1. `RadioGroup` «Tipo de icono» (`qr-icono-tipo`), `grid grid-cols-1 gap-2 sm:grid-cols-3`, radio-cards horizontales:
   - `none` «Sin icono»
   - `logo` «Logo del local» — con miniatura del logo (`img` 24×24 `alt=""`, `bg-white rounded-sm border object-contain`) si existe.
   - `preset` «Icono»
2. **Sin logo** (`business.logo_path === null`):
   - Si el valor actual NO es `logo`: la opción «Logo del local» está deshabilitada (`disabled` en el `RadioGroupItem`, card con `opacity-60 cursor-not-allowed`) y muestra debajo del texto, `text-sm text-muted-foreground`, `id="qr-icono-logo-ayuda"` (referenciado por `aria-describedby` del item):
     - admin: «Tu local aún no tiene logo.» + enlace «Súbelo en Diseño» → `/panel/diseno` (página de solo admin donde vive el logo; ver `specs/diseno-carta/spec.md`). Enlace con el estilo de enlaces del panel (`underline underline-offset-4 … focus-visible:ring-[3px] focus-visible:ring-ring`) y `min-h-11 inline-flex items-center` en móvil.
     - staff: «Tu local aún no tiene logo. El administrador puede subirlo en Diseño.» (sin enlace).
   - Si el valor actual YA es `logo` (diseño guardado cuando había logo): la opción sigue elegida y habilitada (no puede haber un radio marcado y deshabilitado) y sale el aviso `logo_missing` (§3.5).
3. Si `preset`: `RadioGroup` «Elige un icono» (`qr-icono-preset`), `grid grid-cols-4 gap-2 sm:grid-cols-5`. Cada opción: radio-card vertical, mín. 64 px de alto, icono lucide `size-6` + nombre `text-xs` centrado (2 líneas como máximo). Sin punto de radio visible: la selección se marca con `border-primary bg-accent` **y** `CheckIcon` `size-3.5` en la esquina superior derecha (indicador que no es solo color). El `RadioGroupItem` cubre toda la card (`absolute inset-0 opacity-0`, foco visible en la card con `has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring`).

   | `icon_preset` | Texto | lucide-react |
   |---|---|---|
   | `cartela` | Cartela | — (`LogoSymbol` de `components/brand/logo`; en el QR, relleno en una tinta) |
   | `cubiertos` | Cubiertos | `UtensilsCrossed` |
   | `copa` | Copa | `Wine` |
   | `cafe` | Café | `Coffee` |
   | `cerveza` | Cerveza | `Beer` |
   | `coctel` | Cóctel | `Martini` |
   | `carta` | Carta | `BookOpen` |
   | `pizza` | Pizza | `Pizza` |
   | `gorro-chef` | Gorro de chef | `ChefHat` |
   | `helado` | Helado | `IceCreamCone` |
   | `cruasan` | Cruasán | `Croissant` |

   Comprobado que existen en la versión instalada de `lucide-react`. En la rejilla se usan los componentes de lucide; en el QR, los paths copiados en `lib/qr-design/icons.ts` (spec §5).
4. Si `icon !== "none"`: **Tamaño del icono** con `Slider` de shadcn (**añadir**: `pnpm dlx shadcn@latest add slider` desde `apps/web`, y aplicar los ajustes del proyecto: thumb `size-5` con área táctil de 44 px por debajo de `md` usando el mismo truco `after:size-11 md:after:hidden` de `radio-group.tsx`, foco opaco `focus-visible:ring-[3px] ring-ring`, textos en castellano).
   - Fila de cabecera: `Label id="qr-icono-tamano-label"` «Tamaño del icono» + valor visible `output` «22 %» (`tabular-nums`; espacio fino/duro antes de %).
   - Slider: `min={12} max={30} step={1}` en porcentaje (el diseño guarda `value/100`). El thumb lleva `aria-labelledby="qr-icono-tamano-label"` y `aria-valuetext="22 %"` (el `Slider` de shadcn no reenvía props al thumb: añadir una prop `thumbProps` o pasar `aria-valuetext` al `SliderPrimitive.Thumb` en el componente).
   - Bajo el slider, escala `text-xs text-muted-foreground` con tres marcas: «12 %» (izquierda), «25 %: recomendado como máximo» (en su posición, 72 % del ancho) y «30 %» (derecha). La marca de 25 % `aria-hidden`; la recomendación también va en el aviso `icon_too_large`.
5. Valores ocultos (preset, tamaño) se conservan al cambiar de tipo.

### 3.5 Avisos de legibilidad

Fuente: `assessQrLegibility(design, { hasLogo: business.logo_path !== null })`, calculado en cada render (puro y barato). Números en formato español: `Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 })` → «3,4:1», «28 %».

**Dónde:** (a) mensaje contextual junto al control que lo provoca; (b) resumen junto a la vista previa (columna de escritorio, tira móvil y diálogo «Ampliar»).

(a) Mensajes contextuales — shadcn `Alert` con `role={undefined}` (Alert pone `role="alert"` por defecto; aquí NO deben ser live, ver §3.6), `variant="destructive"` para error y `"warning"` para aviso, icono `CircleAlertIcon` / `TriangleAlertIcon`:

| Código | Severidad | Dónde | Título (`AlertTitle`) | Texto (`AlertDescription`) |
|---|---|---|---|---|
| `low_contrast` | error | Colores (`#qr-colores-aviso`) | «El QR no se podrá leer» | «El contraste entre los módulos y el fondo es de {x}:1 y el mínimo es 2:1. Elige colores más distintos para poder guardar.» |
| `contrast_below_recommended` | aviso | Colores | «Contraste justo» | «El contraste es de {x}:1. Algunos móviles pueden tardar en leerlo o fallar con poca luz. Recomendamos 4:1 o más, por ejemplo módulos oscuros sobre fondo claro.» |
| `inverted` | aviso | Colores | «QR invertido» | «Los módulos son más claros que el fondo. Algunos lectores de QR no leen códigos invertidos: pruébalo con varios móviles antes de imprimir.» |
| `icon_too_large` | aviso | Bajo el slider | «Icono grande» | «Con el icono al {n} %, a algunos móviles les puede costar leer el QR. Recomendamos 25 % o menos y probarlo antes de imprimir.» |
| `logo_missing` | aviso | Bajo «Tipo de icono» | «Tu local no tiene logo» | admin: «El QR se muestra sin icono hasta que subas un logo en Diseño, o elige otro tipo de icono.» (+ enlace «Ir a Diseño» → `/panel/diseno`). staff: «El QR se muestra sin icono hasta que el administrador suba un logo en Diseño. También puedes elegir otro tipo de icono.» |

(b) Resumen junto a la vista previa — `Badge` + texto:

| `level` | Badge | Texto al lado (`text-sm text-muted-foreground`) |
|---|---|---|
| `ok` | `variant="success"` + `CircleCheckIcon` «Se lee bien» | «Contraste {x}:1» |
| `warning` | `variant="warning"` + `TriangleAlertIcon` «1 aviso» / «{n} avisos» | «Contraste {x}:1» |
| `error` | `variant="destructive"` + `CircleAlertIcon` «No se puede guardar» | «Contraste {x}:1 (mínimo 2:1)» |

En escritorio, debajo del badge, lista compacta (`ul.text-sm`, un `li` por aviso con su icono y solo el título de la tabla (a)), para que se vean todos sin buscar. En la tira móvil solo el badge (el detalle está junto a los controles y en «Ampliar»).

### 3.6 Anuncio a lectores de pantalla

- Una sola región en el editor (fuera de los bloques duplicados): `<p id="qr-legibilidad-live" className="sr-only" aria-live="polite" aria-atomic="true">`.
- Se actualiza solo cuando cambia el **conjunto de códigos** de `issues` (no el valor de contraste ni el tamaño), con un retardo de 700 ms desde el último cambio (arrastrar el selector de color o el slider no debe hablar a cada paso). No se anuncia nada en la carga inicial.
- Textos:
  - Pasa a `ok`: «El QR se lee bien.»
  - `error`: «No se puede guardar: contraste demasiado bajo.»
  - `warning`: «Aviso: {lista}.» con los fragmentos unidos por comas: `contrast_below_recommended` «contraste por debajo de lo recomendado», `inverted` «QR invertido», `icon_too_large` «icono demasiado grande», `logo_missing` «el local no tiene logo».
- Los `Alert` contextuales y los badges no tienen rol live (evita anuncios dobles). El error de guardado de la API sí usa `StatusAlert tone="error"` (`role="alert"`).

### 3.7 Restablecer diseño

- Al final de los controles: `Button variant="outline"` con `RotateCcwIcon` «Restablecer diseño» + `FieldDescription` «Vuelve al QR negro sobre blanco, sin título y con el símbolo de Cartela.» (rediseño v4: el diseño por defecto lleva el símbolo de Cartela en el centro)
- **Sin confirmación** (principio «deshacer antes que confirmar»: no se pierde nada hasta guardar). Al pulsar: el estado pasa a `DEFAULT_QR_DESIGN` y `toast("Diseño restablecido. Guárdalo para aplicarlo.", { action: { label: "Deshacer", onClick: <vuelve al diseño anterior> } })`.
- `aria-disabled="true"` (y sin efecto) si el diseño en edición ya es el por defecto.

---

## 4. Guardar, descartar y cambios sin guardar

### 4.1 Estado

`dirty = !isEqual(design, savedDesign)` (comparar campo a campo, con el título ya recortado). Texto de estado (`text-sm`, con icono `size-4` `aria-hidden`):

| Situación | Texto | Icono |
|---|---|---|
| Guardando | «Guardando…» | `Spinner` |
| `dirty` | «Cambios sin guardar» | `CircleDotIcon` `text-warning` |
| Limpio y `updated_at` ≠ null | «Diseño guardado» | `CircleCheckIcon` `text-muted-foreground` |
| Limpio y `updated_at` = null | «Diseño por defecto» | ninguno |

El texto de estado no es live (los cambios se anuncian con el toast de guardado).

### 4.2 Botones

- **Guardar diseño** (`variant` por defecto). Llama a la server action (`ActionResult` + `mapApiError`), sin `revalidateMenu`.
  - Cuando no se puede guardar se usa `aria-disabled="true"` (no `disabled`: sigue siendo enfocable y anuncia el motivo) + `opacity-50 cursor-not-allowed` + `onClick` sin efecto, y `aria-describedby="qr-guardar-motivo"`. Motivo (`p#qr-guardar-motivo text-sm`, visible bajo los botones en escritorio y encima de los botones en la `SaveBar`; `sr-only` en el caso «sin cambios»):
    - `low_contrast`: «Para guardar, aumenta el contraste entre los colores.» (`text-destructive`)
    - Título vacío: «Para guardar, escribe el título o elige «Sin título».» (`text-destructive`)
    - Sin cambios: «No hay cambios que guardar.»
  - Guardando: `aria-busy`, `Spinner` + «Guardando…», `aria-disabled`.
  - Éxito: `toast.success("Diseño del QR guardado.")`; `savedDesign` y el estado pasan a lo que devuelve la API (normalizado: hex en mayúsculas, título recortado).
  - Error: `toast.error(mensaje)` (en móvil el error en línea puede quedar fuera de pantalla) + errores por campo: `invalid_color` bajo el hex correspondiente, `invalid_qr_title` bajo el título, `qr_low_contrast` como el aviso `low_contrast`; error general con `StatusAlert tone="error"` encima de los botones (columna de escritorio) o al final de los controles (< `lg`). Error de red: `NETWORK_ERROR`.
- **Descartar cambios** (`variant="outline"`; en la `SaveBar` móvil el texto visible es «Descartar» + `sr-only` « cambios»): vuelve a `savedDesign`. Sin confirmación; `toast("Cambios descartados.", { action: { label: "Deshacer", … } })`. `aria-disabled` si no hay cambios.
- Orden en DOM y de tabulación: Descartar, Guardar. En escritorio, alineados a la derecha (`flex justify-end gap-2`); Guardar ocupa el lado derecho.

### 4.3 Salir con cambios sin guardar

Con `dirty`, listener de `beforeunload` (como `EditorTopBar`): avisa al cerrar, recargar o salir del dominio. La navegación interna (barra lateral, cambio de local) no se intercepta, igual que en el resto del panel; no se añade un sistema de bloqueo de rutas.

---

## 5. Card «Descargar el QR» (`plantilla=solo-qr`)

### 5.1 Contenido

- `h2#qr-descargas` «Descargar el QR». `CardDescription`: «Solo el código, con tu diseño guardado. Para documentos, imprenta o tu diseñador.»
- Botones (`<a download>` nativos con `buttonVariants`, como hoy), `flex flex-col gap-2 sm:flex-row sm:flex-wrap`, a ancho completo en móvil:

| Botón | Texto visible | `href` | Fichero |
|---|---|---|---|
| Principal | `DownloadIcon` «Descargar PNG» + `span.font-normal.opacity-80` «(2048 px)» | `/panel/qr/descargar?formato=png` | `qr-carta-{slug}.png` |
| `outline` | «Descargar SVG» + `span.text-muted-foreground` «(vectorial)» | `?formato=svg` | `qr-carta-{slug}.svg` |
| `outline` | «Descargar PDF» + «(10 cm de ancho)» | `?formato=pdf` | `qr-carta-{slug}.pdf` |

- Ayuda bajo los botones (`text-sm text-muted-foreground`): «PNG: imagen de 2048 px de ancho para documentos, mensajes o redes. SVG y PDF: vectoriales, para imprenta; se amplían sin perder calidad. Antes de imprimir muchas copias, prueba el QR con un par de móviles.»
- PDF de `solo-qr`: página del tamaño del bloque QR (zona de silencio y título incluidos) con 100 mm de ancho y el alto proporcional; sin márgenes extra.

### 5.2 Con cambios sin guardar

Arriba de los botones, shadcn `Alert` (variante `default`, `role={undefined}` para no anunciarlo mientras se edita en otra parte) con `InfoIcon`:
- Título: «Guarda el diseño para descargarlo»
- Texto: «Las descargas y las plantillas usan el último diseño guardado y tienes cambios sin guardar.»
- Acciones: «Guardar diseño» (mismo handler y mismas reglas de bloqueo que §4.2) y «Descartar cambios» (`outline`).
- Los tres botones de descarga se pintan como `Button disabled` (un `<a>` no se puede deshabilitar). También mientras se guarda.

El mismo `Alert` y el mismo bloqueo se aplican al botón de descarga de Plantillas (§6.3).

### 5.3 Por qué deshabilitar y no «Guardar y descargar»

1. Guardar cambia el QR que imprimen todos los del local (admin y staff): debe ser una decisión explícita, no un efecto secundario de descargar.
2. Si el guardado falla (contraste, título, red), un botón combinado mezcla dos errores en una acción.
3. La descarga es un `<a download>` nativo; lanzarla tras un `await` pierde el gesto del usuario y en Safari iOS puede bloquearse o abrir el fichero en vez de descargarlo.
4. Con el aviso, la acción para desbloquear (Guardar o Descartar) está al lado: son dos toques, igual que el botón combinado, sin ambigüedad sobre qué se descarga.

---

## 6. Card «Plantillas para imprimir»

### 6.1 Estructura

- `h2#qr-plantillas` «Plantillas para imprimir». `CardDescription`: «PDF listos para imprimir con tu logo, el nombre del local y tu QR.»
- `RadioGroup` con `aria-labelledby` a `p#qr-plantilla-titulo` «Elige una plantilla» (`text-sm font-medium`). Rejilla `grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5`. Valor por defecto: `cartel-a4` (estado local, no se guarda).
- Cada opción (radio-card vertical; mismo patrón que `template-picker.tsx`):
  - Bandeja `aspect-[3/4] rounded-md bg-muted p-2 flex items-center justify-center`, con la **miniatura** (`aria-hidden`) centrada en `object-contain`.
  - Si está elegida: `Badge` «Elegida» con `CheckIcon` en la esquina superior izquierda de la bandeja + `border-primary bg-accent` en la card.
  - Debajo: punto del radio + nombre (`text-sm font-medium`) + descripción (`text-sm text-muted-foreground`).
- Bajo la rejilla, para la plantilla elegida (`aria-live` no; cambia por acción del usuario): consejo de impresión (§6.2, columna «Consejo») en `p.text-sm.text-muted-foreground` con `PrinterIcon`, y el botón (§6.3).

### 6.2 Catálogo (texto para `lib/qr-design/posters.ts`)

| id | Nombre | Descripción (1 línea) | Página | Consejo bajo la galería |
|---|---|---|---|---|
| `cartel-a4` | Cartel A4 | Para la puerta, el escaparate o la barra. | A4 vertical | «Imprime a tamaño real (100 %), sin «Ajustar a la página».» |
| `cartel-a5` | Cartel A5 | Media hoja, para la barra o la pared. | A5 vertical | «Página A5 (14,8 × 21 cm). En una impresora con A4, elige «Tamaño real» y recorta.» |
| `tarjeta-mesa` | Tarjeta de mesa | Tamaño A6, para un portamenús de mesa. | A6 vertical | «Página A6 (10,5 × 14,8 cm). En una impresora con A4, elige «Tamaño real» y recorta.» |
| `tarjeta-plegable` | Tarjeta plegable | Se dobla por la mitad y se lee desde los dos lados. | A4 apaisado | «Imprime al 100 % y dobla por la mitad a lo largo: queda de pie y se lee por los dos lados.» |
| `pegatinas` | Pegatinas | 6 pegatinas de 8 × 8 cm en una hoja A4. | A4 vertical | «Imprime al 100 % en papel adhesivo A4 y recorta por las líneas grises.» |

### 6.3 Descarga

- `<a download href="/panel/qr/descargar?formato=pdf&plantilla={id}">` con `buttonVariants()` y `DownloadIcon`: «Descargar {Nombre} (PDF)», p. ej. «Descargar Cartel A4 (PDF)». A ancho completo en móvil, `sm:self-start`.
- Fichero: `qr-{id}-{slug}.pdf`.
- Con cambios sin guardar: `Button disabled` + el mismo `Alert` de §5.2 encima del botón (no encima de la galería: la galería sigue usable para comparar).

### 6.4 Miniaturas

- Se dibujan como un SVG con `viewBox` en mm (`0 0 {ancho} {alto}` de la página) a partir del **mismo layout** de `posters.ts` que usa el PDF, con el nombre real, el logo y el QR del diseño **en edición** (lo que verás al guardar). Usar `useDeferredValue(design)` para que arrastrar el slider no recalcule las cinco en cada paso; el SVG del QR se calcula una vez y se reutiliza.
- **La hoja siempre blanca**, también en tema oscuro: `<rect fill="white">` de la página + texto negro (excepción ya documentada para el QR imprimible). La bandeja usa `bg-muted`, la hoja lleva `shadow-sm` y un borde de 0,3 mm en gris medio dibujado en el SVG para que el contorno se vea en claro (blanco sobre gris claro) y en oscuro. No se atenúa ni se invierte en tema oscuro: es papel.
- `tarjeta-plegable`: en la miniatura se dibuja la línea de pliegue discontinua a todo lo ancho (solo en la miniatura, para explicar el doblez) y la cara superior girada 180°.
- `pegatinas`: se ven las 6 pegatinas con sus guías.

### 6.5 Maquetas (mm)

Común a todas:
- Página blanca; texto negro `#000000`. Tipografía Geist (la del panel): Bold para el nombre, SemiBold para «Carta · Menu · Karta», Regular para la dirección; Geist Mono para la dirección si está disponible. Nota para el desarrollador: incrustar una TTF en `pdf-lib` requiere `@pdf-lib/fontkit` (dependencia nueva, la decide el lead). Alternativa sin dependencia: Helvetica estándar de pdf-lib (WinAnsi: cubre castellano, catalán, gallego y euskera salvo `ŀ`; sustituir caracteres no soportados).
- Columna centrada; los elementos se apilan con los huecos indicados y **el grupo se centra en vertical** en el área útil.
- **Logo**: se encaja (contain) en la caja indicada, centrado. Sin logo: se omite el logo y su hueco. Nota: `pdf-lib` solo incrusta PNG y JPEG; el logo WebP hay que convertirlo antes (misma vía que el PNG).
- **Nombre del local** (hasta 80 caracteres): máximo 2 líneas centradas; si no cabe al tamaño base, se reduce en pasos de 1 pt hasta el mínimo; si aún no cabe, se corta con «…».
- **«Carta · Menu · Karta»**: texto fijo, espaciado de letras 0,04 em.
- **Bloque QR** = SVG de `renderQrSvg` (zona de silencio y título del diseño incluidos; el título va dentro del bloque). Se encaja (contain) en la caja indicada, centrado en horizontal: con título, el símbolo sale algo más pequeño.
- **Dirección corta** = URL de la carta sin `https://` (`shortMenuUrl`, p. ej. `cartela.app/c/bar-pepe`); una línea; se reduce hasta el mínimo y, si aún no cabe, se parte en 2 líneas por la última `/`.
- `pt` = puntos tipográficos (1 pt = 0,353 mm).

#### `cartel-a4` — 210 × 297 mm vertical

| Elemento | Caja / tamaño | Hueco antes |
|---|---|---|
| Márgenes | 20 mm por los 4 lados → área útil 170 × 257 | — |
| Logo | 60 × 30 mm máx. | — |
| Nombre | 28 pt (mín. 20 pt), ancho 170 | 8 mm |
| Carta · Menu · Karta | 16 pt | 4 mm |
| Bloque QR | caja 120 × 140 mm (sin título: 120 × 120) | 10 mm |
| Dirección | 11 pt (mín. 9 pt) | 8 mm |

Alto aproximado del grupo con todo: ≈ 225 mm (cabe en 257).

#### `cartel-a5` — 148 × 210 mm vertical

| Elemento | Caja / tamaño | Hueco antes |
|---|---|---|
| Márgenes | 14 mm → área útil 120 × 182 | — |
| Logo | 44 × 22 mm máx. | — |
| Nombre | 20 pt (mín. 15 pt), ancho 120 | 6 mm |
| Carta · Menu · Karta | 12 pt | 3 mm |
| Bloque QR | caja 90 × 104 mm (sin título: 90 × 90) | 7 mm |
| Dirección | 9 pt (mín. 7 pt) | 6 mm |

#### `tarjeta-mesa` — 105 × 148 mm (A6) vertical

| Elemento | Caja / tamaño | Hueco antes |
|---|---|---|
| Márgenes | 8 mm → área útil 89 × 132 | — |
| Logo | 30 × 15 mm máx. | — |
| Nombre | 14 pt (mín. 11 pt), ancho 89 | 4 mm |
| Carta · Menu · Karta | 9 pt | 2 mm |
| Bloque QR | caja 64 × 74 mm (sin título: 64 × 64) | 5 mm |
| Dirección | 7 pt (mín. 6 pt) | 4 mm |

#### `tarjeta-plegable` — 297 × 210 mm (A4 apaisado), pliegue horizontal en y = 105

```
 y=0   ┌─────────────────────────────────────────────────────────┐
       │  (cara superior: misma maqueta girada 180° sobre su centro) │
 y=105 ├ ─ marca ─                                     ─ marca ─ ┤  ← pliegue
       │  [logo]                                    ┌─────────┐ │
       │  Nombre del local                          │   QR    │ │
       │  Carta · Menu · Karta                      │         │ │
       │  cartela.app/c/bar-pepe                    └─────────┘ │
 y=210 └─────────────────────────────────────────────────────────┘
```

- Dos caras de 297 × 105 mm con el **mismo contenido**. Cara inferior (y 105–210) en orientación normal; cara superior (y 0–105) girada 180° alrededor del centro de su cara, para que, doblada en forma de tienda, se lea derecha desde los dos lados.
- Por cara: margen exterior 15 mm (izquierda, derecha y borde de la hoja) y 12 mm desde el pliegue. Área útil cara inferior: x 15–282, y 117–195 (267 × 78).
- Bloque QR a la derecha: caja 75 × 78 mm, alineada a la derecha del área útil (x 207–282), centrada en vertical.
- Columna de texto a la izquierda: x 15–192 (177 mm), alineada a la izquierda, centrada en vertical como grupo:
  - Logo: 50 × 20 mm máx. (alineado a la izquierda).
  - Nombre: 22 pt (mín. 16 pt), 2 líneas máx., hueco 5 mm.
  - «Carta · Menu · Karta»: 13 pt, hueco 3 mm.
  - Dirección: 9 pt, hueco 6 mm.
- Marcas de pliegue: dos segmentos de 5 mm en y = 105, en x 0–5 y x 292–297, trazo 0,3 pt gris medio. No hay línea de pliegue a todo lo ancho en el PDF (quedaría visible en el borde de la tarjeta).

#### `pegatinas` — 210 × 297 mm vertical, 6 pegatinas de 80 × 80 mm

- Rejilla de 2 columnas × 3 filas, separación 10 mm en los dos ejes. Ancho del conjunto 170 mm → margen lateral 20 mm. Alto 260 mm → margen superior e inferior 18,5 mm.
  - Columnas: x 20–100 y 110–190. Filas: y 18,5–98,5 · 108,5–188,5 · 198,5–278,5.
- Guía de corte: contorno de cada cuadrado de 80 × 80, trazo continuo 0,3 pt gris claro (≈ 70 % de blanco), esquinas rectas.
- Contenido de cada pegatina (relleno interior 4 mm → 72 × 72), centrado en vertical:
  - Nombre: 9 pt Bold, **1 línea**, mín. 7 pt, si no cabe «…».
  - Bloque QR: caja 58 × 58 mm (con título el símbolo sale más pequeño), hueco 2 mm.
  - «Carta · Menu · Karta»: 7,5 pt SemiBold, hueco 2 mm.
  - Sin logo ni dirección (no caben con un QR legible).

---

## 7. Accesibilidad

### 7.1 Nombres accesibles

| Elemento | Nombre / técnica |
|---|---|
| Cards | `role="region"` + `aria-labelledby` al `h2` («Dirección de la carta», «Diseño del QR», «Descargar el QR», «Plantillas para imprimir») |
| Grupos del editor | `FieldSet` + `FieldLegend`: «Colores», «Forma», «Título», «Icono central» |
| Selectores de color | `FieldSet` anidado con legend «Color de los módulos» / «Color del fondo»; muestras: `radiogroup` con `aria-label` «Colores sugeridos para los módulos» / «…para el fondo», cada muestra `aria-label` con su nombre |
| Radios de forma, título, icono | `RadioGroup` con `aria-labelledby`: `qr-forma-modulos` «Módulos», `qr-forma-marco` «Marco de los ojos», `qr-forma-centro` «Centro de los ojos», `qr-titulo-posicion` «Posición», `qr-icono-tipo` «Tipo de icono», `qr-icono-preset` «Elige un icono», `qr-plantilla-titulo` «Elige una plantilla» |
| Slider | thumb con `aria-labelledby="qr-icono-tamano-label"` y `aria-valuetext="{n} %"` |
| Sugerencias de título | `role="group"` + `aria-labelledby="qr-titulo-sugerencias"` |
| Vista previa | `role="img"` + `aria-label` + `aria-describedby="qr-preview-desc"` (§2.3) |
| Miniaturas de plantillas | `aria-hidden`; el nombre y la descripción del radio bastan |
| Logo en «Logo del local» | `alt=""` (decorativo: el texto de la opción ya lo dice) |

### 7.2 Textos `sr-only`

- «Ver carta» → « (se abre en una pestaña nueva)».
- «Ampliar» → « vista previa».
- «Descartar» (barra móvil) → « cambios».
- `#qr-preview-desc` (descripción del diseño) y `#qr-legibilidad-live` (§3.6).
- Motivo de Guardar bloqueado «No hay cambios que guardar.» (los otros motivos son visibles).

### 7.3 Orden de tabulación (DOM)

1. Saltar al contenido → contenido: enlace del aviso de no publicada (si lo hay).
2. Dirección: input, «Copiar enlace», «Ver carta».
3. Editor (< `lg`): «Ampliar» de la tira → controles → «Restablecer diseño» → barra: Descartar, Guardar.
   Editor (`lg+`): controles → «Restablecer diseño» → columna de vista previa: Descartar, Guardar. La columna va **después** de los controles en el DOM.
4. Descargas: (si `dirty`, Guardar diseño y Descartar del aviso) → PNG, SVG, PDF.
5. Plantillas: rejilla de radios (un solo tab stop, flechas para moverse) → «Descargar {Nombre} (PDF)».

Dentro de cada `RadioGroup`, flechas (comportamiento de Radix). Las opciones deshabilitadas («Logo del local» sin logo) se saltan; su explicación sigue visible como texto.

### 7.4 Otros

- Objetivos ≥ 44 px por debajo de `md` en todo: muestras (44), radio-cards (`min-h-11`), botones de sugerencia (`h-11 md:h-8`), thumb del slider (área de 44), enlaces de texto con `min-h-11 inline-flex items-center` en móvil.
- Foco visible con el anillo opaco del proyecto en radio-cards (vía el item o `has-[:focus-visible]`), muestras y miniaturas.
- Nada se comunica solo por color: seleccionado = punto del radio o `CheckIcon` + borde; avisos = icono + título + texto; badge con texto.
- Contraste de la UI: tokens del proyecto (§3.3 de `sistema-visual.md`). Los colores del QR son datos del local y no forman parte de la UI; la bandeja `bg-muted` garantiza que se distinga el borde del QR en los dos temas.
- `prefers-reduced-motion`: sin animaciones propias (el QR cambia sin transiciones).
- Zoom al 200 %: la tira móvil mantiene 96 px de QR; si el texto de la derecha no cabe, se parte en líneas (`min-w-0`, sin `truncate` en los avisos).

---

## 8. Componentes y ficheros

| Qué | Dónde | Notas |
|---|---|---|
| Página | `app/panel/qr/page.tsx` | Server: negocio, diseño (`QrDesignResponse`), `isAdmin`, URL pública, URL del logo. |
| Carga | `app/panel/qr/loading.tsx` | Nuevo, con `Skeleton`. |
| Editor + descargas + plantillas | `components/qr/qr-editor.tsx` (+ subcomponentes en `components/qr/`: `qr-preview.tsx`, `qr-legibility.tsx`, `qr-shape-options.tsx`, `qr-icon-options.tsx`, `qr-downloads.tsx`, `qr-poster-gallery.tsx`) | Cliente. |
| Selector de color | `components/forms/color-picker.tsx` (movido desde `settings/`) | Generalizado (§3.1); Ajustes/Diseño lo siguen usando. |
| Barra de guardar | `SaveBar` de `components/menu-editor/editor-top-bar.tsx` | Reutilizar tal cual con `lg:hidden`. |
| shadcn a añadir | `slider` | Único componente nuevo. Ya existen: `radio-group`, `dialog`, `badge`, `alert`, `field`, `input`, `button`, `card`, `separator`, `skeleton`, `spinner`. |
| Eliminar | `components/qr/qr-print.tsx`, `components/qr/qr-sheet.tsx` | Sustituidos por los PDF (spec §2, «Plantillas»). |
| Textos de error | `lib/errors.ts` | `invalid_qr_design`: «El diseño del QR no es válido. Recarga la página e inténtalo de nuevo.» · `invalid_qr_title`: «Escribe el título (hasta 40 caracteres) o elige «Sin título».» · `qr_low_contrast`: «El contraste entre los colores del QR es demasiado bajo para que se pueda leer.» |

### Nota abierta (no bloquea)

`cartel-a5` y `tarjeta-mesa` generan páginas A5 y A6 (spec cerrada). Muchos locales solo tienen impresora A4: si en pruebas cuesta imprimirlas, una versión futura podría ofrecer «4 tarjetas por A4» con guías de corte, como las pegatinas.
