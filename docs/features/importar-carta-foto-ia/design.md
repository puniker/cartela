# Diseño · importar-carta-foto-ia

## Objetivo de la experiencia
Que el admin pase de la carta en papel a una carta cargada sin teclear cada plato. Son 4 acciones: elegir fotos y pulsar «Leer carta», revisar lo que propone la IA, pulsar «Importar» y **confirmar de forma explícita que se borrará la carta actual**. La importación **sustituye** siempre la carta (no hay fusión ni modo «añadir»). Hasta la confirmación final no se guarda ni se borra nada, y cancelar en cualquier paso descarta todo. Los alérgenos sugeridos por la IA se marcan con claridad (indicador de IA en el propio botón) y se avisa de que hay que revisarlos.

## Recorrido
1. `/panel/carta` (con categorías o carta vacía). El admin pulsa «Importar desde foto». Staff no ve el botón.
2. Se abre el diálogo, paso 1 «Subir fotos»: aviso de privacidad, elige de 1 a 6 fotos, miniaturas con opción de quitarlas. Pulsa «Leer carta».
3. Paso 2 «Leyendo»: las fotos se reducen en el navegador y se envían. Espera hasta un minuto, con «Cancelar».
4. Paso 3 «Revisión»: elige o corrige el idioma, edita categorías (el nombre, en la propia cabecera de cada categoría), platos, precios y alérgenos, borra o añade filas. Pulsa «Importar {m} platos».
5. Paso 4 «Confirmar sustitución» (siempre, también con la carta vacía): «Se borrará toda tu carta actual (N categorías y M platos)…». Pulsa «Borrar mi carta e importar» o «Cancelar» (vuelve a la revisión con todo intacto).
6. Paso 5 «Resultado»: el diálogo se cierra, sale un toast con el resumen y la Carta se refresca. No hay pantalla de resultado: el resultado es el toast.
7. Errores (proveedor, nada encontrado, límites): se muestran dentro del diálogo, sin salir de él, y se puede reintentar. Todo ocurre en `/panel/carta`; el diálogo no cambia la URL.

## Pantallas

### A. Botón de entrada (`/panel/carta`, `components/menu-editor/menu-editor.tsx`)
- **Visibilidad:** solo admin. La página ya conoce el rol (`requireCurrentBusiness`) y pasa a `MenuEditor` la prop booleana `canImport`. Con staff no se renderiza nada, ni deshabilitado.
- **Escritorio y tablet (≥ 768 px):** en las `actions` del `PageHeader`, antes de «Ver carta como cliente»: `Button variant="secondary"` (48 px) con `CameraIcon` (lucide, `aria-hidden`) y el texto «Importar desde foto».
- **Móvil (< 768 px):** el encabezado ya lleva lupa y ordenar; se añade `Button variant="neutral" size="icon"` (44 px) con `aria-label="Importar desde foto"` y `CameraIcon`, junto a los otros. No se toca el botón flotante «Añadir plato».
- **Carta vacía (`EmptyMenu`):** segunda acción bajo «Crear la primera categoría»: `Button variant="secondary"` con `CameraIcon` y «Importar desde foto» (solo admin; `EmptyMenu` recibe `onImport?` y, si falta, no se muestra). `EmptyState actions` pasa a un contenedor `flex flex-col sm:flex-row gap-3`. La cabecera también muestra el botón con la carta vacía.

### B. Diálogo «Importar desde foto»
- **Ruta:** sin ruta propia; estado local en `MenuEditor` (`importOpen`), como `CategoryDialog`.
- **Componentes nuevos** (en `components/menu-editor/`, no en `ui/`): `import-dialog.tsx` (envoltorio con `Dialog` y `useReturnFocus(open)`), `import-upload-step.tsx`, `import-review-step.tsx`, `import-review-allergens.tsx` (con su propia fila de botones de icono; ver «Alérgenos de la revisión»). La reducción de imagen va en `lib/menu-editor/import-images.ts` (sin diseño).
- **Reutilizados:** `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription` (`components/ui/dialog.tsx`); `Button`, `Spinner`, `Input`, `Label`; `StatusAlert` (`common/status-alert.tsx`); `TextField`, `TextAreaField`, `SelectField` (`forms/fields.tsx`); `AllergenIcon` (`allergens/allergen-icon.tsx`); `Tooltip`, `TooltipTrigger`, `TooltipContent` (`ui/tooltip.tsx`, ya existe); `EmptyState` (`common/empty-state.tsx`); `ConfirmDialog` (`common/confirm-dialog.tsx`, para descartar y para la sustitución). Precio: parseo de `price-field.tsx`/`lib/menu-editor/dish-form` solo con `Input` + sufijo «€» (sin categoría ni «Según mercado»). `AllergenSelector` **no se usa en la revisión** (sigue intacto para el formulario de plato); no hay `Badge` de texto «Sugerido por la IA»: el indicador es un pequeño icono (`SparklesIcon`, lucide) superpuesto al botón.
- **Cambio menor en `forms/fields.tsx`:** se exporta `FieldErrorText` (hoy interna; icono de aviso + texto `text-[13px] font-semibold text-destructive`) para pintar el error del nombre de la categoría en la cabecera con el mismo aspecto que el resto de campos. No cambia su comportamiento.
- **Añadir de shadcn:** `progress` (`pnpm dlx shadcn@latest add progress`), con tokens: carril `bg-primary-soft`, barra `bg-primary`, 8 px de alto.
- **Tamaño:** `DialogContent` con `sm:max-w-[560px]` en los pasos 1 y 2 y `sm:max-w-[720px]` en el 3. En móvil el paso 3 va a pantalla completa.
- **Scroll del paso 3:** el diálogo tiene tres zonas verticales: cabecera fija, **lista con su propio scroll** y barra de acciones fija. Para que funcione, **toda la cadena de contenedores desde `DialogContent` hasta la lista debe ser flex en columna con `min-h-0`**; si algún eslabón es `grid` o no tiene `min-h-0`, crece con su contenido y el scroll no aparece.
  - `DialogContent` (paso 3), sustituyendo el `grid` por defecto: `flex flex-col gap-0 overflow-hidden p-0 sm:p-0 sm:max-w-[720px]`.
    - Escritorio y tablet (≥ 640 px): `sm:h-auto sm:max-h-[calc(100dvh-2rem)]`.
    - Móvil (< 640 px): pantalla completa, `max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none`.
    - Las clases de paso 3 se aplican en el mismo render en que se monta la revisión (no tras un efecto) para que no haya un frame con `grid`.
  - Contenedor raíz de `ImportFlow` y de `ImportReviewStep`: `flex min-h-0 flex-1 flex-col`.
  - **Cabecera fija** (`shrink-0`): título y descripción (`px-6 pt-6 pr-14 sm:px-7 sm:pt-7`). Los avisos, el idioma y la nota de precios van al principio de la lista con scroll (así la cabecera nunca ocupa demasiado en móvil bajo o con el teclado abierto).
  - **Lista** (avisos, idioma, categorías y platos, «Añadir categoría», estado vacío): `min-h-0 flex-1 overflow-y-auto overscroll-contain`, con contenido `px-6 py-5 sm:px-7` y `gap-5`. Es el único elemento que hace scroll. El `fieldset disabled` de «guardando» envuelve el contenido **sin** ser el contenedor de scroll (`min-w-0 border-0 p-0`; el scroll lo da el `div` padre).
  - **Barra de acciones fija** (`shrink-0 border-t bg-card px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7`): error de importación/validación (`StatusAlert`) y botones «Cancelar» / «Importar {m} platos».
  - La X de `DialogContent` se mantiene sobre la cabecera fija; la cabecera deja `pr-14`.
  - Al enfocar un campo con error o al pulsar «Añadir plato», el elemento se desplaza a la vista dentro de la lista (`scrollIntoView({ block: "nearest" })`).
  - Pasos 1 y 2: mismo patrón de cabecera/cuerpo/acciones; si en móvil bajo no cabe, el cuerpo hace scroll (`DialogContent` con `max-h-[calc(100dvh-2rem)] flex flex-col` y cuerpo `min-h-0 overflow-y-auto`).
- **Estado:** `step: "subir" | "leyendo" | "revisar"` + `confirmOpen: boolean` (la confirmación es un `ConfirmDialog` controlado encima del paso 3). Al cerrar el diálogo se descarta todo sin llamar a la API.

#### Paso 1 · Subir fotos
```
Importar desde foto                         [X]
Haz una foto a tu carta en papel y la IA propondrá…

[ℹ Tus fotos se envían a un servicio de IA ...]

┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐
│  (cámara) Elegir fotos     │
│  Hasta 6 fotos. PNG, JPG o WebP. │
└ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘
Fotos elegidas: 2 de 6
[miniatura ×] [miniatura ×] [ + ]   (3 col móvil, 4 col ≥ 640 px)

[error inline si lo hay]
[Cancelar]                    [Leer carta]
```
- **Textos:**
  - Título «Importar desde foto». Descripción: «Haz una foto a tu carta en papel y la IA propondrá categorías, platos, precios y alérgenos. Tú lo revisas todo antes de guardar nada.»
  - Aviso (`StatusAlert tone="info"`, título «Tus fotos se envían a un servicio de IA»): «Las fotos se envían a un proveedor de inteligencia artificial para leer el texto de la carta. No las guardamos: se descartan en cuanto termina la lectura.»
  - Zona de selección: `label` del `<input type="file" accept="image/png,image/jpeg,image/webp" multiple>` (sin `capture`), borde discontinuo `border-border-strong`, ≥ 44 px; botón visual `Button variant="secondary"` «Elegir fotos» con `ImagePlusIcon`. Ayuda: «Hasta 6 fotos. PNG, JPG o WebP.» (con `md:` añade «Puedes arrastrarlas aquí.»; en escritorio acepta arrastrar y soltar).
  - Contador (`aria-live="polite"`): «Fotos elegidas: 2 de 6».
  - Miniatura 1:1 `object-cover rounded-md border`, `alt="Foto 1 de la carta"`; botón quitar `size-11` con `XIcon`, fondo `bg-card` y borde, `aria-label="Quitar la foto 1"`.
  - Con 6 fotos: se oculta «+», «Elegir fotos» pasa a `disabled` y la ayuda dice «Has llegado al máximo de 6 fotos.»
  - Botones: «Cancelar» (`secondary`, cierra) y «Leer carta» (`default`, `disabled` sin fotos); en móvil apilados (`flex-col-reverse`).
- **Estados:** vacío (sin miniaturas ni contador, «Leer carta» desactivado); fichero que el navegador no decodifica: error inline «No hemos podido abrir «{nombre}». Prueba con otra foto en formato PNG, JPG o WebP.» (no se añade); más de 6 al elegir: `StatusAlert tone="warning"` «Solo caben 6 fotos. Hemos dejado las primeras.»; error al volver del paso 2: `StatusAlert tone="error"` sobre los botones y las fotos se conservan.

#### Paso 2 · Leyendo
```
Leyendo tu carta…                           [X]
[spinner] Esto puede tardar hasta un minuto. No cierres esta ventana.
[=======>                 ]
Preparando las fotos… (2 de 3) / Leyendo la carta con IA…
[Cancelar]                       [⏳ Leyendo… (desactivado)]
```
- Textos: título «Leyendo tu carta…»; «Esto puede tardar hasta un minuto. No cierres esta ventana.»; estado «Preparando las fotos… (2 de 3)» (barra determinada por fotos reducidas) y luego «Leyendo la carta con IA…» (barra indeterminada con animación solo en `motion-safe:`; con `prefers-reduced-motion`, llena al 100 %).
- Botón principal visible pero `disabled`, con `Spinner` y «Leyendo…», `aria-busy`. «Cancelar» activo.
- Cancelar: aborta la espera en el cliente (no se ha escrito nada, sin confirmación), vuelve al paso 1 con las fotos y toast neutro «Lectura cancelada.»; la respuesta tardía se ignora. X/Esc: igual pero cierra el diálogo y descarta todo.
- Accesibilidad: texto de estado `aria-live="polite"`; barra `role="progressbar"` con `aria-valuetext`.

#### Paso 3 · Revisión
Escritorio y tablet (diálogo de 720 px):
```
┌ Cabecera fija ───────────────────────────────────────────┐
│ Revisa lo que hemos leído                            [X] │
│ Hemos encontrado 3 categorías y 14 platos. …             │
├ Lista con scroll propio ↕ ───────────────────────────────┤
│ [⚠ Revisa los alérgenos antes de importar]               │
│ Idioma de la carta  [Castellano ▾]                       │
│ Si había varios precios, …                               │
│                                                          │
│ ┌ Tarjeta de categoría (bg-card, border, rounded-lg) ──┐ │
│ │ [▼] [Raciones_______________]  5 platos  [🗑]        │ │  ← cabecera
│ ├──────────────────────────────────────────────────────┤ │
│ │ ░ panel bg-background ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │ │
│ │ ░ ┌ Plato 1 ─────────────────────────────── [🗑] ┐ ░ │ │  ← cabecera bg-muted
│ │ ░ ├──────────────────────────────────────────────┤ ░ │ │
│ │ ░ │ Nombre del plato [Croquetas caseras       ]  │ ░ │ │
│ │ ░ │ Descripción      [de jamón ibérico        ]  │ ░ │ │
│ │ ░ │ Precio en euros  [9,50] €                    │ ░ │ │
│ │ ░ │ Alérgenos  [🌾✦][🥚][🥛✦][🐟][🦐][🥜][🌰]…    │ ░ │ │
│ │ ░ └──────────────────────────────────────────────┘ ░ │ │
│ │ ░            (gap-5 entre tarjetas)                ░ │ │
│ │ ░ ┌ Plato 2 ─────────────────────────────── [🗑] ┐ ░ │ │
│ │ ░ │ …                                            │ ░ │ │
│ │ ░ └──────────────────────────────────────────────┘ ░ │ │
│ │ ░ [+ Añadir plato]                                 ░ │ │
│ └──────────────────────────────────────────────────────┘ │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ [▶] [Postres________________]  4 platos  [🗑]        │ │  (plegada)
│ └──────────────────────────────────────────────────────┘ │
│ [+ Añadir categoría]                                     │
├ Barra de acciones fija ──────────────────────────────────┤
│ [Cancelar]                          [Importar 14 platos] │
└──────────────────────────────────────────────────────────┘
```
(✦ = indicador de IA en la esquina superior derecha del botón del alérgeno sugerido que sigue marcado. No hay línea de texto bajo los botones.)

Cabecera de categoría en móvil (< 640 px), en dos líneas:
```
│ [▼] [Raciones__________]  [🗑] │
│      5 platos                   │
│      ⚠ Escribe el nombre.       │  (solo con error)
```
(El orden de los iconos de alérgenos es el del catálogo; el dibujo es orientativo.)

- **Cabecera fija:** título «Revisa lo que hemos leído». Descripción: «Hemos encontrado {n} categorías y {m} platos. Corrige lo que haga falta; no se guarda nada hasta que lo confirmes.» (singular: «1 categoría», «1 plato»).
- **Avisos** (al principio de la lista):
  - `StatusAlert tone="warning"`, título «Revisa los alérgenos antes de importar»: «La IA puede equivocarse o dejarse alérgenos. Comprueba cada plato: es información de seguridad para tus clientes. Los que ha sugerido la IA llevan una estrella ✦; pasa el ratón o enfoca un icono para ver su nombre.» (la estrella se escribe como texto «✦» `aria-hidden`; para lector de pantalla basta la primera parte, el resto va en un `<span aria-hidden="true">`).
  - Si `truncated`: `StatusAlert tone="info"`: «La carta tenía más de 40 categorías o 400 platos: hemos conservado solo los primeros. Puedes importar el resto con otra foto más adelante.»
  - Nota de varios precios, una sola vez bajo el idioma (`text-[13px] text-muted-foreground`): «Si había varios precios, el primero es el precio y el resto está al final de la descripción.»
- **Idioma:** `SelectField` «Idioma de la carta» con los 8 idiomas (`getLanguageInfo(l).spanishName`: Castellano, Euskera, Catalán, Gallego, Inglés, Francés, Alemán, Italiano); valor inicial el detectado; ayuda «Es el idioma en que está escrita tu carta en papel.» Si no es castellano, `StatusAlert tone="info"`: «Guardaremos los textos en {idioma} y los copiaremos también en castellano como base provisional. Revísalos después en la pestaña Idiomas.» + «Activaremos {idioma} en tu carta.» solo si no está en `enabled_languages`. No se traduce a otros idiomas.

- **Categoría (tarjeta):** `<section aria-labelledby="{headingId}">` con `flex flex-col overflow-hidden rounded-lg border bg-card`. Lista de categorías con `gap-4`.
  - **Encabezado accesible:** `<h3 id="{headingId}" className="sr-only">` con el nombre actual (vacío: «Categoría sin nombre»). El nombre visible es el campo, no un texto.
  - **Cabecera de la categoría** (`div`, no botón): `flex flex-wrap items-center gap-x-2 gap-y-1 p-2 sm:flex-nowrap sm:p-3`. Contiene, como **hermanos** (ningún control dentro de otro):
    1. **Botón plegar/desplegar:** `Button variant="ghost" size="icon"` (`size-11`, 44 px) con `ChevronDownIcon` (desplegada) o `ChevronRightIcon` (plegada), `aria-hidden` en el icono. `aria-expanded={open}`, `aria-controls="{panelId}"`, `aria-label="Platos de «{nombre}»"` (sin nombre: «Platos de la categoría sin nombre»), `aria-describedby` = id del número de platos. El nombre de la etiqueta no cambia al plegar: el estado lo da `aria-expanded`.
    2. **Campo del nombre:** `Input` (`h-12`, 48 px; borde `border-input` normal para que se vea editable) con `id={categoryNameId(key)}`, `name="categoria-{key}"`, `aria-label="Nombre de la categoría"`, `maxLength={TRANSLATION_NAME_MAX_LENGTH}` (150), `autoComplete="off"`, `placeholder="Nombre de la categoría"`, clases `min-w-0 flex-1 text-[17px] font-bold`. Con error: `aria-invalid="true"` y `aria-describedby="{id}-error"`. Sin `Label` visible.
    3. **Número de platos:** `<span id="{id}-platos" className="shrink-0 text-[13px] text-muted-foreground tabular-nums">` con `dishesLabel(n)` («5 platos», «1 plato», «0 platos»). En ≥ 640 px va en la misma fila, entre el campo y la papelera. En < 640 px pasa a una segunda línea, alineado con el inicio del campo (`max-sm:order-last max-sm:basis-full max-sm:pl-[52px]`).
    4. **Quitar la categoría:** `Button variant="ghost" size="icon"` (`size-11`) con `Trash2Icon`, `aria-label="Quitar la categoría «{nombre}»"` (sin nombre: «Quitar la categoría sin nombre»).
    - **Error del nombre** («Escribe el nombre.»): `FieldErrorText` con `id="{categoryNameId}-error"` en una línea propia bajo la fila (`basis-full pl-[52px]`), en todos los anchos. Se ve **también con la categoría plegada**.
  - **Panel desplegado** (`id="{panelId}"`, `hidden={!open}`): `flex flex-col gap-5 border-t bg-background p-3 sm:p-4`. Contiene las tarjetas de plato y «Añadir plato».
  - Expandidas todas si hay ≤ 3 categorías; si no, solo la primera. Quitar no pide confirmación pero da toast «Categoría «{nombre}» quitada de la importación.» con «Deshacer».

- **Plato (tarjeta):** `<fieldset>` con `flex min-w-0 flex-col overflow-hidden rounded-md border bg-card`, separado del siguiente por el `gap-5` del panel. `<legend className="sr-only">Plato {n} de «{categoría}»</legend>` (sin nombre de categoría: «Plato {n} de la categoría sin nombre»).
  - **Cabecera de la tarjeta:** `div` `flex items-center justify-between gap-2 border-b bg-muted py-0.5 pr-1 pl-4` (alto total 48 px con el botón de 44). Dentro:
    - `<span aria-hidden="true" className="text-[15px] font-bold">Plato {n}</span>` (n = posición dentro de su categoría, empezando en 1; se renumera al quitar o añadir).
    - Quitar plato: `Button variant="ghost" size="icon"` (`size-11`) con `Trash2Icon`, `aria-label="Quitar el plato «{nombre}»"` (sin nombre: «Quitar el plato sin nombre»). Toast «Plato «{nombre}» quitado de la importación.» con «Deshacer».
    - En la cabecera no hay campos (sobre `muted` los bordes de campo no llegan a 3:1).
  - **Cuerpo:** `flex flex-col gap-4 p-4`, fondo `card`:
    - `TextField` «Nombre del plato» (obligatorio, `maxLength` 150), a todo el ancho.
    - `TextAreaField` «Descripción» opcional (`maxLength` 1000, 2 filas).
    - Precio: `Label` «Precio en euros», `Input inputMode="decimal"`, sufijo «€» decorativo, `placeholder="0,00"`, `tabular-nums`, `sm:max-w-60`; se muestra en euros con coma desde `price_cents`. Vacío es válido, con ayuda «Sin precio: saldrá sin precio en la carta.» solo cuando está vacío.
    - Alérgenos: `Label` «Alérgenos» + `ImportReviewAllergens`. **Siempre visibles, sin plegar, en móvil, tablet y escritorio.**
  - Con error en el plato (nombre o precio), la tarjeta no cambia de borde: el error se ve en el campo.

- **Alérgenos de la revisión** (solo icono): componente `ImportReviewAllergens` en `import-review-allergens.tsx`, props `id`, `options` (los 14 del catálogo), `selected`, `suggested`, `onChange`.
  - **Excepción a la regla 7 («icono + texto siempre»), decidida por el dueño del producto y limitada a esta pantalla de revisión de la importación.** La carta pública y el formulario de plato (`AllergenSelector`) no cambian y siguen con icono + texto. En la revisión no hay texto visible de alérgenos: el nombre solo sale en el tooltip (al pasar el ratón y al enfocar con teclado) y está en el `aria-label`.
  - **Fila de botones:** `<div role="group" aria-labelledby="{id}-etiqueta">` con `flex flex-wrap gap-2`; los 14 botones se ajustan en varias líneas según el ancho, sin scroll horizontal. **No hay línea de texto de resumen debajo** («Gluten, Lácteos (sugeridos por la IA)» / «Sin alérgenos marcados» se eliminan) ni `aria-describedby` hacia ella.
  - **Botón** (toggle, `<button type="button">`): `relative size-11` (44 px), `rounded-md`, sin texto visible, con `AllergenIcon` (`size-5`, `aria-hidden`) centrado. Sin `overflow-hidden`, para que el indicador pueda sobresalir.
    - `aria-pressed="true|false"`.
    - `aria-label`: «{Alérgeno}» (nombre en castellano); si es sugerido por la IA y sigue marcado: «{Alérgeno}, sugerido por la IA» (ej. «Gluten, sugerido por la IA»).
    - Desmarcado: `border bg-card text-foreground hover:bg-muted`.
    - Marcado: `border-2 border-primary bg-primary-soft text-primary`.
    - Foco visible: `focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2`.
    - Los sugeridos por la IA **salen ya marcados** y se pueden desmarcar. Los marcados a mano no llevan indicador.
  - **Indicador de IA** (solo si el alérgeno es sugerido **y sigue marcado**): `<span aria-hidden="true" className="pointer-events-none absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">` con `SparklesIcon` `size-2.5`. Queda en la esquina superior derecha: con el icono de 20 px centrado en 44 px (12 px de margen), el círculo ocupa los 12 px de la esquina más 4 px hacia fuera, así que **no tapa el icono**. El anillo `ring-card` lo separa del borde del botón. Decorativo: la información accesible va en el `aria-label` y el tooltip, no en el icono.
    - **Al desmarcar, el indicador desaparece** (y el `aria-label` y el tooltip vuelven a ser solo «{Alérgeno}»): el indicador significa «esta marca viene de la IA»; si el dueño la ha quitado ya no lo es, y dejarlo sugeriría que sigue marcado. Si lo vuelve a marcar, el indicador reaparece (sigue siendo la propuesta de la IA).
  - **Tooltip:** cada botón envuelto en `Tooltip` / `TooltipTrigger asChild` / `TooltipContent`, `side="top"`, con «{Alérgeno}» o, si lleva indicador, «{Alérgeno} · sugerido por la IA» (ej. «Gluten · sugerido por la IA»). Se muestra con ratón y al enfocar con teclado. En táctil no hay tooltip fiable: ahí el nombre solo lo da el lector de pantalla (consecuencia asumida de la excepción); el aviso «Revisa los alérgenos…» y los iconos estándar del catálogo son la ayuda visual.
- **Añadir:** «Añadir plato» (`Button variant="secondary"` con `PlusIcon`, `self-start`; añade un plato vacío al final de la categoría y enfoca su «Nombre del plato») al final del panel de cada categoría. «Añadir categoría» (borde discontinuo `border-border-strong`, 48 px, `text-primary`, estilo de «Nueva categoría» de `CategoryList`) al final de la lista: crea una categoría desplegada con un plato vacío y **enfoca el campo del nombre en su cabecera**. Sin reordenar.
- **Validación:** nombre vacío (categoría o plato) o precio inválido bloquean. «Importar» está habilitado y valida al pulsar: marca el error («Escribe el nombre.» o «Escribe un precio válido, por ejemplo 9,50.»), despliega la categoría si el error está en uno de sus platos, desplaza la lista hasta el primer error, lo enfoca y muestra `StatusAlert tone="error"` en la barra fija: «Hay {n} filas con errores. Corrígelas o quítalas para poder importar.» Al escribir en un campo con error, su error desaparece. Una categoría sin platos se descarta sola al importar. Si no queda ningún plato, el botón se desactiva y se muestra el estado vacío. Precio vacío no bloquea.
- **Botones (barra fija):** «Cancelar» (`secondary`) y «Importar {m} platos» (singular «Importar 1 plato», `default`). **Pulsarlo no llama a la API: abre la confirmación (paso 4).** Mientras se guarda, todos los campos y botones de la lista van deshabilitados (`fieldset disabled`).
- **Estados del paso 3:**
  - Vacío: `EmptyState` «No queda nada por importar» / «Has quitado todas las categorías. Añade una o vuelve a empezar con otras fotos.» con «Añadir categoría» y «Empezar de nuevo» (vuelve al paso 1 con las fotos), dentro de la lista con scroll.
  - Categoría plegada: solo se ve la cabecera.
  - Categoría con 0 platos: «0 platos» en la cabecera y el panel con solo «Añadir plato».
  - Alérgenos: sin ninguno marcado, la fila muestra los 14 botones desmarcados (sin texto adicional); con sugeridos, los marcados llevan el indicador de IA.
  - Error al importar: `StatusAlert tone="error"` en la barra fija con el mensaje de `mapApiError`; se queda en el paso 3 con lo editado intacto y se puede reintentar.
  - Sin permiso (`not_owner`): «No tienes permiso para importar la carta.»

#### Paso 4 · Confirmación destructiva de la sustitución
Siempre aparece al pulsar «Importar», incluso con la carta vacía. Es un `ConfirmDialog` (AlertDialog; foco inicial en «Cancelar») controlado, encima del paso 3. Ancho estándar; en móvil es un diálogo centrado.
```
⚠ ¿Sustituir tu carta actual?
Se borrará toda tu carta actual (4 categorías y 23 platos)
y se sustituirá por la importada. No se puede deshacer.
Se importarán 3 categorías y 14 platos.
[Cancelar]            [Borrar mi carta e importar]
```
- **Título:** «¿Sustituir tu carta actual?»
- **Descripción (texto exacto):** «Se borrará toda tu carta actual ({N} categorías y {M} platos) y se sustituirá por la importada. No se puede deshacer.» Con singular («1 categoría», «1 plato») y cero («0 categorías y 0 platos» tal cual con carta vacía). Si los recuentos no están disponibles, se omite el paréntesis: «Se borrará toda tu carta actual y se sustituirá por la importada. No se puede deshacer.» Los recuentos salen de los datos ya cargados en `MenuEditor`; no hay llamada extra.
- **Línea secundaria** (`text-muted-foreground`): «Se importarán {a} categorías y {m} platos.» Y otra: «No se tocan tu logo, tus ajustes, tu diseño ni tu QR.»
- **Botones:** «Cancelar» (`AlertDialogCancel`, foco inicial; vuelve a la revisión sin cambios) y «Borrar mi carta e importar» (`Button variant="destructive"`, 48 px).
- **Al confirmar:** botón con `Spinner` («Borrar mi carta e importar», `disabled`, `aria-busy`) y «Cancelar» desactivado; no se puede cerrar con Esc ni clic fuera. La server action llama a `POST …/menu/import` con `confirm_replace: true`.
- **Éxito:** cierra la confirmación y el diálogo principal (paso 5).
- **Error:** se cierra la confirmación, el paso 3 muestra `StatusAlert tone="error"` con el mensaje; la carta anterior sigue intacta y se puede reintentar. Para `import_too_large` el texto sugiere quitar categorías o platos.
- **Cerrar sin confirmar:** Esc/«Cancelar» cierran solo la confirmación y se vuelve al paso 3. No se hacen llamadas de escritura.

#### Paso 5 · Resultado (toast)
No es una pantalla: se cierra el diálogo, el foco vuelve al botón que lo abrió (`useReturnFocus`), la acción ya ha llamado a `revalidateMenu(businessId)` y se hace `router.refresh()`; se selecciona la primera categoría importada.
- **Toast** (`toast.success`, sin «Deshacer»): «Carta importada: {c} categorías y {d} platos.» (singular: «1 categoría», «1 plato»), con `description`: «Hemos sustituido tu carta anterior ({x} categorías y {y} platos borrados). Revisa los alérgenos y las descripciones.» Valores de `categories_created`, `dishes_created`, `categories_deleted`, `dishes_deleted`. Si `x` e `y` son 0: «Revisa los alérgenos y las descripciones.»

### C. Mensajes de error (dentro del diálogo, `StatusAlert tone="error"`, `role="alert"`)
Los textos reales los traduce `lib/errors.ts`; el diseño fija estos:
| Código | Dónde | Texto |
|---|---|---|
| `ai_unavailable` | paso 1 | «No hemos podido leer la carta ahora mismo. Inténtalo de nuevo en unos minutos.» (el botón pasa a «Reintentar») |
| `import_nothing_found` | paso 1 | «No hemos encontrado platos en las fotos. Prueba con fotos más nítidas, con buena luz y que enseñen la carta entera.» |
| `import_too_many_images` | paso 1 | «Puedes subir hasta 6 fotos.» |
| `invalid_image_type` | paso 1 | «Alguna foto no es válida. Usa imágenes PNG, JPG o WebP.» |
| `image_too_large` | paso 1 | «Alguna foto pesa demasiado. Quita alguna e inténtalo de nuevo.» |
| fotos que no caben tras bajar calidad (cliente) | paso 1 | «Las fotos pesan demasiado. Quita alguna e inténtalo de nuevo.» |
| `import_too_large` | paso 3 | «La carta es demasiado grande para importarla de una vez (máximo 40 categorías y 400 platos). Quita algunas e inténtalo de nuevo.» |
| `invalid_allergen` / `validation_failed` | paso 3 | mensaje genérico de `lib/errors.ts`; la carta no ha cambiado |
| `not_owner` | paso 3 | «No tienes permiso para importar la carta.» |
| red / desconocido | 1 o 3 | «No se ha podido completar. Revisa tu conexión e inténtalo de nuevo.» (`SAVE_FAILED` si equivale) |

## Interacción
- **Abrir:** clic o Enter/Espacio en «Importar desde foto»; el foco entra en el título (Radix). Al cerrar vuelve al botón de origen.
- **Elegir fotos:** se acumulan hasta 6. Quitar una devuelve el foco a «Elegir fotos».
- **Leer carta:** reduce (lado mayor 1600 px, JPEG; baja calidad si el total supera ~4 MB), llama a la server action y pasa al paso 2. Ningún componente hace `fetch` a la API.
- **Éxito de lectura:** paso 3, foco en el título «Revisa lo que hemos leído» (`tabIndex={-1}`) y región viva «Hemos encontrado {n} categorías y {m} platos».
- **Scroll del paso 3:** rueda, trackpad, táctil y teclado mueven solo la lista; la cabecera y la barra de acciones no se mueven; el fondo de la página no hace scroll.
- **Plegar/desplegar una categoría:** solo con el botón chevron. Pulsar o enfocar el campo del nombre **no** pliega ni despliega.
- **Editar el nombre de la categoría:** se escribe directamente en la cabecera. El `<h3>` oculto, el `aria-label` del chevron, el de la papelera y las `legend` de sus platos se actualizan. Enter no envía nada. Al vaciarlo no se marca error hasta pulsar «Importar».
- **Tabulación dentro de una categoría:** chevron → nombre de la categoría → quitar categoría → (si está desplegada) quitar plato 1 → nombre del plato 1 → descripción → precio → alérgenos (14 botones, uno por tabulación) → quitar plato 2 → … → «Añadir plato».
- **Editar platos:** campos controlados; nada se guarda. Enter en un campo de una línea no envía nada; solo el botón «Importar» avanza.
- **Alternar un alérgeno:** clic, toque, Enter o Espacio; cambia `aria-pressed`, el estilo y, si era sugerido, aparece o desaparece el indicador de IA y se actualiza el `aria-label`/tooltip. El lector anuncia el nuevo estado por `aria-pressed`. Al enfocar un botón con teclado o pasar el ratón por encima, se ve el tooltip con el nombre.
- **Importar:** valida → abre la confirmación (paso 4) → solo «Borrar mi carta e importar» ejecuta la server action. Si hay errores, el foco va al primero.
- **Descartar (paso 3):** Cancelar, X, Esc o clic fuera con ediciones abren `ConfirmDialog` «¿Descartar la importación?» / «Perderás lo que has revisado y no se guardará nada.» / «Descartar» (destructivo) y «Seguir revisando». Sin ediciones se cierra sin preguntar. En los pasos 1 y 2 se cierra sin preguntar.
- **Quitar fila:** toast con «Deshacer» (`UNDO_DURATION`); el foco pasa a la fila siguiente o al botón «Añadir…». Al quitar un plato, los siguientes se renumeran. Deshacer devuelve la fila a su posición.
- **Guardando:** el diálogo no se cierra (X `disabled`, clic fuera no cierra).
- **Pérdida de conexión al leer:** mismo camino que `ai_unavailable`: vuelve al paso 1 con el error.

## Accesibilidad
- Contraste AA con tokens. Las tarjetas de plato se separan del panel por el contraste de superficie `card`/`background` y por la cabecera `muted`; ningún campo se pinta sobre `muted`. El indicador de IA es `primary-foreground` sobre `primary` con anillo `card`. Los alérgenos marcados no dependen solo del color (borde de 2 px además del fondo, `aria-pressed`). El botón destructivo lleva texto explícito.
- Objetivos táctiles ≥ 44 px en móvil: chevron, papeleras y botones de alérgeno `size-11` (el indicador es decorativo y `pointer-events-none`, no es objetivo táctil); campos `h-12`; «Añadir plato» y «Añadir categoría» 48 px.
- **Alérgenos sin texto visible (excepción a la regla 7, solo en esta pantalla):** cada botón lleva `aria-label` con el nombre (y «, sugerido por la IA» cuando procede), `aria-pressed` y tooltip con el mismo texto (con «·» en lugar de «,»), también al enfocar. Los iconos son los del catálogo (`AllergenIcon`). Fuera de esta pantalla la regla 7 se mantiene.
- **Sin controles anidados:** en la cabecera de categoría, el chevron, el campo y la papelera son hermanos.
- Foco visible (`ring-[3px] ring-ring`) en todos los controles; los campos cambian el borde a `ring`. Foco atrapado (Radix) y al título en cada cambio de paso. La confirmación destructiva empieza con el foco en «Cancelar».
- Lector de pantalla: `DialogTitle` cambia por paso y `DialogDescription` siempre existe; errores en `role="alert"`; avisos y progreso en `role="status"`/`aria-live="polite"`; la confirmación usa `AlertDialog`.
  - Categoría: `section` etiquetada por un `<h3>` oculto con su nombre; chevron con `aria-label` «Platos de «{nombre}»», `aria-expanded`, `aria-controls` y `aria-describedby`; campo con `aria-label="Nombre de la categoría"`, `aria-invalid` y `aria-describedby`; papelera con `aria-label` propio.
  - Plato: `fieldset` con `legend` «Plato {n} de «{categoría}»»; el «Plato {n}» visible lleva `aria-hidden`; campos con `Label`, ayudas y errores por `aria-describedby`.
  - Alérgenos: grupo etiquetado «Alérgenos», 14 botones con `aria-label` (ej. «Gluten, sugerido por la IA») y `aria-pressed`.
- La zona con scroll es alcanzable con teclado y no atrapa el foco.
- Movimiento: animación de barra indeterminada solo con `motion-safe:`.

## Fuera de alcance
- Modo «añadir» o fusionar con la carta existente; deshacer la sustitución o copia de seguridad de la carta anterior.
- Traducir lo importado a otros idiomas; editar por idioma.
- Reordenar o arrastrar categorías y platos; mover platos entre categorías.
- PDF, URL, fotos de platos, comparar precios, historial, cuotas o consentimiento.
- «Según mercado» y ocultar o agotar platos durante la revisión (entran visibles y disponibles).
- Vista de miniaturas a pantalla completa.
- Cambiar el selector de alérgenos del formulario de plato o los alérgenos de la carta pública (siguen con icono + texto).
- Mostrar el nombre del plato en la cabecera de su tarjeta (solo «Plato {n}»).

## Lista para el validator
1. `MenuEditor` recibe `canImport` y solo muestra «Importar desde foto» si es `true`; staff no lo ve (ni deshabilitado) en cabecera, móvil ni `EmptyMenu`.
2. Cabecera ≥ 768 px: `Button variant="secondary"` con texto; móvil: botón de icono con `aria-label="Importar desde foto"`; nada < 44 px en móvil.
3. El diálogo está en `components/menu-editor/` y usa `Dialog`, `useReturnFocus`, `StatusAlert`, `TextField`/`TextAreaField`/`SelectField`, `Input`, `Tooltip` y `ConfirmDialog`; de shadcn solo se añade `progress`. `FieldErrorText` se exporta de `forms/fields.tsx` y se reutiliza para el error del nombre de la categoría.
4. Paso 1: aviso de privacidad visible antes de «Leer carta»; `input type="file" multiple accept="image/png,image/jpeg,image/webp"`; «Fotos elegidas: n de 6»; `aria-label="Quitar la foto n"`; «Leer carta» desactivado sin fotos; máximo 6.
5. Paso 2: «Esto puede tardar hasta un minuto», `role="progressbar"`, botón principal `disabled` con `Spinner` y «Leyendo…», «Cancelar» activo, animación en `motion-safe`.
6. Paso 3: «Idioma de la carta» con los 8 idiomas y el detectado preseleccionado; el valor elegido es el que se envía; precio en euros con coma; aviso «Revisa los alérgenos antes de importar» siempre visible; aviso si `truncated`.
7. **Scroll del paso 3:** `DialogContent` pasa a `flex flex-col overflow-hidden` con `max-h-[calc(100dvh-2rem)]` en ≥ 640 px y `h-dvh` a pantalla completa en móvil; la cadena hasta la lista es `flex flex-col min-h-0`; la lista tiene `min-h-0 flex-1 overflow-y-auto` y es el único elemento con scroll (el `fieldset disabled` no es el contenedor de scroll); cabecera y barra de acciones `shrink-0` y siempre visibles; la barra respeta `env(safe-area-inset-bottom)`.
8. **Cabecera de categoría:** fila con, en este orden y como hermanos: `Button variant="ghost" size="icon"` con chevron, `aria-expanded` y `aria-controls` hacia el panel; `Input` con `aria-label="Nombre de la categoría"`, `maxLength` igual a `TRANSLATION_NAME_MAX_LENGTH` e `id={categoryNameId(key)}`; texto «{n} platos»/«1 plato»; `Button variant="ghost" size="icon"` con `aria-label="Quitar la categoría «…»"`. Ningún `<input>` dentro de un `<button>` ni un `<button>` dentro de otro. No existe el `TextField` «Nombre de la categoría» dentro del panel desplegado. Con el nombre vacío, al pulsar «Importar» se ve «Escribe el nombre.» bajo la fila (`FieldErrorText`, `id="{id}-error"`, `aria-describedby`, `aria-invalid`), también con la categoría plegada. La sección tiene un `<h3>` (`sr-only`) con el nombre o «Categoría sin nombre». Chevron, campo y papelera miden ≥ 44 px.
9. **Tarjetas de plato:** la categoría es `rounded-lg border bg-card`; su panel desplegado es `bg-background` con `gap-5` entre tarjetas; cada plato es un `fieldset` `rounded-md border bg-card` con cabecera `bg-muted border-b` que muestra «Plato {n}» (posición en la categoría, desde 1, con `aria-hidden`) y el botón `size-11` `aria-label="Quitar el plato «…»"`/«Quitar el plato sin nombre»; `legend` `sr-only` «Plato {n} de «{categoría}»». Ningún campo sobre `bg-muted`. Solo tokens del sistema.
10. **Alérgenos de la revisión (solo icono):** 14 `<button type="button">` `relative size-11` con `flex-wrap`, solo `AllergenIcon` (sin texto visible dentro ni debajo), `aria-pressed` y `Tooltip` (también al enfocar); `aria-label` = nombre del alérgeno. **No existe la línea de texto de resumen** («Sin alérgenos marcados», «(sugerido por la IA)») ni `aria-describedby` hacia ella. Los sugeridos salen marcados y se pueden desmarcar.
11. **Indicador de IA:** en los sugeridos que siguen marcados, un `SparklesIcon` dentro de un círculo `bg-primary text-primary-foreground ring-card` (`size-4`, `-top-1 -right-1`, `aria-hidden`, `pointer-events-none`) en la esquina superior derecha, sin tapar el icono del alérgeno; `aria-label="{Alérgeno}, sugerido por la IA"` y tooltip «{Alérgeno} · sugerido por la IA». Al desmarcar, el indicador desaparece y `aria-label`/tooltip pasan a «{Alérgeno}». Los marcados a mano no lo llevan. Test: sugerido marcado → label con «sugerido por la IA»; desmarcado → sin él; no sugerido → sin él.
12. La excepción a la regla 7 se limita a la revisión de la importación: la carta pública y `AllergenSelector` del formulario de plato siguen sin cambios (icono + texto).
13. Validación: «Escribe el nombre.» bloquea (categoría o plato); precio vacío no; botón «Importar {n} platos»; el foco va al primer error.
14. **Pulsar «Importar» no llama a la API: abre siempre el `ConfirmDialog` «¿Sustituir tu carta actual?» (también con la carta vacía)** con «Se borrará toda tu carta actual ({N} categorías y {M} platos) y se sustituirá por la importada. No se puede deshacer.» (sin paréntesis si no hay recuentos), foco inicial en «Cancelar» y botón `variant="destructive"` «Borrar mi carta e importar».
15. Solo ese botón llama a la server action de importación (con `confirm_replace: true`); «Cancelar» o Esc en la confirmación vuelve a la revisión sin llamadas; un error de importación se ve en el paso 3 con los datos intactos.
16. Cancelar/cerrar sin ediciones no llama a ninguna acción; con ediciones pide «¿Descartar la importación?»; ningún componente del diálogo hace `fetch` a la API.
17. Quitar categoría o plato da toast con «Deshacer» y los platos se renumeran; existen «Añadir plato» y «Añadir categoría» (la nueva categoría enfoca su nombre en la cabecera).
18. Éxito: se cierra, `toast.success` «Carta importada: …» con los conteos del resultado, la Carta se refresca y `revalidateMenu` se llama en la server action. No aparece texto de «fusionadas».
19. Errores en castellano con `StatusAlert tone="error"` para `ai_unavailable`, `import_nothing_found`, `import_too_many_images`, `invalid_image_type`, `image_too_large`, `import_too_large`, `not_owner` y red; traducciones en `lib/errors.ts`.
20. Estados presentes: carta vacía con botón en `EmptyMenu`, paso 3 vacío, categoría plegada, categoría con 0 platos, carga, error, confirmación y éxito; en móvil el paso 3 ocupa toda la pantalla.
21. Sin colores sueltos ni tamaños inventados, sin `dark:` ni hex; foco visible; todos los textos, `aria-label` y `sr-only` en castellano.
