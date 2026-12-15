# Plantillas de la carta pública

Versión 4 (12-12-2026): rediseño Cartela v4. Plantillas **Mantel** (por defecto), **Noche** y **Mañana**; **Pizarra**, **Terraza**, **Vermut** y **Mercado** como «Próximamente». Sustituye a la versión 3.1 (Clásica, Moderna y Minimal, retiradas en la migración V5; ver §5).

- Decisiones: [`specs/rediseno-v4/spec.md`](../specs/rediseno-v4/spec.md) (D5 plantillas, D6 «Próximamente», D7 letra de los títulos, D8 iconos de categoría, D9 pie «hecha con Cartela»).
- Contrato del sistema de plantillas (sigue vigente): [`specs/plantillas-carta-v2/spec.md`](../specs/plantillas-carta-v2/spec.md) §3 y §4bis. Guía para añadir una: [`templates/README.md`](../apps/web/src/components/public-menu/templates/README.md).
- Diseño: `design/rediseno/export/07-carta-publica/` (Pencil, página «07 · Carta pública»).
- API: `GET /v1/public/menus/:slug` ([`specs/backend-propio/plan.md`](../specs/backend-propio/plan.md) §6.2 y §6.5).
- Implementación: `src/components/public-menu/` (`public-menu.tsx`, `shared/`, `templates/<id>/` con su `manifest.ts`), `src/lib/public-menu/` (normalización, view-model, textos, iconos de categoría, `template.ts`), `src/lib/menu-colors.ts`.

## Índice

1. Común a todas las plantillas
2. Color del negocio con AA sobre la paleta de la plantilla
3. Mantel, Noche y Mañana
4. Plantillas «Próximamente»
5. Obsoleto: Clásica, Moderna y Minimal
6. Galería de plantillas en el panel
7. Textos fijos en los 8 idiomas
8. Pendiente

---

## 1. Común a todas las plantillas

Ruta: `/c/[slug]` → reescrita a `/c/[slug]/[lang]` (`proxy.ts`).

### 1.1 Estructura

`PublicMenu` (`public-menu.tsx`) prepara los datos (plantilla efectiva, colores derivados con su paleta, `view` y textos) y despacha con el registro diferido `templates/registry.ts` (un `React.lazy` por manifiesto). Cada plantilla es un componente universal (sin `"use client"` en la raíz, síncrono y sin datos propios): se pinta en el servidor en `/c/...` y en el cliente dentro de la vista previa de Diseño.

Raíz común (`shared/menu-root.tsx`):

```
<div id="carta" class="pm" data-template="mantel|noche|manana" data-menu-colors data-theme-scope="light|dark"
     data-menu-font="serif|sans|rounded" data-menu-body lang="{lang}" style="--menu-*: …">
  … cabecera, navegación y contenido propios de la plantilla …
  pie (§1.8): MenuFooter o aviso de alergias, y MadeWithCartela siempre al final
</div>
```

Piezas comunes en `shared/`: `MenuRoot`, `BusinessMark` (logo o monograma), `LanguagePill` + `LanguageSheet` (§1.3), `CategoryIcon` (§1.7), `DishPrice`, `AllergenList`, `SoldOutBadge`, `UntranslatedItem` y `UntranslatedNote` (§1.6), `AllergyNotice`, `EmptyMenu`, `MenuFooter`, `MadeWithCartela`, `MenuEnhancements` y `menu-views.ts`.

### 1.2 Reglas generales

- **Sin Radix** ni componentes interactivos de shadcn (se permiten `Badge` y `Card`).
- **Sin tema.** La carta no sigue el claro u oscuro del dispositivo ni tiene botón de tema: cada plantilla tiene su paleta fija (§2) y la raíz fuerza su tono con `data-theme-scope`. Noche es siempre oscura.
- **Todo funciona sin JS.** Las hojas y pantallas (`data-pm-view="sheet|screen"`) se abren con enlaces `#<id>` y `:target`. `MenuEnhancements` (única isla común) añade: foco, Escape, `inert` y «atrás» en las vistas, resaltar la categoría activa al hacer scroll, guardar la cookie `carta_lang` al elegir idioma y ocultar las fotos rotas.
- Todos los platos están en el HTML del servidor, aunque vayan dentro de una vista cerrada.
- Fotos con `next/image` y `sizes`; solo la primera foto visible se precarga.
- Fuentes de títulos con `preload: false`: solo se descarga la que se pinta. Cuerpo siempre en Hanken Grotesk.
- Objetivos táctiles de 44 px como mínimo; foco visible con anillo de 3 px.
- Sin precios con IVA, sin avisos legales del local, sin botones de pedir ni pagar.

### 1.3 Selector de idioma: píldora y hoja

- **Píldora** (`LanguagePill`, 44 px): globo, código del idioma actual y flecha. Es un enlace a `#idiomas` que abre la hoja. `tone="photo"` sobre una foto con degradado (texto blanco fijo).
- **Hoja** «Idioma de la carta» (`LanguageSheet`, diseño `gl1GR`): un enlace por idioma activo (`/c/{slug}/{code}`, con `hreflang` y `lang`), con el código en una caja y el nombre del idioma en su lengua; el actual va marcado con el color del negocio y un check. Nota al pie: «Los alérgenos están traducidos de forma oficial. Los platos los traduce {local}.»
- Con un solo idioma activo no aparecen ni la píldora ni la hoja.
- Ya no hay banderas en la carta (sí en el panel).

### 1.4 Plato

Contenido común (la maqueta la pone cada plantilla, §3):
1. **Nombre** en la letra de títulos (§3.4), sin truncar (`overflow-wrap: anywhere`).
2. **Precio** (`DishPrice`), `tabular-nums`, sin partir. Formato §1.4.1.
3. **Descripción** opcional, `muted-foreground`.
4. **Alérgenos** (`AllergenList`): chips con icono + texto en el idioma de la carta, en el orden oficial; toman el color del texto que los rodea. Sin alérgenos no se pinta nada (nunca «Sin alérgenos»).
5. **Foto** opcional, decorativa (`alt=""`).

#### 1.4.1 Formato de precio

```ts
// es-ES en todos los idiomas y siempre con dos decimales, como el panel (`formatPrice` de lib/format).
formatMenuPrice(null)  → texts.marketPrice   // «Según mercado»
formatMenuPrice(3)     → "3,00 €"
formatMenuPrice(3.5)   → "3,50 €"
formatMenuPrice(1250)  → "1250,00 €"         // es-ES no agrupa 4 cifras
```

### 1.5 Agotados

- La API pública envía todos los platos de las categorías visibles con `is_available` (nunca `sold_out_at`); `normalizePublicMenu` lo convierte en `dish.soldOut`.
- Un plato agotado se ve con la etiqueta «Agotado» (`SoldOutBadge`: `bg-foreground text-background`, ≥ 7:1 en claro y en oscuro), el texto en `muted-foreground` y la foto apagada (opacidad 40–60 % según plantilla). El estado nunca va solo por color.
- Con el reinicio diario activado, a las 06:00 (Europe/Madrid) los agotados vuelven a estar disponibles y la API avisa a la web para revalidar la carta (plan §6.4).

### 1.6 Textos sin traducir

- Si en el idioma pedido falta el nombre o la descripción, se muestra el castellano en ese elemento con `lang="es"`.
- En el plato: nota «Sin traducir · se muestra en castellano» (`UntranslatedItem`).
- Al principio del contenido, si hay algún texto en castellano por falta de traducción y el idioma no es `es`: nota general (`UntranslatedNote`).

### 1.7 Iconos de categoría

No hay campo de icono en la BD (D8). `lib/public-menu/category-icons.ts` deduce el icono del nombre en castellano (normalizado: minúsculas, sin tildes) con reglas de palabras clave en orden (gana la primera): infantil, sin alcohol, cócteles, gin, vermut, cervezas, vinos, copas, zumos, refrescos, cafés, tés, desayunos, tostadas, bollería, bowls, postres, pintxos, para picar, raciones, entrantes, sopas, ensaladas, arroces, marisco, pescados, carnes, huevos, hamburguesas, pizzas, bocadillos. Si no casa ninguna, icono genérico. También decide si la categoría es de bebida o de comida (para «6 bebidas» / «7 platos»). `CategoryIcon` lo pinta con lucide. Lo usan Noche y Mañana.

### 1.8 Pie

- **`MenuFooter`** (Mantel y Mañana): franja `muted` con el aviso de alergias, la dirección si la hay y, separado por una línea, el pie «hecha con Cartela».
- **Noche**: aviso de alergias (`AllergyNotice`) bajo el índice de categorías y, en cada ficha de bebida, dentro del bloque «Contiene».
- **`MadeWithCartela`** (D9): «Carta digital hecha con Cartela» en el idioma de la carta, **siempre el último elemento de la página** en todas las plantillas, vistas y estados (también en las pantallas de error). Franja de 56 px, 13 px en `muted-foreground`, símbolo de Cartela monocromo y «Cartela» en negrita y subrayado enlazando a la landing (enlace de 44 px de alto). Textos en §7.

### 1.9 Estados

| Caso | Pantalla |
|---|---|
| Carta sin categorías ni platos visibles | Dentro de la plantilla (con sus colores): «{local} aún está preparando su carta» + «Vuelve a escanear el QR en unos minutos.» (`EmptyMenu`) y el pie «hecha con Cartela». |
| Carta oculta desde Ajustes (`status: "unpublished"`) | «La carta de {local} no está disponible ahora» con el logo o monograma y el color del local (`UnpublishedMenu`, diseño `Lc0Uc`). Responde **404** con `noindex`. Textos en el idioma de la URL o en `default_language`. Al volver a publicar se ve al momento (caché etiquetada con `menu:<id>`). |
| Dirección que no existe (slug inexistente, slug antiguo de una carta oculta o URL inválida) | «Esta carta no existe» + «Revisa el código QR o pregunta al personal…», con una línea en inglés (`MenuStatusPage`, diseño `ozeHl`). 404. |
| Error al cargar | `MenuStatusPage` desde `error.tsx`, con «Reintentar». |
| Slug antiguo de una carta publicada | 308 a la URL nueva. |
| Idioma desactivado o desconocido en la URL | 307 al idioma resuelto (§1.10). |
| Foto que no carga | Se oculta el hueco (`MenuEnhancements`). |

### 1.10 Idioma de la carta

- La API solo devuelve las traducciones de los idiomas activos. Desactivar un idioma no borra sus traducciones.
- `/c/{slug}` sin idioma: cookie `carta_lang` → `Accept-Language` → `default_language` del negocio → `es`. Un candidato solo vale si está activo.
- `/c/{slug}/{lang}` con un idioma inactivo: 307 a `default_language` si está activo; si no, a `es`.

---

## 2. Color del negocio con AA sobre la paleta de la plantilla

**Un solo juego de colores por carta.** Cada plantilla tiene un tono y un fondo fijos (`ground`, en su manifiesto) y `deriveMenuColors(primary, { ground, accent?, background? })` (`src/lib/menu-colors.ts`) devuelve un juego con AA contra la paleta efectiva. Quien llama obtiene la paleta con `getMenuTemplateGround(id)` (`src/lib/public-menu/template.ts`); `menu-colors.ts` no conoce plantillas.

### 2.1 Paletas fijas y qué se deriva

| Plantilla | `ground.tone` | `ground.background` | Superficies efectivas (card · muted · secundario · borde) |
|---|---|---|---|
| `mantel` | `light` | `#FFFFFF` | tokens claros de referencia (`SHADCN_LIGHT_SURFACES`): `#FFFFFF` · `#F5F5F5` · `#6D6D6D` · `#E5E5E5` |
| `noche` | `dark` | `#14101C` (berenjena muy oscuro) | derivadas: `#211D28` · `#2F2B36` · `#9E9CA1` · `#423F48`; texto `#FAFAFA` |
| `manana` | `light` | `#F3F7EF` (salvia muy claro) | derivadas: `#F9FBF7` · `#E9EDE5` · `#676966` · `#C4C8C1`; texto `#0A0A0A` |
| `_base` (plantilla de partida, no registrada) | `light` | `#FFFFFF` | como Mantel |

El test de conformidad comprueba que el tono corresponde al fondo y los contrastes (texto ≥ 7:1, secundario y principal ≥ 4.5:1).

`MenuColors`:

| Valor | Uso | Garantía |
|---|---|---|
| `primary` | **Superficie**: monograma relleno (Mañana), código del idioma actual en la hoja | ≥ 4.5:1 con `onPrimary` |
| `onPrimary` | Texto e iconos sobre `primary`: blanco o `#0A0A0A` | — |
| `primaryText` | **Texto, iconos y bordes de acento** sobre página, card y muted: iconos de categoría (Noche, Mañana), «latón» de Noche (punto de la cabecera, categoría en la ficha), aro del monograma (Mantel), borde del idioma actual | ≥ 4.5:1 contra página, card, muted y `primarySoft` |
| `primarySoft` | Tinte de fondo: bloque sin foto de las tarjetas de Mañana (con `primaryText`) | decorativo |
| `primaryBorder` | Borde de `primary` cuando se confunde con la página (< 3:1) | si existe, es `primaryText` |
| `accentText`, `hasCustomAccent` | Acento (§2.5): subrayado de la pestaña activa de Mantel | ≥ 4.5:1 contra página, card y muted |
| `surfaces` | Página, texto, card, muted, texto secundario y borde efectivos | texto ≥ 7:1 con la página; secundario ≥ 4.5:1 con página, card y muted |
| `tone` | Tono efectivo de la página: el de la plantilla, o `dark` si se elige un fondo oscuro en una plantilla clara | — |

Principio: **el color del dueño se respeta tal cual en superficies** siempre que se pueda (solo cambia el texto encima); **en textos se ajusta lo justo**: se oscurece sobre página clara y se aclara sobre página oscura.

### 2.2 Algoritmo

```
CONSTANTES
  BLANCO = #FFFFFF ; NEGRO = #000000 ; TINTA = #0A0A0A ; TINTA_OSCURO = #FAFAFA
  AA_TEXTO = 4.5 ; AA_UI = 3 ; PASO = 0.05 ; POR_DEFECTO = #1F4E79

contraste(a, b): fórmula de luminancia relativa de WCAG 2.x
mezclar(a, b, t): mezcla lineal por canal sRGB, redondeo a entero

ajustarHasta(color, destino, fondos, minimo, alternativa)
  para i = 0 .. 20:
     candidato = mezclar(color, destino, i·PASO)
     si contraste(candidato, f) >= minimo para TODO f en fondos: devolver candidato
  devolver alternativa

superficie(base, haciaDonde)            // NEGRO en plantilla clara, BLANCO en plantilla oscura
  primario = base
  si max(contraste(primario, BLANCO), contraste(primario, TINTA)) < AA_TEXTO:
       textoEncima = (haciaDonde == NEGRO) ? BLANCO : TINTA
       primario = ajustarHasta(primario, haciaDonde, [textoEncima], AA_TEXTO, haciaDonde)
  sobrePrimario = el de BLANCO o TINTA con más contraste con primario

paleta(ground, fondo)                   // §2.5 ; ground = manifest.ground (getMenuTemplateGround)
  sin fondo: ground.background (superficies de referencia si es #FFFFFF; si no, derivadas)
  con fondo: ground.tone claro → claro(fondo) ; ground.tone oscuro → oscuro(fondo)
  → pagina, FONDOS = [pagina, card, muted], tinta

juego(base, acento, ground, fondo)
  clara = ground.tone == claro
  primario, sobrePrimario = superficie(base, clara ? NEGRO : BLANCO)
  suave(c) = mezclar(c, pagina, clara ? 0.90 : 0.80)
  aTexto(c) = ajustarHasta(c, tinta == TINTA ? NEGRO : BLANCO, FONDOS ∪ {suave(c)}, AA_TEXTO, tinta)
  texto = aTexto(base) ; acentoTexto = acento ? aTexto(acento) : texto
  borde = contraste(primario, pagina) < AA_UI ? texto : transparente
  tono = tinta == TINTA_OSCURO ? oscuro : claro

con base = entrada si cumple ^#[0-9A-Fa-f]{6}$, si no POR_DEFECTO
```

Tests: `src/lib/menu-colors.test.ts` y `menu-colors.design.test.ts`. Copia de referencia del algoritmo original: [`reference/menu-colors.ts`](reference/menu-colors.ts).

Ejemplos calculados con `deriveMenuColors` (`primary` · `onPrimary` · `primaryText` · borde):

| Elegido | Mantel (`#FFFFFF`) | Mañana (`#F3F7EF`) | Noche (`#14101C`) |
|---|---|---|---|
| `#1F4E79` (por defecto) | `#1F4E79` · blanco · `#1F4E79` · — | `#1F4E79` · blanco · `#1F4E79` · — | `#1F4E79` · blanco · `#849EB5` · `#849EB5` |
| `#FFD60A` amarillo | `#FFD60A` · tinta · `#806B05` · `#806B05` | `#FFD60A` · tinta · `#736005` · `#736005` | `#FFD60A` · tinta · `#FFD60A` · — |
| `#E63946` rojo medio | `#E63946` · tinta · `#C4303C` · — | `#E63946` · tinta · `#B82E38` · — | `#E63946` · tinta · `#EC6B74` · — |
| `#2A9D8F` turquesa | `#2A9D8F` · tinta · `#20766B` · — | `#2A9D8F` · tinta · `#20766B` · — | `#2A9D8F` · tinta · `#3FA79A` · — |
| `#FFFFFF` blanco | `#FFFFFF` · tinta · `#666666` · `#666666` | `#FFFFFF` · tinta · `#666666` · `#666666` | `#FFFFFF` · tinta · `#FFFFFF` · — |
| `#000000` negro | `#000000` · blanco · `#000000` · — | `#000000` · blanco · `#000000` · — | `#000000` · blanco · `#999999` · `#999999` |

### 2.3 Cómo se aplica

- `MenuRoot` pone `style={menuColorStyle(colors)}` y `menuColorAttributes(colors)`. `menuColorStyle` inyecta `--menu-primary`, `--menu-on-primary`, `--menu-primary-text`, `--menu-primary-soft`, `--menu-primary-border`, `--menu-accent-text` (solo con acento) y siempre `--menu-bg`, `--menu-fg`, `--menu-card`, `--menu-muted`, `--menu-muted-fg`, `--menu-border`. `menuColorAttributes` pone `data-menu-colors` y `data-theme-scope="{tone}"`. Cero JS de cliente.
- `src/components/public-menu/menu-colors.css`, en `[data-menu-colors][data-theme-scope]` (especificidad 0,2,0, gana a `[data-theme-scope]` de `globals.css`), pasa las variables a `--pm-*` (los componentes usan `bg-(--pm-primary)`, `text-(--pm-primary-text)`…) y sustituye los tokens de fondo y texto (§2.5). Hace falta ese paso porque `style` gana a cualquier regla de la hoja.
- `data-theme-scope` da a la raíz los tokens de su tono (`globals.css`: `warning`, `destructive`, `input`…). Es el único ámbito oscuro de la web: no hay `.dark` ni utilidades `dark:`.
- `menuBodyCss(colors)`: `<style>` (React lo sube al `<head>`) con `color-scheme:{tone}!important` en `<html>` (gana al `color-scheme: light` de `:root`) y el fondo de la página en `<body>`. Solo aplica mientras la raíz con su `data-menu-body` está en el documento (`:has()`).
- `viewport.themeColor` de la carta: `colors.primary`.
- En el panel, las miniaturas de la galería y la vista previa usan las mismas funciones, derivando con la plantilla de cada tarjeta.

### 2.4 Selectores de color en el panel (Diseño, `/panel/diseno`)

- Tres selectores: color principal, acento y fondo. Principal y acento con 8 muestras (`COLOR_SWATCHES`, `src/lib/settings/validation.ts`); fondo con 8 (`BACKGROUND_SWATCHES`). Más «Otro color» (`<input type="color">` + campo hex).
- Acento y fondo empiezan con «Automático» (`null`). «Automático» del fondo es el `ground.background` de la plantilla (se indica si es oscuro).
- Si el algoritmo ajusta un color, aviso bajo su selector (`role="status"`). No se bloquea el guardado.
- Vista previa real por iframe de `/vista-previa` (spec v2 §8).

### 2.5 Acento y fondo personalizados (`accent_color`, `background_color`)

Los dos son opcionales: `null` = automático = la paleta de la plantilla. Firma: `deriveMenuColors(primary, { ground, accent, background })`.

**Acento.** `accentText` se calcula con el mismo `ajustarHasta` que `primaryText`. Sin acento, `accentText = primaryText` y `hasCustomAccent = false`. CSS: `--pm-accent-text: var(--menu-accent-text, var(--menu-primary-text))`. Hoy solo lo usa Mantel (subrayado de la pestaña de categoría activa).

**Fondo — algoritmo** (resultado en `surfaces`):

```
CONSTANTES  TEXTO_FONDO = 7 ; OSCURO_YA = 12 ; TINTE = 0.88 ; BORDE = 1.5

tinta(f) = la de TINTA o TINTA_OSCURO con más contraste con f

claro(fondo)
  texto = tinta(fondo)
  pagina = fondo
  si contraste(texto, pagina) < TEXTO_FONDO:          // tono medio
     extremo = (texto == TINTA) ? BLANCO : NEGRO
     pagina = ajustarHasta(fondo, extremo, [texto], TEXTO_FONDO, extremo)   // → backgroundAdjusted

oscuro(fondo)
  pagina = contraste(fondo, TINTA_OSCURO) >= OSCURO_YA ? fondo : mezclar(fondo, #0A0A0A, TINTE)
  texto = TINTA_OSCURO

derivados(pagina, texto)
  si texto == TINTA (página clara):  card = mezclar(pagina, BLANCO, 0.5) ; muted = mezclar(pagina, NEGRO, 0.04)
  si no (página oscura):             card = mezclar(pagina, BLANCO, 0.055) ; muted = mezclar(pagina, BLANCO, 0.115)
  textoSecundario = mezclar(texto, pagina, t), con t = 0.45, 0.40, … 0 el primero >= 4.5:1 con pagina, card y muted
  borde = mezclar(pagina, texto, t), con t = 0.10, 0.15, … 0.50 el primero >= 1.5:1 con pagina y card
```

`menu-colors.css` sustituye en la raíz `--background`, `--foreground`, `--card(-foreground)`, `--popover(-foreground)`, `--muted(-foreground)`, `--accent(-foreground)`, `--border` y `--ring` (anillo de foco = texto secundario, ≥ 4.5:1) por `--menu-*`.

**Fondo en una plantilla oscura (Noche).** Un fondo ya oscuro (≥ 12:1 con `#FAFAFA`) se respeta; cualquier otro pasa a su tinte oscuro (88 % hacia `#0A0A0A`), así Noche nunca deja de ser oscura (aviso `backgroundToned` en el panel). En una plantilla clara, un fondo oscuro elegido hace la página oscura (`tone = dark`) y el logo lleva placa blanca (`.pm-logo-plate`).

Ejemplos (principal `#1F4E79`):

| Fondo elegido | Mantel o Mañana: página · texto · card · muted · secundario · borde | Noche: página · card · muted · secundario · borde |
|---|---|---|
| `#FBF8F2` crema | `#FBF8F2` · tinta · `#FDFCF9` · `#F1EEE8` · `#6A6967` · `#CBC8C4` | `#272726` · `#333332` · `#40403F` · `#B0B0B0` · `#515150` |
| `#1C1A17` casi negro | `#1C1A17` · `#FAFAFA` · `#282724` · `#363432` · `#A1A09F` · `#484744` | igual (ya es oscuro) |
| `#808080` gris medio | **`#A0A0A0`** (aclarado) · tinta · `#D0D0D0` · `#9A9A9A` · `#303030` · `#7B7B7B` | `#181818` · `#252525` · `#333333` · `#A0A0A0` · `#454545` |
| `#FFD60A` amarillo | `#FFD60A` · tinta · `#FFEB85` · `#F5CD0A` · `#60510A` · `#CEAD0A` | `#27220A` · `#332E17` · `#403B26` · `#B0AEA6` · `#514D3A` |

Acento (`accentText` sin fondo): `#E63946` → `#C4303C` en Mantel y `#EC6B74` en Noche; `#FFD60A` → `#806B05` en Mantel y `#FFD60A` en Noche.

---

## 3. Mantel, Noche y Mañana

| | **Mantel** (`mantel`) | **Noche** (`noche`) | **Mañana** (`manana`) |
|---|---|---|---|
| Para | Restaurante, casa de comidas | Bar de copas, coctelería | Cafetería, brunch, zumería |
| Catálogo (V5) | «Restaurante», posición 1, por defecto (`isDefault`) | «Bar de copas», posición 2 | «Cafetería y zumos», posición 3 |
| Forma | Lista larga de lectura con pestañas de categoría fijas | Portada con índice; cada categoría y cada bebida, una pantalla | Rejilla de tarjetas y ficha en hoja inferior |
| Paleta (`ground`) | Clara, `#FFFFFF` | **Siempre oscura**, `#14101C` | Clara, `#F3F7EF` |
| Letra de títulos por defecto | `serif` → Fraunces | `sans` → Big Shoulders | `rounded` → Nunito ExtraBold |
| Color del local | Aro del monograma, subrayado de la pestaña activa | «Latón» de acento: iconos, punto de la cabecera, categoría en la ficha | Monograma relleno, iconos, tarjetas sin foto |
| Diseño (Pencil) | `ecEiO`, `gl1GR`, `xmNco`, `lrgDd` | `g6R8G`, `z50FyT`, `e2S5lP`, `CBj0V` | `QDXBj`, `HTDpD`, `zyKg6` |

### 3.1 Mantel

- **Cabecera:** marca del local (`BusinessMark variant="outline"`: logo o monograma con aro del color del negocio) y píldora de idioma; nombre en `<h1>` de 38 px; ubicación en 15 px `muted-foreground`.
- **Pestañas de categoría:** barra fija arriba (`sticky`, `bg-background/95` con desenfoque y borde inferior), desplazable en horizontal con desvanecido. Enlaces de 48 px; la activa en negrita con subrayado de 3 px en `--pm-accent-text`. No aparece con una sola categoría.
- **Sección:** `<h2>` de 26 px con el recuento («7 platos») a la derecha.
- **Plato:** lista separada por líneas. Nombre en 18 px seminegrita; **puntos guía** hasta el precio (negrita); descripción 14,5 px (máx. 68 ch); alérgenos; foto opcional de 84 × 84 px con radio 12 a la derecha.
- **Agotado:** texto apagado, etiqueta «Agotado» bajo el nombre y foto al 45 %.
- **Pie:** `MenuFooter` + `MadeWithCartela`. Ancho de contenido `max-w-2xl`.

### 3.2 Noche

- **Siempre oscura:** es su paleta fija, no un tema. Títulos en mayúsculas, extranegrita, con Big Shoulders (`--pm-font-display` en la raíz).
- **Cabecera:** logo (44 px de alto) o, sin logo, un punto del color del local; píldora de idioma.
- **Portada:** la foto de la primera bebida con foto (no hay campo de portada, D8), 300 px de alto, con degradado negro y el nombre (40 px) y la ubicación en blanco encima. Sin foto, el bloque se encoge y el texto sigue legible.
- **Índice:** lista de categorías (filas de 64 px como mínimo): icono de categoría en el color del local, nombre (24 px), recuento («6 bebidas») y flecha. Debajo, el aviso de alergias.
- **Pantalla de categoría** (`#c-<id>`): barra fija con «Volver» y píldora de idioma; `<h2>` de 38 px con «2 de 5 · 6 bebidas»; fichas con foto grande (190 px) y nombre (28 px) y precio sobre el degradado; sin foto, tarjeta `card` de 96 px. Descripción y alérgenos debajo.
- **Ficha de bebida** (`#p-<id>`, dentro de su categoría): foto de 400 px (máx. 55 % de la pantalla) fundida con la página, botones redondos de volver y cerrar (44 px), «CATEGORÍA · 1 de 6» en el color del local, nombre de 44 px, precio, descripción, bloque «Contiene» con los alérgenos y el aviso de alergias, y botones «Anterior» / «Siguiente» de 52 px.
- **Agotado:** etiqueta «Agotado» en píldora (sobre la foto en la ficha de la lista), texto apagado y foto al 45–60 %.
- **Pie:** «hecha con Cartela» al final de la portada y de cada pantalla. No usa `MenuFooter`.

### 3.3 Mañana

- **Cabecera:** marca del local rellena (`BusinessMark variant="filled"`, 44 px) junto al nombre (`<h1>` de 26 px) y píldora de idioma; ubicación debajo.
- **Chips de categoría:** barra fija de píldoras de 44 px con icono de categoría; la activa invertida (`bg-foreground text-background`). No aparece con una sola categoría.
- **Sección:** icono en el color del local + `<h2>`; rejilla de 2 columnas (3 desde 640 px).
- **Tarjeta:** radio 20, foto de 120 px. Sin foto (o si no carga), el nombre va sobre un bloque del tono suave del local (`--pm-primary-soft` con `--pm-primary-text`, ≥ 4.5:1); agotado, en gris (`muted`). Precio y alérgenos pequeños. Toda la tarjeta es un enlace a su ficha.
- **Ficha** (`#p-<id>`, hoja inferior, diseño `HTDpD`): asa, foto de 210 px, nombre (26 px), precio, cerrar (44 px), descripción y bloque «Contiene» con alérgenos y aviso de alergias.
- **Agotado:** etiqueta «Agotado» arriba a la izquierda de la tarjeta, foto al 40 % o bloque de color sustituido por `muted`.
- **Pie:** `MenuFooter` + `MadeWithCartela`. Ancho de contenido `max-w-3xl`.
- No se implementan el combo «El de siempre» ni el saludo del diseño (D8).

### 3.4 Letra de los títulos (D7)

Títulos = nombre del local, categorías y nombres de plato. El resto (descripciones, precios, alérgenos, avisos, navegación) siempre en Hanken Grotesk.

| `font_family` (Diseño) | Etiqueta en el panel | Familia |
|---|---|---|
| `null` | Automático | la de la plantilla (`headingFont` del manifiesto): Mantel `serif`, Noche `sans`, Mañana `rounded` |
| `serif` | Clásica | Fraunces |
| `sans` | Moderna | la display de la plantilla (`--pm-font-display`): Big Shoulders en Noche; en Mantel y Mañana, **Hanken Grotesk en negrita** (sin descarga extra) |
| `rounded` | Redondeada | Nunito |

`resolveMenuFont(plantilla, font_family)` da la familia efectiva, que va en `data-menu-font`; `menu-colors.css` la convierte en `--pm-font-heading`. Una letra que la plantilla no permite se ignora y se usa su `headingFont`.

### 3.5 Parámetros que declara cada plantilla (`editable`)

El manifiesto declara qué personaliza el admin en Diseño: `editable: { primary, accent, background, fonts }` (`templates/define-template.ts`). Sin declaración no hay nada editable.

| Plantilla | Color | Acento | Fondo | Letras permitidas |
|---|---|---|---|---|
| Mantel | sí | sí | sí | serif, rounded, sans |
| Mañana | sí | sí | sí | serif, rounded, sans |
| Noche | sí | sí | no (paleta oscura fija) | serif, rounded, sans |

- Diseño muestra solo esos controles (y, si no hay ninguno, el aviso «Esta plantilla no se personaliza.»). La vista previa, «Ver como cliente», las miniaturas y la carta pública aplican solo lo declarado (`resolveMenuDesign`, `previewDesignFor`).
- Lo no declarado **no se borra**: `businesses.primary_color`, `accent_color`, `background_color` y `font_family` se conservan y se recuperan al volver a una plantilla que los admite. Sin migración ni cambios de API.
- Añadir una plantilla: copiar una carpeta de `templates/`, una línea en `catalog.ts` y la fila en BD (`templates/README.md`).

---

## 4. Plantillas «Próximamente»

En la BD (V5) con `is_premium = 1`, sin manifiesto ni diseño completo:

| id | Nombre | Para | Posición | Miniatura estática (`lib/design/coming-soon-templates.ts`) |
|---|---|---|---|---|
| `pizarra` | Pizarra | Taberna | 4 | lista, fondo `#22352B` |
| `terraza` | Terraza | Chiringuito | 5 | foto arriba, fondo `#E6F1FA` |
| `vermut` | Vermut | Bar de barrio | 6 | filas sobre color, fondo `#6B1F2A` |
| `mercado` | Mercado | Casa de comidas | 7 | foto arriba, fondo `#F3E7D3` |

- En Diseño salen en «Más plantillas · Próximamente» (D6). Se pueden **mirar**: la vista previa muestra un aviso «Próximamente» en lugar de la carta y la barra inferior dice «Estás viendo…» con «Volver a {plantilla actual}» y «Usar {plantilla}» deshabilitado. **Nunca se aplican.** Sin precios ni planes: todo es gratis.
- Si un negocio tuviera una de ellas guardada, la carta usa la plantilla por defecto (Mantel).
- Cuando se implemente una: carpeta en `templates/`, línea en `catalog.ts`, migración que la pase a `is_premium = 0` y su paleta pasa de `coming-soon-templates.ts` al `ground` del manifiesto.

---

## 5. Obsoleto: Clásica, Moderna y Minimal

Las plantillas `clasica`, `moderna` y `minimal` (variantes de la lista larga de `templates/lista/`, con Lora y Geist) **ya no existen**. La migración `V5__rediseno_v4.sql` pasó sus negocios a `mantel` y borró sus filas; la carpeta `templates/lista/` se eliminó. El `DEFAULT 'clasica'` de `businesses.template_id` queda muerto (la API siempre fija `mantel` al crear). Su especificación está en el historial de git (versión 3.1 de este documento).

---

## 6. Galería de plantillas en el panel

Diseño (`/panel/diseno`), solo administrador. `src/components/settings/template-picker.tsx` + `templateGallery` (`src/lib/settings/template-picker.ts`).

- **El catálogo de la BD manda** (`GET /v1/catalog/templates`): disponibilidad, `is_premium`, orden, nombre y descripción. Una plantilla implementada que no está en el catálogo no aparece.
- **Disponibles** (gratuitas): radios con la miniatura que pinta la propia plantilla (`templates/<id>/thumbnail.tsx`, con los colores, la letra y el logo del borrador, derivados con la paleta de SU plantilla). La guardada lleva «En uso»; la seleccionada, borde de 2 px `primary` y fondo `primary-soft`. Una gratuita que la web aún no sabe pintar sale con miniatura genérica y deshabilitada.
- **Más plantillas · Próximamente** (`is_premium`): botones con miniatura estática y `ComingSoonBadge`, que solo se pueden mirar (§4).
- Debajo: colores (§2.4) y letra de los títulos (§3.4). El logo se cambia en Ajustes.

---

## 7. Textos fijos de la carta en los 8 idiomas

En `src/lib/public-menu/menu-i18n.ts` (`MenuTexts`). Claves: `language`, `categories`, `allergens`, `marketPrice`, `allergyNotice`, `untranslatedNote`, `emptyMenuTitle`, `emptyMenu`, `unpublishedTitle`, `unpublished`, `madeWith`, `back`, `close`, `next`, `previous`, `position`, `dishCountOne/Other`, `drinkCountOne/Other`, `soldOut`, `untranslatedItem`, `languageSheetTitle`, `languageSheetNote`, `contains`. Los textos con `{name}`, `{n}`, `{current}`, `{total}` y `{brand}` se rellenan con `fillText`. Textos propios de una plantilla: `templates/<id>/texts.ts`, en los 8 idiomas.

Pie «hecha con Cartela» (`madeWith`; `{brand}` es el enlace) y «Agotado» (`soldOut`):

| | `madeWith` | `soldOut` |
|---|---|---|
| es | Carta digital hecha con {brand} | Agotado |
| eu | {brand}rekin egindako karta digitala | Agortuta |
| ca | Carta digital feta amb {brand} | Exhaurit |
| gl | Carta dixital feita con {brand} | Esgotado |
| en | Digital menu made with {brand} | Sold out |
| fr | Carte numérique créée avec {brand} | Épuisé |
| de | Digitale Speisekarte erstellt mit {brand} | Ausverkauft |
| it | Menù digitale creato con {brand} | Esaurito |

Los textos en euskera y gallego están pendientes de revisión por hablante nativo.

---

## 8. Pendiente

- Diseño e implementación de Pizarra, Terraza, Vermut y Mercado.
- Revisión nativa de los textos en euskera y gallego (§7).
- Campo de foto de portada para Noche y de icono de categoría (hoy se deducen, D8), si se decide añadirlos a la API.
- «IVA incluido» en el pie: no se muestra (es obligación del local y no la podemos garantizar).
