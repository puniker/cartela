# Diseño · importar-carta-foto-ia

## Objetivo de la experiencia
Que el admin pase de la carta en papel a una carta cargada sin teclear cada plato. Son 4 acciones: elegir fotos y pulsar «Leer carta», revisar lo que propone la IA, pulsar «Importar» y **confirmar de forma explícita que se borrará la carta actual**. La importación **sustituye** siempre la carta (no hay fusión ni modo «añadir»). Hasta la confirmación final no se guarda ni se borra nada, y cancelar en cualquier paso descarta todo. Los alérgenos sugeridos por la IA se marcan con claridad y se avisa de que hay que revisarlos.

## Recorrido
1. `/panel/carta` (con categorías o carta vacía). El admin pulsa «Importar desde foto». Staff no ve el botón.
2. Se abre el diálogo, paso 1 «Subir fotos»: aviso de privacidad, elige de 1 a 6 fotos, miniaturas con opción de quitarlas. Pulsa «Leer carta».
3. Paso 2 «Leyendo»: las fotos se reducen en el navegador y se envían. Espera hasta un minuto, con «Cancelar».
4. Paso 3 «Revisión»: elige o corrige el idioma, edita categorías, platos, precios y alérgenos, borra o añade filas. Pulsa «Importar {m} platos».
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
- **Componentes nuevos** (en `components/menu-editor/`, no en `ui/`): `import-dialog.tsx` (envoltorio con `Dialog` y `useReturnFocus(open)`), `import-upload-step.tsx`, `import-review-step.tsx`, `import-review-allergens.tsx` (ahora con su propia fila de botones de icono; ver «Alérgenos de la revisión»). La reducción de imagen va en `lib/menu-editor/import-images.ts` (sin diseño).
- **Reutilizados:** `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription` (`components/ui/dialog.tsx`); `Button`, `Spinner`; `StatusAlert` (`common/status-alert.tsx`); `TextField`, `TextAreaField`, `SelectField` (`forms/fields.tsx`); `AllergenIcon` (`allergens/allergen-icon.tsx`); `Tooltip`, `TooltipTrigger`, `TooltipContent` (`ui/tooltip.tsx`, ya existe); `EmptyState` (`common/empty-state.tsx`); `ConfirmDialog` (`common/confirm-dialog.tsx`, para descartar y para la sustitución). Precio: parseo de `price-field.tsx`/`lib/menu-editor/dish-form` solo con `Input` + sufijo «€» (sin categoría ni «Según mercado»). `AllergenSelector` **ya no se usa en la revisión** (sigue intacto para el formulario de plato); `Badge` «Sugerido por la IA» por chip desaparece (ver más abajo).
- **Añadir de shadcn:** `progress` (`pnpm dlx shadcn@latest add progress`), con tokens: carril `bg-primary-soft`, barra `bg-primary`, 8 px de alto.
- **Tamaño:** `DialogContent` con `sm:max-w-[560px]` en los pasos 1 y 2 y `sm:max-w-[720px]` en el 3. En móvil el paso 3 va a pantalla completa.
- **Scroll del paso 3 (corrección):** el diálogo tiene tres zonas verticales: cabecera fija, **lista con su propio scroll** y barra de acciones fija. Para que funcione, **toda la cadena de contenedores desde `DialogContent` hasta la lista debe ser flex en columna con `min-h-0`**; si algún eslabón es `grid` o no tiene `min-h-0`, crece con su contenido y el scroll no aparece.
  - `DialogContent` (paso 3), sustituyendo el `grid` por defecto: `flex flex-col gap-0 overflow-hidden p-0 sm:p-0 sm:max-w-[720px]`.
    - Escritorio y tablet (≥ 640 px): `sm:h-auto sm:max-h-[calc(100dvh-2rem)]` (alto máximo de la ventana menos un margen de 16 px por lado; el diálogo mide lo que su contenido y, si no cabe, la lista hace scroll).
    - Móvil (< 640 px): pantalla completa, `max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none`.
    - Las clases de paso 3 se aplican en el mismo render en que se monta la revisión (no tras un efecto) para que no haya un frame con `grid`.
  - Contenedor raíz de `ImportFlow` y de `ImportReviewStep`: `flex min-h-0 flex-1 flex-col` (en escritorio sin `h` fija, con `max-h` heredada del `DialogContent`).
  - **Cabecera fija** (`shrink-0`): título, descripción, aviso de alérgenos, aviso `truncated`, idioma y nota de precios. Es un bloque `shrink-0 border-b px-6 pt-6 pb-4 sm:px-7`. Si la cabecera con todos sus avisos supera ~40 % del alto (móvil bajo, teclado abierto), los avisos y el idioma pasan **dentro** de la zona con scroll (el título y la descripción siguen fijos): regla: en `max-sm` solo título y descripción son fijos; avisos, idioma y nota van al principio de la lista.
  - **Lista** (categorías y platos, «Añadir categoría», estado vacío): `min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5 sm:px-7`, con `gap-5` interno. Es el único elemento que hace scroll. El `fieldset disabled` de «guardando» envuelve la lista **sin** ser él el contenedor de scroll: `fieldset` lleva `contents`/`min-w-0 border-0 p-0` y el scroll lo da un `div` hijo (los `fieldset` se comportan mal como contenedores flex con `overflow`, y es una causa probable del fallo).
  - **Barra de acciones fija** (`shrink-0 border-t bg-card px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7`): error de importación/validación (`StatusAlert`) y botones «Cancelar» / «Importar {m} platos». Siempre visible, sin tapar la lista (la lista termina encima de ella).
  - La X de `DialogContent` (absoluta, arriba a la derecha) se mantiene sobre la cabecera fija; la cabecera deja `pr-14` para no pisarla.
  - Al enfocar un campo con error o al pulsar «Añadir plato», el elemento se desplaza a la vista dentro de la lista (`scrollIntoView({ block: "nearest" })`).
  - Pasos 1 y 2: contenido corto, mismo patrón de cabecera/cuerpo/acciones; si en móvil bajo (p. ej. 6 miniaturas) no cabe, el cuerpo hace scroll igual (`DialogContent` con `max-h-[calc(100dvh-2rem)] flex flex-col` y cuerpo `min-h-0 overflow-y-auto`).
- **Estado:** `step: "subir" | "leyendo" | "revisar"` + `confirmOpen: boolean` (la confirmación es un `ConfirmDialog` controlado que se abre encima del paso 3, no un paso con pantalla propia). Al cerrar el diálogo se descarta todo sin llamar a la API.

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
```
┌ Cabecera fija ─────────────────────────────┐
│ Revisa lo que hemos leído              [X] │
│ Hemos encontrado 3 categorías y 14 platos. │
│ [⚠ Revisa los alérgenos antes de importar] │
│ Idioma de la carta  [Castellano ▾]         │
├ Lista con scroll propio ↕ ─────────────────┤
│ ▼ Raciones · 5 platos                      │
│    Nombre de la categoría [Raciones ] [🗑] │
│    ┌ Plato ───────────────────────── [🗑] ┐│
│    │ Nombre del plato [Croquetas caseras ]││
│    │ Descripción      [de jamón ibérico  ]││
│    │ Precio en euros  [9,50] €            ││
│    │ Alérgenos                            ││
│    │ [🌾][🥚][🥛][🐟][🦐][🥜][🌰][🫘]      ││
│    │ [🌿][⚪][🐚][🐙][🌱][🍷]  (se ajustan) ││
│    │ Gluten, Lácteos (sugeridos por la IA)││
│    └──────────────────────────────────────┘│
│    [+ Añadir plato]                        │
│ ▶ Categoría 2 …                            │
│ [+ Añadir categoría]                       │
├ Barra de acciones fija ────────────────────┤
│ [Cancelar]              [Importar 14 platos]│
└────────────────────────────────────────────┘
```
(El orden de los iconos es el de la lista de alérgenos del catálogo; el dibujo es solo orientativo.)
- **Cabecera fija:** título «Revisa lo que hemos leído». Descripción: «Hemos encontrado {n} categorías y {m} platos. Corrige lo que haga falta; no se guarda nada hasta que lo confirmes.» (singular: «1 categoría», «1 plato»). Ver la regla de móvil bajo en «Scroll del paso 3».
- **Avisos** (en la cabecera; en móvil bajo, al principio de la lista):
  - `StatusAlert tone="warning"`, título «Revisa los alérgenos antes de importar»: «La IA puede equivocarse o dejarse alérgenos. Comprueba cada plato: es información de seguridad para tus clientes.»
  - Si `truncated`: `StatusAlert tone="info"`: «La carta tenía más de 40 categorías o 400 platos: hemos conservado solo los primeros. Puedes importar el resto con otra foto más adelante.»
  - Nota de varios precios, una sola vez bajo el aviso de idioma (no por plato): «Si había varios precios, el primero es el precio y el resto está al final de la descripción.»
- **Idioma:** `SelectField` «Idioma de la carta» con los 8 idiomas (`getLanguageInfo(l).spanishName`: Castellano, Euskera, Catalán, Gallego, Inglés, Francés, Alemán, Italiano); valor inicial el detectado; ayuda «Es el idioma en que está escrita tu carta en papel.» Si no es castellano, `StatusAlert tone="info"`: «Guardaremos los textos en {idioma} y los copiaremos también en castellano como base provisional. Revísalos después en la pestaña Idiomas.» + «Activaremos {idioma} en tu carta.» solo si no está en `enabled_languages` (el diálogo recibe `languages`). No se traduce a otros idiomas.
- **Categoría:** `<section aria-labelledby>` colapsable con `<button aria-expanded>` de 48 px (nombre y «{n} platos»). Expandidas todas si hay ≤ 3; si no, solo la primera. Dentro: `TextField` «Nombre de la categoría» (`maxLength` 150) y `Button variant="ghost" size="icon"` `aria-label="Quitar la categoría «{nombre}»"` (`Trash2Icon`). Quitar no pide confirmación pero da toast «Categoría «{nombre}» quitada de la importación.» con «Deshacer».
- **Plato:** `<fieldset>` en tarjeta `rounded-md border bg-card p-4` con `<legend class="sr-only">Plato {n} de «{categoría}»</legend>`:
  - `TextField` «Nombre del plato» (obligatorio, `maxLength` 150).
  - `TextAreaField` «Descripción» opcional (`maxLength` 1000, 2 filas).
  - Precio: `Label` «Precio en euros», `Input inputMode="decimal"`, sufijo «€» decorativo, `placeholder="0,00"`, se muestra en euros con coma desde `price_cents`. Vacío es válido, con ayuda «Sin precio: saldrá sin precio en la carta.» solo cuando está vacío.
  - Alérgenos: `Label` «Alérgenos» + `ImportReviewAllergens` (fila de iconos + línea de texto; ver abajo). **Siempre visibles, sin plegar, en móvil, tablet y escritorio** (desaparecen el resumen «Editar alérgenos» y el desplegable).
  - Quitar plato: `Button variant="ghost" size="icon"` (`size-11`) `aria-label="Quitar el plato «{nombre}»"` (sin nombre: «Quitar el plato sin nombre»); toast «Plato «{nombre}» quitado de la importación.» con «Deshacer».
- **Alérgenos de la revisión (corrección):** componente `ImportReviewAllergens` en `import-review-allergens.tsx`, props `id`, `options` (los 14 del catálogo), `selected`, `suggested`, `onChange`. Sustituye a la rejilla de chips con texto y a la insignia por chip.
  - **Fila de botones:** `<div role="group" aria-labelledby="{id}-etiqueta">` (etiqueta = el `Label` «Alérgenos») con `flex flex-wrap gap-2`; los 14 botones se ajustan en una o dos líneas según el ancho (en 720 px caben en una o dos filas; en móvil 320–390 px, en dos o tres), sin scroll horizontal.
  - **Botón** (toggle, `<button type="button">`): `size-11` (44 px), `rounded-md`, sin texto visible, con `AllergenIcon` (`size-5`, `aria-hidden`).
    - `aria-label="{Alérgeno}"` (nombre en castellano de la tabla `allergens`) y `aria-pressed="true|false"`.
    - Desmarcado: `border bg-card text-foreground hover:bg-muted`.
    - Marcado: `border-2 border-primary bg-primary-soft text-primary` (mismos tokens que el chip actual; el estado no depende solo del color: también cambia el grosor del borde y se anuncia con `aria-pressed`; el texto de la línea inferior lo confirma).
    - Foco visible: `focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2`. Orden de tabulación natural (cada botón es tabulable).
    - Los sugeridos por la IA **salen ya marcados** y se pueden desmarcar. El estado de «sugerido» **no se dibuja en el botón** (sin insignia ni punto); se indica en la línea de texto.
  - **Tooltip:** cada botón envuelto en `Tooltip` / `TooltipTrigger asChild` / `TooltipContent` (`ui/tooltip.tsx`) con el nombre del alérgeno (el mismo texto que el `aria-label`). Se muestra al pasar el ratón y al enfocar con teclado (Radix). `side="top"`. El tooltip es un refuerzo: la información no depende de él (en móvil no hay hover).
  - **Línea de texto debajo** (siempre visible, `text-[13px] text-muted-foreground`, `aria-live="polite"`, `id="{id}-resumen"`, referenciada por `aria-describedby` del grupo):
    - Con marcados: los nombres en orden del catálogo, separados por coma y cuyo primero lleva mayúscula, p. ej. «Gluten, Lácteos». Si alguno de los marcados es sugerido por la IA y siguen marcados, se añade al final «(sugeridos por la IA)» si son todos los marcados, o marca cada uno sugerido: «Gluten (sugerido por la IA), Lácteos» cuando hay mezcla de sugeridos y manuales. Regla: cada nombre sugerido que sigue marcado lleva « (sugerido por la IA)»; si **todos** los marcados son sugeridos y hay más de uno, se escribe una sola vez al final: «Gluten, Lácteos (sugeridos por la IA)». Ejemplos: un solo sugerido «Gluten (sugerido por la IA)»; mezcla «Gluten (sugerido por la IA), Huevos».
    - Icono: la línea va precedida de `SparklesIcon` (`aria-hidden`, `size-3.5`, `text-primary`) solo cuando hay algún sugerido marcado.
    - Sin ninguno marcado: «Sin alérgenos marcados» (si la IA había sugerido alguno y la persona los ha desmarcado, el texto es el mismo; el aviso general de revisión ya cubre la responsabilidad).
    - Esto cumple la regla 7 (icono + texto siempre) también en móvil: cada alérgeno marcado se ve como icono en el botón + su nombre en la línea.
  - `AllergenSelector` conserva la prop `suggested` por compatibilidad pero la revisión ya no la usa; la implementación puede retirarla si no hay otros usos.
- **Añadir:** «Añadir plato» (`Button variant="secondary"` con `PlusIcon`; añade un plato vacío y enfoca su nombre) al final de cada categoría; «Añadir categoría» (borde discontinuo, 48 px, estilo de «Nueva categoría» de `CategoryList`) al final de la lista. Sin reordenar.
- **Validación:** nombre vacío (categoría o plato) o precio inválido bloquean. «Importar» queda habilitado y valida al pulsar: marca `error` «Escribe el nombre.» o «Escribe un precio válido, por ejemplo 9,50.», despliega la categoría afectada, desplaza la lista hasta el primer error, lo enfoca y muestra `StatusAlert tone="error"` en la barra fija: «Hay {n} filas con errores. Corrígelas o quítalas para poder importar.» Una categoría sin platos se descarta sola al importar. Si no queda ningún plato, el botón se desactiva y se muestra el estado vacío. Precio vacío no bloquea.
- **Botones (barra fija):** «Cancelar» (`secondary`) y «Importar {m} platos» (singular «Importar 1 plato», `default`). **Pulsarlo no llama a la API: abre la confirmación (paso 4).** Mientras se guarda (ver paso 4), los campos van deshabilitados (`fieldset disabled` sobre la lista, sin ser el contenedor de scroll).
- **Estados del paso 3:**
  - Vacío: `EmptyState` «No queda nada por importar» / «Has quitado todas las categorías. Añade una o vuelve a empezar con otras fotos.» con «Añadir categoría» y «Empezar de nuevo» (vuelve al paso 1 con las fotos), dentro de la lista con scroll.
  - Error al importar: `StatusAlert tone="error"` en la barra fija con el mensaje de `mapApiError`; se queda en el paso 3 con lo editado intacto y se puede reintentar.
  - Sin permiso (`not_owner`): «No tienes permiso para importar la carta.»

#### Paso 4 · Confirmación destructiva de la sustitución
Siempre aparece al pulsar «Importar», incluso con la carta vacía. Es un `ConfirmDialog` (AlertDialog; foco inicial en «Cancelar») controlado, encima del paso 3. Ancho del `AlertDialogContent` estándar; en móvil es un diálogo centrado (no pantalla completa).
```
⚠ ¿Sustituir tu carta actual?
Se borrará toda tu carta actual (4 categorías y 23 platos)
y se sustituirá por la importada. No se puede deshacer.
Se importarán 3 categorías y 14 platos.
[Cancelar]            [Borrar mi carta e importar]
```
- **Título:** «¿Sustituir tu carta actual?»
- **Descripción (texto exacto):** «Se borrará toda tu carta actual ({N} categorías y {M} platos) y se sustituirá por la importada. No se puede deshacer.» Con singular («1 categoría», «1 plato») y cero («0 categorías y 0 platos» se muestra tal cual con carta vacía, con el mismo aviso). Si los recuentos no están disponibles en la página, se omite el paréntesis: «Se borrará toda tu carta actual y se sustituirá por la importada. No se puede deshacer.» Los recuentos salen de los datos ya cargados de la Carta (suma de categorías y de platos de `MenuEditor`); no hay llamada extra.
- **Línea secundaria** (`text-muted-foreground`): «Se importarán {a} categorías y {m} platos.» Y una segunda: «No se tocan tu logo, tus ajustes, tu diseño ni tu QR.»
- **Botones:** «Cancelar» (`AlertDialogCancel`, foco inicial; vuelve a la revisión sin cambios) y «Borrar mi carta e importar» (`Button variant="destructive"`, 48 px). El orden es el de `ConfirmDialog` (cancelar primero) para no inducir pulsaciones accidentales.
- **Al confirmar:** botón con `Spinner` («Borrar mi carta e importar» se mantiene, `disabled`, `aria-busy`) y «Cancelar» desactivado; no se puede cerrar con Esc ni clic fuera (comportamiento de `ConfirmDialog`). La server action llama a `POST …/menu/import` con `confirm_replace: true`.
- **Éxito:** cierra la confirmación y el diálogo principal (paso 5).
- **Error:** se cierra la confirmación, el paso 3 muestra `StatusAlert tone="error"` con el mensaje; la carta anterior sigue intacta (la API es atómica), y se puede reintentar. Para `import_too_large` el texto sugiere quitar categorías o platos.
- **Cerrar sin confirmar:** Esc/«Cancelar» cierran solo la confirmación y se vuelve al paso 3. No se hacen llamadas de escritura.

#### Paso 5 · Resultado (toast)
No es una pantalla: se cierra el diálogo, el foco vuelve al botón que lo abrió (`useReturnFocus`; puede ser el de cabecera o el de `EmptyMenu`), la acción ya ha llamado a `revalidateMenu(businessId)` y se hace `router.refresh()`; se selecciona la primera categoría importada.
- **Toast** (`toast.success`, sin «Deshacer», porque la sustitución no es reversible): «Carta importada: {c} categorías y {d} platos.» (singular: «1 categoría», «1 plato»), con `description`: «Hemos sustituido tu carta anterior ({x} categorías y {y} platos borrados). Revisa los alérgenos y las descripciones.» Los valores salen del resultado de la API (`categories_created`, `dishes_created`, `categories_deleted`, `dishes_deleted`). Si `x` e `y` son 0: «Revisa los alérgenos y las descripciones.»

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
- **Scroll del paso 3:** rueda, trackpad, táctil y teclado (Re Pág/Av Pág, flechas, Tab) mueven solo la lista; la cabecera y la barra de acciones no se mueven; el fondo de la página no hace scroll (`overscroll-contain` y el bloqueo de Radix). La lista es alcanzable con teclado: al tabular a un campo fuera de vista se desplaza sola.
- **Editar:** campos controlados; nada se guarda. Enter en un campo de una línea no envía nada; solo el botón «Importar» avanza.
- **Alternar un alérgeno:** clic, toque, Enter o Espacio sobre el botón; cambia `aria-pressed`, el estilo marcado y la línea de texto (que se anuncia por `aria-live="polite"`). Tooltip con nombre al pasar el ratón o enfocar; en táctil el nombre se lee en la línea inferior.
- **Importar:** valida → abre la confirmación (paso 4) → solo «Borrar mi carta e importar» ejecuta la server action.
- **Descartar (paso 3):** Cancelar, X, Esc o clic fuera con ediciones abren `ConfirmDialog` «¿Descartar la importación?» / «Perderás lo que has revisado y no se guardará nada.» / «Descartar» (destructivo) y «Seguir revisando». Sin ediciones se cierra sin preguntar. En los pasos 1 y 2 se cierra sin preguntar. Cancelar en cualquiera de los pasos no hace llamadas de escritura.
- **Quitar fila:** toast «Deshacer» (`UNDO_DURATION`); el foco pasa a la fila siguiente o al botón «Añadir…».
- **Guardando:** el diálogo no se cierra (X `disabled`, clic fuera no cierra).
- **Pérdida de conexión al leer:** mismo camino que `ai_unavailable`: vuelve al paso 1 con el error.

## Accesibilidad
- Contraste AA con tokens (`primary`, `primary-soft`/`on-primary-soft`, `destructive`, `warning`, `muted-foreground` sobre `card`). Los alérgenos marcados no dependen solo del color: borde más grueso, `aria-pressed` y nombre en la línea de texto. El botón destructivo lleva texto explícito.
- Objetivos táctiles ≥ 44 px en móvil (`h-12` por defecto, iconos `size-11`, filas de colapsar `h-12`, botones de alérgeno `size-11` con separación `gap-2`).
- Foco visible (`ring-[3px] ring-ring`) en todos los controles, incluidos los botones de alérgeno y el `label` de subida (`has-[:focus-visible]`). Foco atrapado (Radix) y a título en cada cambio de paso. La confirmación destructiva empieza con el foco en «Cancelar».
- Lector de pantalla: `DialogTitle` cambia por paso y `DialogDescription` siempre existe (`sr-only` si no se ve); errores en `role="alert"`; avisos y progreso en `role="status"`/`aria-live="polite"`; la confirmación usa `AlertDialog` (`role="alertdialog"`) con la descripción asociada; miniaturas con `alt`; botones de icono con `aria-label` en castellano; campos con `Label`, ayudas y errores por `aria-describedby`; alérgenos: grupo etiquetado «Alérgenos», 14 botones con `aria-label` = nombre y `aria-pressed`, y línea de resumen en región `aria-live="polite"`; el tooltip no es la única vía al nombre.
- La zona con scroll es alcanzable con teclado (contiene controles tabulables) y no atrapa el foco.
- Movimiento: animación de barra indeterminada solo con `motion-safe:`.

## Fuera de alcance
- Modo «añadir» o fusionar con la carta existente; deshacer la sustitución o copia de seguridad de la carta anterior.
- Traducir lo importado a otros idiomas; editar por idioma.
- Reordenar o arrastrar categorías y platos; mover platos entre categorías.
- PDF, URL, fotos de platos, comparar precios, historial, cuotas o consentimiento.
- «Según mercado» y ocultar o agotar platos durante la revisión (entran visibles y disponibles).
- Vista de miniaturas a pantalla completa.
- Cambiar el selector de alérgenos del formulario de plato (solo cambia el de la revisión de la importación).

## Lista para el validator
1. `MenuEditor` recibe `canImport` y solo muestra «Importar desde foto» si es `true`; staff no lo ve (ni deshabilitado) en cabecera, móvil ni `EmptyMenu`.
2. Cabecera ≥ 768 px: `Button variant="secondary"` con texto; móvil: botón de icono con `aria-label="Importar desde foto"`; nada < 44 px en móvil.
3. El diálogo está en `components/menu-editor/` y usa `Dialog`, `useReturnFocus`, `StatusAlert`, `TextField`/`TextAreaField`/`SelectField`, `Tooltip` (ya existente) y `ConfirmDialog`; de shadcn solo se añade `progress`.
4. Paso 1: aviso de privacidad visible antes de «Leer carta»; `input type="file" multiple accept="image/png,image/jpeg,image/webp"`; «Fotos elegidas: n de 6»; `aria-label="Quitar la foto n"`; «Leer carta» desactivado sin fotos; máximo 6.
5. Paso 2: «Esto puede tardar hasta un minuto», `role="progressbar"`, botón principal `disabled` con `Spinner` y «Leyendo…», «Cancelar» activo, animación en `motion-safe`.
6. Paso 3: «Idioma de la carta» con los 8 idiomas y el detectado preseleccionado; el valor elegido es el que se envía; precio en euros con coma; aviso «Revisa los alérgenos antes de importar» siempre visible; aviso si `truncated`.
7. **Scroll del paso 3:** `DialogContent` pasa a `flex flex-col overflow-hidden` con `max-h-[calc(100dvh-2rem)]` en ≥ 640 px (diálogo de 720 px) y `h-dvh` a pantalla completa en móvil; la cadena de contenedores hasta la lista es `flex flex-col min-h-0`; la lista tiene `min-h-0 flex-1 overflow-y-auto` y es el único elemento que hace scroll (el `fieldset disabled` no es el contenedor de scroll); la cabecera y la barra de acciones (con «Cancelar» e «Importar») son `shrink-0` y siempre visibles, también con muchas categorías y platos; la barra respeta `env(safe-area-inset-bottom)`.
8. **Alérgenos de la revisión:** los 14 como fila de `<button type="button">` de solo icono, `size-11` (44 px), que se ajustan en una o varias líneas (`flex-wrap`), cada uno con `aria-label` = nombre del alérgeno, `aria-pressed` correcto y `Tooltip` con el nombre al pasar el ratón y al enfocar; siempre visibles (sin plegar). Debajo, línea de texto con los marcados («Gluten, Lácteos»), con «(sugerido/s por la IA)» para los sugeridos que siguen marcados, y «Sin alérgenos marcados» si no hay ninguno. Los sugeridos de la IA salen marcados y se pueden desmarcar. No hay insignia «Sugerido por la IA» por chip.
9. Validación: «Escribe el nombre.» bloquea; precio vacío no; botón «Importar {n} platos».
10. **Pulsar «Importar» no llama a la API: abre siempre el `ConfirmDialog` «¿Sustituir tu carta actual?» (también con la carta vacía)** con el texto «Se borrará toda tu carta actual ({N} categorías y {M} platos) y se sustituirá por la importada. No se puede deshacer.» (sin paréntesis si no hay recuentos), foco inicial en «Cancelar» y botón `variant="destructive"` «Borrar mi carta e importar».
11. Solo ese botón llama a la server action de importación (con `confirm_replace: true`); «Cancelar» o Esc en la confirmación vuelve a la revisión sin llamadas; error de importación se ve en el paso 3 con los datos intactos.
12. Cancelar/cerrar sin ediciones no llama a ninguna acción; con ediciones pide «¿Descartar la importación?»; ningún componente del diálogo hace `fetch` a la API.
13. Quitar categoría o plato da toast con «Deshacer»; existen «Añadir plato» y «Añadir categoría».
14. Éxito: se cierra, `toast.success` «Carta importada: …» con los conteos del resultado, la Carta se refresca y `revalidateMenu` se llama en la server action. No aparece texto de «fusionadas».
15. Errores en castellano con `StatusAlert tone="error"` para `ai_unavailable`, `import_nothing_found`, `import_too_many_images`, `invalid_image_type`, `image_too_large`, `import_too_large`, `not_owner` y red; traducciones en `lib/errors.ts`.
16. Estados presentes: carta vacía con botón en `EmptyMenu`, paso 3 vacío, carga, error, confirmación y éxito; en móvil el paso 3 ocupa toda la pantalla.
17. Sin colores sueltos ni tamaños inventados, sin `dark:` ni hex; foco visible; todos los textos, `aria-label` y `sr-only` en castellano.
