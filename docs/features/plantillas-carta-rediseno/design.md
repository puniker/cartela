# Diseño · plantillas-carta-rediseno

## Objetivo de la experiencia
- **Cliente:** abre la carta (Mantel, Noche o Mañana) y ve lo que dice la página «07 · Carta pública» del diseño, sin cambiar el comportamiento actual.
- **Admin:** en `/panel/diseno` solo ve los controles que la plantilla elegida admite. Cambia de plantilla y los controles y la vista previa se actualizan al instante, en un solo paso, sin guardar antes.
- Ajustar, no rehacer: solo se corrige lo que difiere del export `design/rediseno/export/07-carta-publica/`. No se añaden pantallas ni rutas nuevas.

## Recorrido
1. El admin entra en `/panel/diseno` (Diseño). Ya existe.
2. Elige plantilla en la galería (Mantel, Noche, Mañana; las «Próximamente» no cambian).
3. Las tarjetas «Color del local» y «Letra de los títulos» muestran solo los controles que declara el manifiesto de esa plantilla. La vista previa en vivo (aside desde `lg`; hoja en móvil) los aplica.
4. Pulsa «Publicar diseño». Se guarda el borrador completo, incluidos los valores de parámetros ocultos, que no se tocan.
5. El cliente abre `/c/<slug>/<lang>` y ve la carta con solo los parámetros declarados.

## Pantallas

### 1. Diseño (`/panel/diseno`, entrada: tab bar «Diseño», raíl o barra lateral)
Cambia únicamente `components/design/design-editor.tsx` y `font-picker.tsx`. La disposición no cambia: columna de tarjetas + vista previa lateral desde `lg` (20 rem; `xl` hasta 460 px) y hoja de vista previa en móvil y tablet con `DesignSaveBar`.

Esquema (de arriba abajo, igual en móvil, raíl y escritorio; solo cambia la columna de la vista previa):
```
[ Plantilla ]                       (siempre)
[ Color del local ]                 (si declara primary, accent o background)
   Color del local (BrandColorPicker)     si primary
   Color de acento (AutoColorSelect)      si accent
   Color de fondo  (AutoColorSelect)      si background
[ Letra de los títulos ]            (si declara ≥ 1 letra)
[ Aviso «Esta plantilla no se personaliza» ]  (si no declara nada)
```

**Reglas de visibilidad (leen `manifest.editable`, nunca ids de plantilla):**
- «Color del local» (`BrandColorPicker`): solo si `primary`.
- «Color de acento»: solo si `accent`.
- «Color de fondo»: solo si `background`.
- La tarjeta «Color del local» no aparece si no declara ninguno de los tres. Si solo declara algunos (p. ej. Noche: color y acento), la rejilla `sm:grid-cols-2` muestra solo los presentes; con uno solo ocupa el ancho completo (`sm:grid-cols-1`).
- «Letra de los títulos» solo si hay valores permitidos. `FontPicker` recibe `allowed: readonly MenuFont[]` y pinta solo esas opciones (las de `FONT_OPTIONS` filtradas, en el mismo orden: Clásica, Moderna, Redondeada). La rejilla pasa a `sm:grid-cols-N` según el número (2 → `sm:grid-cols-2`, 3 → `sm:grid-cols-3`).
- Si no declara nada: se muestra una sola tarjeta `DesignCard` con `StatusAlert` (tono informativo, el existente en `components/common/status-alert`). No se montan los controles.
- El color de fondo ya no necesita `NOTICES.backgroundToned` ni la rama oscura de la ayuda: ninguna plantilla oscura expone fondo. Se pueden quitar si quedan sin uso; el texto `Automático: el fondo de la plantilla.` queda sin el sufijo « (oscuro)».
- La descripción de «Color del local» dice «Se usa en títulos, botones y detalles. Lo ajustamos para que siempre se lea bien.»; no cambia.

**Cambio de plantilla en el borrador:** los controles se montan o desmontan al instante (mismo estado `draft`). Los valores del borrador de parámetros ocultos se conservan en `draft` y se envían al guardar sin cambios; no se resetean a `null`. Si el `font` guardado no está permitido por la plantilla elegida, el `FontPicker` marca la letra por defecto de la plantilla (`headingFont`) como seleccionada en automático, sin modificar `draft.font`.

**Vista previa:** `previewDraft` solo incluye color, acento, fondo y letra si la plantilla los declara; los demás van como `null`/ausentes. Así la vista previa coincide con la carta pública.

**Componentes reutilizados:** `DesignCard`, `BrandColorPicker`, `AutoColorSelect`, `TemplatePicker`, `DesignPreview`, `DesignSaveBar`, `StatusAlert`, `FontPicker`, `Button`. No se añade ningún componente de shadcn ni tokens.

**Textos exactos** (los existentes no cambian). Nuevos:
- Aviso cuando la plantilla no declara ningún parámetro: título de tarjeta «Personalización», descripción «Esta plantilla no se personaliza.», alerta «{Nombre} tiene un diseño fijo: no hay color ni letra que cambiar.»
- Ayuda de letra con una sola opción (no se muestra «Usar la de la plantilla» si la única permitida ya es la de la plantilla): «{Nombre} usa una letra fija: {Nombre de la letra}.»
- Ayuda de letra en automático: se mantiene `autoFontLine` («Automático: la letra de Mantel (Clásica).»).
- Ayuda cuando el valor guardado no está permitido: «Tu letra elegida no se usa en {Nombre}; se muestra la de la plantilla. No se pierde.»

**Estados:**
- Cargando/guardando: `fieldset disabled` como hoy.
- Error de campo: `fieldErrors` solo se pinta en los controles visibles; un error de un campo oculto va al `generalError`.
- Sin catálogo de plantillas (`templates === null`): se usa la plantilla guardada resuelta y sus parámetros, como hoy.
- «Próximamente»: sin cambios; mientras se mira una, los controles siguen siendo los de la plantilla del borrador.
- Sin permiso: sin cambios (ya lo controla la ruta).

### 2. Carta pública (`/c/<slug>/<lang>`), vista previa y «Ver como cliente»
Server component; sin ids de plantilla en código común. Al derivar colores y letra se ignoran los parámetros no declarados y se usa `ground` y `headingFont` de la plantilla. Se ajusta cada plantilla al Pencil.

**Mantel** (restaurante; nodos ecEiO, gl1GR, xmNco, lrgDd)
- Pestañas de categoría fijas (sticky) bajo la cabecera, con objetivo táctil ≥ 44 px.
- Fila de plato: nombre, puntos guía de relleno hasta el precio y descripción debajo; foto pequeña opcional a la derecha (sin foto, la fila usa todo el ancho).
- Alérgenos con icono + texto, «Agotado» (`SoldOutBadge`) con la fila apagada.
- Fuente de títulos: Fraunces por defecto (serif); admite serif, rounded y sans.

**Noche** (bar de copas; nodos g6R8G, z50FyT, e2S5lP)
- Siempre oscura (`ground` #14101C, no editable). Portada con foto, vista de categoría y ficha de plato a pantalla completa con anterior/siguiente.
- Color del local como latón de acento; acento editable; letra editable (por defecto Big Shoulders vía `headingFont`).
- Sin control de fondo en Diseño; un fondo guardado se conserva y no se aplica.

**Mañana** (cafetería; se ajusta a sus nodos de la página 07)
- Se compara con su PNG (portada, categoría, ficha, idioma, final). Se corrige lo que difiera en espaciados, tamaños de tipo, radios (8/14/22) y colores derivados.
- Admite color, acento, fondo y letra como Mantel.

**Todas:** selector y hoja de idiomas con los 8 idiomas y fallback a `es`; carta vacía (`EmptyMenu`); aviso de textos sin traducir; pie «Carta digital hecha con Cartela» como último elemento; sin Radix; regla de islas y CSS del README.

**Estados de la carta:** con y sin fotos; vacía; plato agotado; plato sin traducir; idioma distinto del base con fallback a `es`; carta oculta (404 con `noindex`, sin cambios).

### 3. Miniaturas de plantilla (en `TemplatePicker`)
Solo se revisan las tres: `mantel/thumbnail.tsx`, `noche/thumbnail.tsx`, `manana/thumbnail.tsx`, para que reflejen la portada de cada plantilla ajustada. Las tarjetas «Próximamente» (con `ComingSoonBadge`) no cambian. Las miniaturas respetan los parámetros declarados: no pintan el fondo del negocio en Noche.

## Interacción
- Cambiar de plantilla: `onChange` actualiza `draft.template`; los controles aparecen o desaparecen y la vista previa se re-pinta en vivo. No hay confirmación ni toast.
- Cambiar color, acento, fondo o letra: actualiza el borrador y la vista previa en vivo; «Publicar diseño» se activa con `changeSummary`.
- «Usar la de la plantilla» pone `font = null`.
- Si un control desaparece con el foco dentro (por cambio de plantilla), el foco va a la plantilla marcada de la galería (`input[name="plantilla"]:checked`), igual que en `stopViewing`.
- Publicar: `updateBusinessSettingsAction` con el parche del borrador completo; toast existente «Diseño publicado. Tus clientes ya lo ven.». Descartar restaura el borrador guardado.
- Teclado: radios nativos con flechas; todos los controles con foco visible (`ring-ring`).

## Accesibilidad
- Contraste AA en todo el panel. En las cartas, texto ≥ 7:1 y secundario y principal ≥ 4.5:1 sobre el fondo fijo de la plantilla, incluida Noche (paleta oscura fija).
- Objetivos táctiles ≥ 44 px: pestañas de Mantel, selector de idioma, botones anterior/siguiente de Noche y filas de categoría; en el panel los botones y campos mantienen 48 px (`h-12`) y `Button size="xs"` `h-11 md:h-8`.
- Cuando una tarjeta o control aparece o desaparece, no se mueve el foco salvo el caso descrito. El `radiogroup` de letra conserva `aria-labelledby` y `aria-describedby`.
- Todo texto, `aria-label` y `sr-only` en castellano en el panel; en la carta, en el idioma elegido. Alérgenos siempre con icono + texto. «Agotado» con texto, no solo atenuado.

## Fuera de alcance
- Cartas nuevas (Escaparate, Deslizable, Pizarra, Terraza, Vermut, Mercado) y las tarjetas «Próximamente».
- Parámetros nuevos (fotos, densidad) y cualquier modelo de datos por plantilla.
- Cambios en API, `packages/shared`, visitas o traducción automática.
- Tests de píxeles. Se eliminan `templates/escaparate/` y `templates/deslizable/` (sin diseño).

## Lista para el validator
1. `MenuTemplateManifest` declara los parámetros editables, con todo desactivado por defecto; Mantel y Mañana declaran color, acento, fondo y letra (serif, rounded, sans); Noche declara color, acento y letra y no fondo.
2. `design-editor.tsx` no contiene ids `mantel`, `noche` ni `manana`; decide por el manifiesto. Con Noche no se renderiza `AutoColorSelect` de «Color de fondo»; con Mantel hay cuatro controles (color, acento, fondo, letra).
3. `FontPicker` solo pinta los valores permitidos y se reorganiza su rejilla según el número de opciones; mantiene `role="radiogroup"`, `aria-labelledby` y `Croquetas` en su letra.
4. El texto «Esta plantilla no se personaliza.» y la alerta de diseño fijo aparecen solo si no se declara nada.
5. El `previewDraft` omite los parámetros no declarados; la carta pública usa `ground` y `headingFont` en ese caso.
6. Un `font_family` no permitido se ignora (carta y selector) sin modificar `draft.font`; al guardar se envía el borrador sin alterar los valores ocultos.
7. Botones y campos del panel con `h-12`; botones `sm` `h-11 md:h-10`; sin hex sueltos ni tokens nuevos en `globals.css`.
8. Las tres miniaturas revisadas y las tarjetas «Próximamente» intactas con `ComingSoonBadge`.
9. En cada plantilla: alérgenos con icono y texto, «Agotado», selector de idiomas con 8 idiomas, carta vacía, aviso sin traducir y `MadeWithCartela` como último elemento.
10. Objetivos táctiles ≥ 44 px en clases de pestañas, idiomas y navegación de Noche.
11. `templates/escaparate/` y `templates/deslizable/` no existen y `rg "escaparate|deslizable" apps/web/src` no devuelve código.
12. Las diferencias aceptadas contra los PNG de la página 07 quedan anotadas en `docs/features/plantillas-carta-rediseno/`.
