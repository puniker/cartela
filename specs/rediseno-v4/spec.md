# Spec — Rediseño Cartela v4 (diseño de Pencil)

Estado (2026-12-12): **implementado y validado por QA** (lint, typecheck, tests de los 3 paquetes, build y e2e en verde; correcciones de accesibilidad aplicadas). Sin commitear. Responsable: PM. Las diferencias con lo previsto están en §8.
Fuente: `design/rediseno/cartela-rediseno.pen` (propuesta v4). Exportación para desarrollo, una imagen por pantalla y un HTML/CSS por página: `design/rediseno/export/` (índice en `export/INDEX.txt`: `<carpeta>/<id>.png | <nombre de la pantalla>`). **Las imágenes mandan sobre el HTML**; el HTML sirve para medir (tamaños, radios, colores, pesos).

## 1. Objetivo

Implementar por completo el rediseño: marca, sistema visual, landing y legales, acceso y onboarding, panel (escritorio, móvil y tablet) y carta pública con las plantillas nuevas **Mantel**, **Noche** y **Mañana**. **Sin modo oscuro** (petición del usuario).

## 2. Decisiones

| # | Decisión |
|---|---|
| D1 | **Solo tema claro.** Se quitan `next-themes`, `ThemeProvider`, `ThemeToggle`, `ThemeToggleButton`, el bloque `.dark` de `globals.css`, el `@custom-variant dark` y todas las utilidades `dark:`. En «Más» (móvil) desaparece la fila «Tema»; en la barra lateral desaparece el botón de la luna. Las pantallas «modo oscuro» del diseño no se implementan. La plantilla Noche sigue siendo oscura (es su paleta fija, no un tema). |
| D2 | **Tokens** = variables de Pencil en modo `claro` (§3). Tipografías: **Bricolage Grotesque** (titulares, `font-display`) y **Hanken Grotesk** (UI, `font-sans`). Se retiran Geist, Geist Mono y Lora del panel. |
| D3 | **Visitas: solo «Próximamente».** En la barra lateral y en «Más» aparece «Visitas» con la `InsigniaProximamente`, igual que «Equipo», sin enlace activo (o a una página que muestre el estado «Próximamente»). La tarjeta «Visitas a tu carta» de Inicio **no** se muestra (escritorio: la columna derecha queda solo con «Tu carta»; móvil: la rejilla Visitas/Traducciones pasa a una sola tarjeta de Traducciones). Nada de backend de visitas. «Platos más abiertos» queda fuera. |
| D4 | **Agotados con hora y reinicio diario** (backend, §4). «Agotado desde las 14:10» usa `sold_out_at`. El interruptor «Volver a poner todo disponible cada mañana a las 6:00» guarda `daily_reset_enabled` del negocio. |
| D5 | **Plantillas:** `mantel`, `noche`, `manana` sustituyen a `clasica`, `moderna`, `minimal`. Los negocios existentes pasan a `mantel`. Por defecto: `mantel`. `pizarra`, `terraza`, `vermut` y `mercado` quedan en el catálogo como `is_premium = 1` y en la UI salen con «Próximamente» (no se pueden aplicar). |
| D6 | **«Más plantillas · Próximamente»:** tarjetas con miniatura estática. No hay vista previa real de esas cuatro (no están diseñadas, salvo Pizarra a medias): al pulsar, la vista previa muestra un aviso «Próximamente» en lugar de la carta. La barra inferior «Estás viendo… / Volver a Mantel / Usar Pizarra (deshabilitado)» sí se implementa. |
| D7 | **Letra de los títulos** (Clásica / Moderna / Redondeada = `font_family` `serif` / `sans` / `rounded`, sin cambios en BD). Cada plantilla mapea las tres a sus tipos: serif → Fraunces, rounded → Nunito, sans → la display propia de la plantilla (Noche: Big Shoulders; Mantel y Mañana: Bricolage Grotesque o Hanken Grotesk en negrita). Con `null` («automático») cada plantilla usa la suya: Mantel serif, Noche sans (Big Shoulders), Mañana rounded. |
| D8 | **Datos que el diseño enseña y no existen:** no se inventan campos. Iconos de categoría en Noche y Mañana: se deducen del nombre en castellano con un mapa de palabras clave (cócteles, gin, vermut, sin alcohol, picar, desayunos, zumos, bowls, cafés, postres, vinos, cervezas, pintxos, raciones, carnes, pescados, ensaladas…) y, si no casa ninguna, un icono genérico. Subtítulo de la cabecera: `location`. El bloque «El de siempre» (combo destacado) de Mañana, el saludo y el horario de Noche no se implementan. |
| D9 | **Pie «Carta digital hecha con Cartela»** en todas las plantillas y estados, último elemento de la página, con los textos en 8 idiomas del diseño (en euskera el enlace va al principio). «Cartela» enlaza a la landing. No se menciona en el panel. |
| D10 | **Carta · Idiomas** pasa a ser la pestaña «Idiomas» de `/panel/carta` (componente «Pestañas Carta»). `/panel/idiomas` redirige a `/panel/carta?pestana=idiomas` (o la ruta que se elija, siempre con redirección). El selector «Si el móvil del cliente está en otro idioma · Mostrar la carta en» edita `default_language`. |
| D11 | **Duplicar plato** (botón en editar plato): endpoint nuevo en la API (§4). La copia va justo debajo del original, con «(copia)» en el nombre castellano, misma foto copiada a su propia clave y mismos alérgenos. |
| D12 | **Filtros de la carta** (Todos, Agotados, Sin foto, Sin traducir) y buscador: en cliente sobre los datos ya cargados. «Sin traducir» = le falta el nombre en algún idioma activo. |
| D13 | **Navegación del panel:** escritorio ≥ 1024 px barra lateral (272 px) · tablet 768–1023 px raíl de iconos (96 px) · móvil < 768 px tab bar inferior con Inicio, Carta, Diseño, QR y Más. «Más» es una página `/panel/mas` (solo visible en móvil; en escritorio redirige a `/panel`). |
| D14 | Se mantiene la vista previa real por iframe (`/vista-previa`, spec `plantillas-carta-v2` §8) y el sistema de plantillas escalable (`templates/README.md`). La carpeta `templates/lista/` se elimina cuando estén las tres nuevas. |
| D15 | Se respetan todas las reglas del `CLAUDE.md`: textos en castellano, objetivos táctiles ≥ 44 px en móvil, foco visible, AA, carta pública rápida y sin Radix, alérgenos icono + texto, nada de pagos. |

> **D3 sustituida el 2026-12-12 por `specs/visitas/spec.md`:** Visitas está implementada (tarjeta en Inicio y página `/panel/visitas`) y ya no lleva «Próximamente».

## 3. Tokens (modo claro de Pencil)

| Token Pencil | Valor | Token CSS (shadcn) |
|---|---|---|
| bg | #F4F6FB | `--background` |
| surface | #FFFFFF | `--card`, `--popover` |
| surface-2 | #EEF1F8 | `--muted`, `--secondary` |
| border | #DCE1EC | `--border`, `--input` |
| border-strong | #B9C1D6 | `--border-strong` (nuevo) |
| text | #121A3A | `--foreground`, `--card-foreground` |
| text-2 | #4A5372 | `--muted-foreground` |
| primary | #2340D0 | `--primary`, `--ring` |
| primary-hover | #1A31A8 | `--primary-hover` (nuevo) |
| on-primary | #FFFFFF | `--primary-foreground` |
| primary-soft | #E8ECFF | `--primary-soft` / `--accent` |
| on-primary-soft | #1A31A8 | `--on-primary-soft` / `--accent-foreground` |
| accent | #F6B321 | `--brand-accent` (nuevo; amarillo de marca) |
| on-accent | #121A3A | `--on-brand-accent` |
| accent-soft | #FFF4D6 | `--warning-soft` |
| on-accent-soft | #7A4F00 | `--warning-foreground` |
| danger | #C62D1F | `--destructive` |
| danger-soft | #FDECEA | `--destructive-soft` |
| success | #1E7A46 | `--success` |
| success-soft | #E6F4EC | `--success-soft` |
| focus | #2340D0 | `--ring` |
| control-off | #7C859F | `--control-off` (interruptor apagado) |
| toast-bg | #121A3A | `--toast` |
| r-sm / r-md / r-lg / r-pill | 8 / 14 / 22 / 999 px | `--radius-sm/md/lg`, `rounded-full` |

Los nombres exactos los fija la tarea de fundación (F1) y los documenta en `design/sistema-visual.md`. Las demás tareas usan solo clases de esos tokens.

## 4. Contrato de backend (tarea B1)

Migración `apps/api/db/migrations/V5__rediseno_v4.sql`:
- `templates`: inserta `mantel` (Mantel, «Restaurante», pos. 1), `noche` (Noche, «Bar de copas», 2), `manana` (Mañana, «Cafetería y zumos», 3) con `is_premium = 0`; `pizarra` (Taberna), `terraza` (Chiringuito), `vermut` (Bar de barrio), `mercado` (Casa de comidas) con `is_premium = 1`, pos. 4–7. Pasa los negocios de `clasica|moderna|minimal` a `mantel` y borra esas tres filas. El `DEFAULT 'clasica'` de `businesses.template_id` no debe romper nada (la API siempre fija la plantilla al crear, con `DEFAULT_TEMPLATE_ID = "mantel"` en shared; o se reconstruye la tabla si hace falta).
- `dishes.sold_out_at TEXT NULL` (ISO UTC). Se fija al pasar `is_available` de 1 a 0 y se pone a `NULL` al volver a 1.
- `businesses.daily_reset_enabled INTEGER NOT NULL DEFAULT 0` (bool). Hora fija 06:00 `Europe/Madrid`.

API (y esquemas en `packages/shared`, OpenAPI y `specs/backend-propio/plan.md`):
- Platos en respuestas del panel: `sold_out_at: string | null`.
- Negocio (`GET /v1/me`, `PATCH /v1/businesses/:id` o el que corresponda): `daily_reset_enabled: boolean`, editable por quien tenga el permiso de disponibilidad.
- `POST /v1/businesses/:businessId/dishes/:dishId/duplicate` → 201 con el plato nuevo (D11). Mismos guards que crear plato.
- Tarea programada en el proceso de la API (sin dependencias pesadas): cada minuto o a la hora en punto comprueba si en Madrid son ≥ 06:00 y no se ha ejecutado hoy para ese negocio, y pone `is_available = 1, sold_out_at = NULL` en los platos agotados de los negocios con `daily_reset_enabled = 1`. Idempotente y segura con reinicios (guarda `last_daily_reset_on` por negocio o equivalente). La web no puede revalidar la caché de la carta desde la API: la carta pública debe seguir siendo fresca → la API expone en la respuesta pública lo necesario o la web revalida la etiqueta `menu:<id>` con `revalidate` temporal. **Decisión B1:** la carta pública (`getPublicMenu`) añade `cacheLife` que caduque a las 06:01 de Madrid o, más simple, la API llama a un webhook de revalidación de la web (`POST /api/revalidate` con `X-Internal-Key`). El backend propone la opción y la documenta.

## 5. Reparto

### Fase 1 (en paralelo)
- **F1 · web-developer · Fundación**: tokens y tipografías (§3, D2), quitar el modo oscuro (D1), reestilizar los componentes de `components/ui/` según «02 · Sistema» (botones primario, secundario, fantasma, peligro, acento e icono; etiquetas; campos normal/foco/error; interruptor; casilla; chip de alérgeno; pestañas de idioma; avisos; diálogo; estado vacío; toasts), componentes propios de marca y sistema (`Logo` símbolo y horizontal, `InsigniaProximamente`, `PestanasCarta`), y el **shell del panel** (barra lateral, raíl de tablet, tab bar móvil, página «Más», «Visitas» próximamente) — D3, D13.
- **B1 · backend-developer**: §4.
- **A1 · designer**: assets de marca desde Pencil a `apps/web/public` y `src/app` (símbolo y logotipo en SVG, favicon, `icon.png`, `apple-icon.png`, imagen OG), y fotos del banco para landing y onboarding optimizadas en WebP.

### Fase 2 (en paralelo, tras F1; cada una solo toca sus carpetas)
- **W1 · Landing y legales**: `app/page.tsx`, `components/marketing/`, `app/(legal)/`.
- **W2 · Acceso y onboarding**: `app/(auth)/`, `app/auth/`, `app/onboarding/`, `components/business/`, `app/invitacion/`.
- **W3 · Panel · Inicio y Carta**: `app/panel/page.tsx`, `app/panel/carta/`, `app/panel/idiomas/`, `components/menu-editor/`, `components/allergens/` (panel). Depende de B1 para agotados, reinicio y duplicar.
- **W4 · Panel · Diseño, QR, Ajustes, Equipo**: `app/panel/diseno/`, `app/panel/qr/`, `app/panel/ajustes/`, `app/panel/equipo/`, `components/design/`, `components/qr/`, `components/settings/`.
- **W5 · Carta pública**: `components/public-menu/`, `app/c/`, `lib/public-menu/`, `lib/menu-colors.ts`, `app/vista-previa/` (solo si hace falta). Depende de B1 para los ids de plantilla.

### Fase 3
- **QA**: lint, typecheck, tests de web/api/shared, build de la web, revisión visual frente a `export/` y criterios de §6.

## 6. Criterios de aceptación

1. `pnpm lint && pnpm typecheck` y los tests de los tres paquetes pasan; `pnpm --filter @cartela/web build` compila.
2. No queda ninguna referencia a `next-themes`, `dark:` ni `.dark` en `apps/web/src` (salvo la paleta fija de la plantilla Noche, con `data-theme-scope`).
3. Cada pantalla de `export/` (salvo las de modo oscuro y Visitas con datos) tiene su equivalente y se parece al diseño en estructura, jerarquía, colores, tipografía, radios y espaciados, en 390 px, 1180 px y 1440 px.
4. Mantel, Noche y Mañana se ven como en «07 · Carta pública», con estados (agotado, sin foto, sin traducir), hoja de idiomas, fichas y pie «hecha con Cartela» en 8 idiomas; Noche siempre oscura.
5. Marcar agotado guarda la hora y se ve «desde las HH:MM» en Inicio; el interruptor de reinicio diario se guarda y a las 06:00 de Madrid los agotados vuelven a estar disponibles y la carta pública lo refleja.
6. Duplicar plato funciona y respeta `business_id`.
7. Equipo aparece con «Próximamente» y no navega a funcionalidad inexistente. (Visitas también, hasta que el 2026-12-12 `specs/visitas/spec.md` sustituyó a D3.)
8. Accesibilidad: AA en todos los textos, objetivos táctiles ≥ 44 px en móvil, foco visible, `aria-label` en castellano.

## 7. Riesgos

- Hay trabajo sin commitear de `plantillas-carta-v2` y del QR en el árbol: nadie lo revierte; se construye encima.
- Varios agentes en el mismo árbol de trabajo: cada tarea toca solo sus carpetas; los cambios en ficheros comunes (`globals.css`, `app/layout.tsx`, `components/ui/`, `packages/shared`) los hace solo su dueño (F1 o B1) o se piden al PM.
- Fuentes nuevas (Bricolage, Hanken, Fraunces, Big Shoulders, Nunito): en la carta pública, solo las de la plantilla activa y con `preload` mínimo para no pasar de 2 s en 4G.

## 8. Desviaciones y decisiones durante la implementación

| # | Tema | Qué se hizo y por qué |
|---|---|---|
| 1 | Carta oculta | La API no devuelve un error: `GET /v1/public/menus/:slug` responde `200` con `status: "unpublished"` y solo nombre, logo, color e idioma por defecto del local (para que la web cachee el estado y lo invalide con `menu:<id>`). La web pinta «Carta no disponible» con respuesta **404** y `noindex`. Detalle: `specs/backend-propio/plan.md` §6.5. |
| 2 | Barra lateral del panel | Desde **1280 px** (`xl`), no desde 1024 (D13). El raíl de iconos cubre 768–1279 px, que incluye la tablet horizontal del diseño (1180 px). |
| 3 | Borde de los campos | `border-strong`/`input` = **#808EB4** en lugar de #B9C1D6 de Pencil, que no llega a 3:1 (WCAG 1.4.11). Mismo matiz, más oscuro. `design/sistema-visual.md` §3.3. |
| 4 | Logo del local | Se cambia en **Ajustes** (datos del local), no en Diseño. |
| 5 | Controles del QR | Simplificados respecto al editor anterior. Los diseños de QR guardados no se tocan: los valores que ya no se pueden editar se conservan tal cual. |
| 6 | QR por defecto | Lleva el símbolo de Cartela en el centro (`icon_preset: "cartela"` en `DEFAULT_QR_DESIGN`). |
| 7 | Letra `sans` en Mantel y Mañana | Es Hanken Grotesk en negrita (la del cuerpo, sin descarga extra), no Bricolage Grotesque (D7). En Noche es Big Shoulders. |
| 8 | Datos que la API no tiene | No implementados: sugerencias de slug libre en el onboarding, porcentaje de subida de imágenes, «última edición hace N min» y saludo con el nombre del usuario. Se añadirán si la API llega a exponer esos datos. |
| 9 | Textos en euskera y gallego | Redactados (carta pública, pie «hecha con Cartela», estados), pendientes de revisión por hablante nativo. |
| 10 | Preguntas frecuentes de la landing | Redactadas por el equipo (no venían cerradas en el diseño); pendientes de revisión. |
| 11 | «Ver como cliente» | Vive en `/vista-previa/cliente`, fuera del shell del panel: la carta real a pantalla completa en un iframe, con barra superior, QR y aviso si la carta está oculta. Accesible para cualquier miembro del local. |
| 12 | Rutas del panel | Idiomas vive en `/panel/carta/idiomas` (D10; `/panel/idiomas` redirige). Las categorías se crean y editan en un diálogo de la Carta y `/panel/carta/categorias/*` redirige. Visitas y Equipo son páginas «Próximamente» (`/panel/visitas`, `/panel/equipo`). Visitas: sustituido el 2026-12-12 por `specs/visitas/spec.md` (ya es la página de estadísticas). |
