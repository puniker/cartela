# Plantillas de la carta pública

Versión 2 (13-11-2026): plantillas como variantes de shadcn/ui, claro y oscuro, selector de idioma con banderas. Sustituye a la especificación de la iteración 1.

Ruta: `/c/[slug]` → reescrita a `/c/[slug]/[lang]` (plan técnico §4). Plantillas gratuitas: `clasica`, `moderna`, `minimal`. Premium bloqueadas: `pizarra`, `terraza` (solo aspecto en el selector del panel, §6).

Tokens y contraste del sistema: [`sistema-visual.md`](sistema-visual.md). Implementación: `src/components/public-menu/*`, `src/lib/menu-colors.ts`, `src/components/flags/`.

---

## 1. Estructura común (las tres plantillas)

Las tres comparten **el mismo HTML** (`PublicMenu`) y cambian solo unas clases por plantilla. Usan los tokens de shadcn (`background`, `card`, `muted`, `foreground`, `muted-foreground`, `border`...) y el color del negocio (§2).

```
<div id="carta" class="pm" data-template="clasica|moderna|minimal" data-menu-colors lang="{lang}" style="--menu-*: …; --menu-*-dark: …">
  <header>            fila superior: idiomas (§1.2) + botón de tema; logo, nombre, ubicación (§1.1)
  <nav class="pm-nav" aria-label="{t.categories}">   barra sticky de categorías (§1.3)
  <main>
    [aviso de textos sin traducir, si aplica] (§1.6)
    <section id="cat-…" aria-labelledby="cat-…-h">  por categoría
      <h2 id="cat-…-h">Raciones</h2>
      <ul> <li>[Card] <article>…</article></li> … </ul>   plato (§1.4)
    </section>
  </main>
  <footer>            aviso de alergias, ubicación, atribución (§1.7)
</div>
```

Reglas generales:
- Server component **sin Radix**. JS de cliente solo para: resaltar la categoría activa al hacer scroll, guardar la cookie `carta_lang` al elegir idioma (`MenuEnhancements`) y el botón de tema (`MenuThemeToggle`). Todo funciona sin JS (anclas y enlaces).
- Tema: sigue al sistema por defecto; el botón de tema ligero de la cabecera rota sistema → claro → oscuro, con `aria-label` en el idioma de la carta.
- Ancho de contenido: `max-w-2xl` centrado; gutter 16 (móvil) / 24 (≥ 640 px).
- `scroll-padding-top` = alto de la barra de categorías + 8 px; `scroll-behavior: smooth` solo sin `prefers-reduced-motion` (`public-menu.css`).
- El root layout fija `<html lang="es">`; el idioma real se marca en el contenedor de la carta.

### 1.1 Cabecera

| Elemento | Especificación |
|---|---|
| Fila superior | Selector de idioma a la izquierda (§1.2) y botón de tema a la derecha (44 px). |
| Logo | Opcional. `next/image` con `preload` (LCP habitual), alto fijo (64 px; 48 en `minimal`), máx. 160 de ancho, `object-contain`, `alt="{nombre del local}"`. Con la página oscura (tema oscuro, o fondo oscuro elegido en el claro) lleva placa blanca con padding y radio (`.pm-logo-plate`, §2.5) para que se vean los logos oscuros. Sin logo no se muestra nada. |
| Nombre | `<h1>` `text-3xl` semibold (`text-2xl` en `minimal`, Lora en `clasica`). `overflow-wrap: anywhere`. |
| Ubicación | Opcional, `text-sm` `muted-foreground`. Texto plano. |

### 1.2 Selector de idioma: fila de banderas

- Fila horizontal de **enlaces** `<a href="/c/{slug}/{code}" hreflang="{code}" lang="{code}">`, uno por idioma **activo** del negocio (`enabled_languages`), dentro de `<nav aria-label="{t.language}">`. Sin JS.
- Cada enlace: alto 44 px y ancho mínimo 44 px, bandera SVG + código en mayúsculas (`EN`) en móvil; desde `sm`, bandera + nombre completo. El nombre accesible es el texto visible (en móvil el nombre completo va en `sr-only`).
- Idioma actual: `aria-current="true"`, borde `foreground` y fondo `accent`. El resto, `muted-foreground` con hover `accent`.
- Si no cabe, la fila se desplaza en horizontal sin barra visible y con un desvanecido en el borde derecho (`pm-scroll-x`, `pm-fade-end`).
- **Si solo hay un idioma activo, la fila no aparece.**
- Al elegir, se navega a la URL del idioma y se guarda la cookie `carta_lang` para el siguiente escaneo del QR.
- Sustituye al `<details>` de la versión anterior y a la regla de "no usar banderas".

Orden, nombres y banderas (`src/components/flags/index.tsx`, SVG inline 3:2 simplificados, sin escudos; sus colores son una de las excepciones de hex permitidas):

| code | Nombre mostrado | Bandera |
|---|---|---|
| es | Castellano | España |
| eu | Euskara | Ikurriña |
| ca | Català | Senyera |
| gl | Galego | Galicia |
| en | English | Reino Unido |
| fr | Français | Francia |
| de | Deutsch | Alemania |
| it | Italiano | Italia |

### 1.3 Barra de categorías (sticky)

- `sticky top-0 z-20`, fondo `background` translúcido con `backdrop-blur` y borde inferior. No se muestra con una sola categoría.
- Fila desplazable sin barra visible, con degradado en el borde derecho.
- Cada categoría es un `<a href="#cat-…">` de 44 px, sin cortar el texto. La activa lleva `aria-current="true"` (la mueve el script de cliente) y el estilo de su plantilla (§3).

### 1.4 Plato

Contenido, en este orden de lectura:
1. **Nombre** — `<h3>` semibold. Sin truncar.
2. **Precio** — en la misma fila que el nombre, alineado a la derecha, `tabular-nums`, sin partir. Formato §1.5.
3. **Descripción** — opcional, `text-sm` `muted-foreground`, `hyphens: auto`, máx. 68 ch.
4. **Alérgenos** — opcional. Lista `<ul aria-label="{t.allergens}">` de `Badge` `outline` (alto 28): icono + texto en el idioma de la carta, en el orden oficial. Sin alérgenos marcados **no se muestra nada** (nunca "Sin alérgenos").
5. **Foto** — opcional, miniatura a la derecha (tamaño según plantilla, §3). `next/image`, `loading="lazy"`, `alt=""` (decorativa).

Platos no disponibles: no se renderizan.

### 1.5 Formato de precio

```ts
const eur0 = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
function formatPrice(price: number | null, lang: Lang): string {
  if (price === null) return t[lang].marketPrice;          // "Según mercado"
  return Number.isInteger(price) ? eur0.format(price) : eur2.format(price);
}
// 3 → "3 €"   ·   3.5 → "3,50 €"   ·   12.9 → "12,90 €"   ·   1250 → "1250 €" (es-ES no agrupa 4 cifras)
```
- Formato `es-ES` en todos los idiomas: es el que el turista verá en el ticket del local.
- Los `Intl.NumberFormat` se crean una sola vez a nivel de módulo.

### 1.6 Textos sin traducir

- Si en el idioma pedido falta el nombre o la descripción, se muestra el castellano en ese elemento con `lang="es"`.
- Si hay al menos un texto en castellano por falta de traducción y el idioma no es `es`, al principio de `<main>` aparece una nota `text-sm` `muted-foreground` con icono `info` (§7, `untranslatedNote`).

### 1.7 Pie

1. **Aviso de alergias** (siempre): caja con borde, radio `lg`, padding 16, icono `info` y `text-sm` (§7, `allergyNotice`).
2. Ubicación (si existe).
3. Atribución "Carta digital con Cartela": enlace a `/` subrayado, 44 px de alto.

Sin precios con IVA, sin avisos legales del local, sin botones de pedir ni pagar.

### 1.8 Estados

| Caso | Pantalla |
|---|---|
| Negocio no encontrado | Página 404 neutra (`Empty` de shadcn): "Esta carta no existe o ya no está disponible." + enlace a `/`. |
| Redirección de slug | 308 a la nueva URL. |
| Idioma desactivado o desconocido en la URL | 307 al idioma resuelto (§1.9). |
| Carta sin categorías/platos visibles | Cabecera normal + mensaje "Esta carta se está preparando. Vuelve a mirarla en un rato." |
| Imagen que no carga | Se oculta el hueco. |

### 1.9 Idioma de la carta

- `get_public_menu` solo devuelve las traducciones de los idiomas activos. Desactivar un idioma no borra sus traducciones.
- Al abrir `/c/{slug}` (sin idioma): cookie `carta_lang` → `Accept-Language` → `default_language` del negocio → `es`. Un candidato solo vale si está activo.
- `/c/{slug}/{lang}` con un idioma inactivo: 307 a `default_language` si está activo; si no, a `es` (siempre activo).

---

## 2. Color principal del negocio (`primary_color`) con AA en los dos temas

### 2.1 Qué se deriva

`deriveMenuColors(hex)` (`src/lib/menu-colors.ts`) devuelve cinco valores para el tema claro y otros cinco en `.dark`:

| Valor | Uso | Garantía |
|---|---|---|
| `primary` | **Superficie**: chip activo (`moderna`), franja superior (`minimal`) | ≥ 4.5:1 con `onPrimary` |
| `onPrimary` | Texto e iconos sobre `primary`: blanco o `#0A0A0A` | — |
| `primaryText` | **Texto, iconos y bordes de acento** sobre los fondos del tema: subrayado y contorno del chip activo, adornos de título (`clasica`), precio (`moderna`) | ≥ 4.5:1 contra todos los fondos del tema y contra `primarySoft` |
| `primarySoft` | Tinte de fondo | decorativo |
| `primaryBorder` | Borde de `primary` cuando se confunde con el fondo de página (< 3:1) | si existe, es `primaryText` |

Fondos de cada tema (tokens neutral de shadcn, iguales en las tres plantillas):

| Tema | Página (`background`) | Otros fondos (`card`, `muted`) |
|---|---|---|
| Claro | `#FFFFFF` | `#FFFFFF`, `#F5F5F5` |
| Oscuro | `#0A0A0A` | `#171717`, `#262626` |

Principio: **el color del dueño se respeta tal cual en superficies** siempre que se pueda (solo cambia el texto encima); **en textos se ajusta lo justo**: se oscurece en claro y se aclara en oscuro.

### 2.2 Algoritmo

```
CONSTANTES
  BLANCO = #FFFFFF ; NEGRO = #000000 ; TINTA = #0A0A0A ; TINTA_OSCURO = #FAFAFA
  AA_TEXTO = 4.5 ; AA_UI = 3 ; PASO = 0.05 ; POR_DEFECTO = #1F4E79
  FONDOS_CLARO = [#FFFFFF, #F5F5F5]            PAGINA_CLARO = #FFFFFF
  FONDOS_OSCURO = [#0A0A0A, #171717, #262626]  PAGINA_OSCURO = #0A0A0A

contraste(a, b): fórmula de luminancia relativa de WCAG 2.x
mezclar(a, b, t): mezcla lineal por canal sRGB, redondeo a entero

ajustarHasta(color, destino, fondos, minimo, alternativa)
  para i = 0 .. 20:
     candidato = mezclar(color, destino, i·PASO)
     si contraste(candidato, f) >= minimo para TODO f en fondos: devolver candidato
  devolver alternativa

superficie(base, haciaDonde)            // haciaDonde = NEGRO en claro, BLANCO en oscuro
  primario = base
  si max(contraste(primario, BLANCO), contraste(primario, TINTA)) < AA_TEXTO:
       textoEncima = (haciaDonde == NEGRO) ? BLANCO : TINTA
       primario = ajustarHasta(primario, haciaDonde, [textoEncima], AA_TEXTO, haciaDonde)
  sobrePrimario = el de BLANCO o TINTA con más contraste con primario

claro(base)
  primario, sobrePrimario = superficie(base, NEGRO)
  suave = mezclar(base, BLANCO, 0.90)
  texto = ajustarHasta(base, NEGRO, FONDOS_CLARO ∪ {suave}, AA_TEXTO, TINTA)
  borde = contraste(primario, PAGINA_CLARO) < AA_UI ? texto : transparente

oscuro(base)
  primario, sobrePrimario = superficie(base, BLANCO)
  suave = mezclar(base, PAGINA_OSCURO, 0.80)
  texto = ajustarHasta(base, BLANCO, FONDOS_OSCURO ∪ {suave}, AA_TEXTO, TINTA_OSCURO)
  borde = contraste(primario, PAGINA_OSCURO) < AA_UI ? texto : transparente

deriveMenuColors(entrada) = { ...claro(base), dark: oscuro(base) }
  con base = entrada si cumple ^#[0-9A-Fa-f]{6}$, si no POR_DEFECTO
```

Los tests unitarios (`src/lib/menu-colors.test.ts`) cubren los dos temas. Copia de referencia: [`reference/menu-colors.ts`](reference/menu-colors.ts).

Ejemplos (`primary` · `onPrimary` · `primaryText` · borde):

| Elegido | Claro | Oscuro |
|---|---|---|
| `#1F4E79` (por defecto) | `#1F4E79` · blanco · `#1F4E79` · — | `#1F4E79` · blanco · `#7995AF` · `#7995AF` |
| `#FFD60A` amarillo | `#FFD60A` · tinta · `#806B05` · `#806B05` | `#FFD60A` · tinta · `#FFD60A` · — |
| `#E63946` rojo medio | `#E63946` · tinta · `#C4303C` · — | `#E63946` · tinta · `#EB616B` · — |
| `#2A9D8F` turquesa | `#2A9D8F` · tinta · `#20766B` · — | `#2A9D8F` · tinta · `#2A9D8F` · — |
| `#FFFFFF` blanco | `#FFFFFF` · tinta · `#666666` · `#666666` | `#FFFFFF` · tinta · `#FFFFFF` · — |
| `#000000` negro | `#000000` · blanco · `#000000` · — | `#000000` · blanco · `#8C8C8C` · `#8C8C8C` |

### 2.3 Cómo se aplica

- En el servidor, al renderizar la carta: `style={menuColorStyle(deriveMenuColors(...))}` en el contenedor raíz. Inyecta `--menu-primary`, `--menu-on-primary`, `--menu-primary-text`, `--menu-primary-soft`, `--menu-primary-border` y sus versiones `--menu-*-dark`. Cero JS de cliente.
- `src/components/public-menu/menu-colors.css` elige las del tema activo en `--pm-*` (`[data-menu-colors]` y `.dark [data-menu-colors]`); los componentes usan `bg-(--pm-primary)`, `text-(--pm-primary-text)`, etc. Hace falta ese paso porque `style` gana a cualquier regla de la hoja.
- `viewport.themeColor` de la carta: `primary` en claro y `dark.primary` en oscuro, también con fondo personalizado (el principal se queda en las superficies y en `themeColor`).
- En el panel (Diseño, `/panel/diseno`), la vista previa y las miniaturas usan las mismas funciones.

### 2.4 Selectores de color en el panel (Diseño, `/panel/diseno`)

Estructura completa de la página en `specs/diseno-carta/spec.md` §9.

- Bloque «Colores» con tres selectores (`ColorPicker`/`OptionalColorPicker`, `idPrefix` propio cada uno): color principal, color de acento y color de fondo.
- Principal y acento: 8 muestras (`COLOR_SWATCHES` en `src/lib/settings/validation.ts`); fondo: 8 muestras (`BACKGROUND_SWATCHES`, seis claras y dos oscuras). Cada muestra con `aria-label` con su nombre y check blanco o negro según el contraste con la muestra. Más "Otro color": `<input type="color">` + campo hex (`#RRGGBB`).
- Acento y fondo tienen además «Automático» al principio del grupo (`null`); vaciar el campo hex al salir de él también vuelve a automático.
- Vista previa en vivo (columna lateral en `lg`, hoja inferior en móvil) con conmutador de tema propio (`data-theme-scope`), y miniaturas del selector de plantillas con los colores y la tipografía del borrador.
- Si el algoritmo ha ajustado un color, aviso informativo bajo su selector (`primaryAdjusted`, `accentAdjusted`, `backgroundAdjusted`, `role="status"`); no se bloquea el guardado.

### 2.5 Acento y fondo personalizados (`accent_color`, `background_color`)

Los dos son opcionales: `null` = automático = el comportamiento de §2.1–2.3 sin ningún cambio (mismas variables CSS, mismo HTML de colores). Contrato en `specs/diseno-carta/spec.md` §3 y §6. Firma: `deriveMenuColors(primary, { accent, background })` (la antigua `deriveMenuColors(primary, template)` sigue siendo válida; la plantilla no influye).

**Acento.** Sustituye al color principal en todo lo que usaba `--pm-primary-text`: adornos del título de categoría y subrayado de la cabecera (`clasica`), contorno del chip activo (`clasica`), subrayado del chip activo (`minimal`) y precio (`moderna`). Solo si está definido colorea también el precio de `clasica` y `minimal`. El principal se queda en las superficies (chip activo de `moderna`, franja de `minimal`). Por tema se calcula `accentText` con el mismo `ajustarHasta` que `primaryText`, contra los fondos efectivos y su tinte suave; sin acento, `accentText = primaryText` y `hasCustomAccent = false`. CSS: `--pm-accent-text: var(--menu-accent-text, var(--menu-primary-text))` (la variable `--menu-accent-text(-dark)` solo se inyecta si hay acento).

**Fondo — algoritmo** (por tema; resultado en `surfaces`, `null` sin fondo propio):

```
CONSTANTES  TEXTO_FONDO = 7 ; OSCURO_YA = 12 ; TINTE = 0.88 ; BORDE = 1.5

tinta(f) = la de TINTA o TINTA_OSCURO con más contraste con f

claro(fondo)
  texto = tinta(fondo)
  pagina = fondo
  si contraste(texto, pagina) < TEXTO_FONDO:          // tono medio
     extremo = (texto == TINTA) ? BLANCO : NEGRO        // el más cercano
     pagina = ajustarHasta(fondo, extremo, [texto], TEXTO_FONDO, extremo)   // → backgroundAdjusted

oscuro(fondo)
  pagina = contraste(fondo, TINTA_OSCURO) >= OSCURO_YA ? fondo : mezclar(fondo, PAGINA_OSCURO, TINTE)
  texto = TINTA_OSCURO

derivados(pagina, texto)
  si texto == TINTA (página clara):  card = mezclar(pagina, BLANCO, 0.5) ; muted = mezclar(pagina, NEGRO, 0.04)
  si no (página oscura):             card = mezclar(pagina, BLANCO, 0.055) ; muted = mezclar(pagina, BLANCO, 0.115)
  textoSecundario = mezclar(texto, pagina, t), con t = 0.45, 0.40, … 0 el primero >= 4.5:1 con pagina, card y muted
  borde = mezclar(pagina, texto, t), con t = 0.10, 0.15, … 0.50 el primero >= 1.5:1 con pagina y card
```

Los coeficientes de `card` y `muted` reproducen exactamente los tokens de shadcn con página `#FFFFFF` (card `#FFFFFF`, muted `#F5F5F5`) y `#0A0A0A` (card `#171717`, muted `#262626`). Con fondo propio, `primaryText`, `accentText`, el tinte suave (`mezclar(color, pagina, 0.9)` en claro y `0.8` en oscuro) y `primaryBorder` se calculan contra estos fondos efectivos; los textos se corrigen alejándose de la página (hacia negro si el texto es `TINTA`, hacia blanco si es `TINTA_OSCURO`), así que un fondo oscuro en el tema claro aclara el color principal en los textos.

Garantías (tests de `src/lib/menu-colors.test.ts`, 3000 combinaciones aleatorias de principal, acento y fondo): texto >= 7:1 con la página; texto, `mutedForeground`, `primaryText` y `accentText` >= 4.5:1 contra página, card y muted en los dos temas; `onPrimary` >= 4.5:1 sobre `primary`; borde >= 1.5:1 (decorativo, nunca lleva texto).

**Comportamiento en oscuro.** Un fondo ya oscuro (>= 12:1 con `#FAFAFA`) se respeta tal cual en los dos temas. Cualquier otro pasa en oscuro a su **tinte oscuro** (88 % hacia `#0A0A0A`): conserva el matiz sin romper el modo oscuro, y deja siempre más de 14:1 con el texto.

**Cómo se aplica.** `menuColorStyle` inyecta, solo con fondo, `--menu-bg`, `--menu-fg`, `--menu-card`, `--menu-muted`, `--menu-muted-fg`, `--menu-border` y sus `-dark`; el contenedor lleva `data-menu-bg`. `menu-colors.css` sustituye en `[data-menu-colors][data-menu-bg]` (y `.dark …`) los tokens `--background`, `--foreground`, `--card(-foreground)`, `--popover(-foreground)`, `--muted(-foreground)`, `--accent(-foreground)` (hover y selección del selector de idioma y del botón de tema), `--border` y `--ring` (anillo de foco = texto secundario, >= 4.5:1). Así la barra sticky (`bg-background/95` y su degradado), las tarjetas, el pie y el hueco de las fotos (`bg-muted`) siguen al fondo sin tocar los componentes.

**Tono de la página.** `MenuColorSet.pageIsDark` dice si la página efectiva es oscura (siempre en el tema oscuro; en el claro, solo con un fondo oscuro elegido). Con página oscura en el tema claro, `menuColorAttributes` añade `data-menu-tone="dark"`: la raíz de la carta toma los tokens del tema oscuro (globals.css: `.dark, [data-theme-scope="dark"], [data-menu-tone="dark"]`), así `warning` (icono y borde del aviso de alergias de `clasica`), `destructive`, etc. usan los valores pensados para fondo oscuro, y la placa blanca del logo (`.pm-logo-plate`, variables `--pm-logo-plate` y `--pm-logo-plate-on` de menu-colors.css) se aplica. Sin fondo propio todo queda como antes (placa solo en el tema oscuro). El logo no usa utilidades `dark:`.

**Fondo del body.** Con fondo propio, la carta añade un `<style>` (React lo sube al `<head>`) con el fondo efectivo de cada tema en `body` (`menuBodyBackgroundCss`): al estirar el scroll más allá de la página no aparece el blanco o negro neutro. Son colores `#RRGGBB` calculados; no afecta a la caché.

**Vista previa del panel.** `data-theme-scope="light|dark"` en el contenedor de la vista previa fuerza los tokens (globals.css) y las variables `--pm-*` (menu-colors.css, el bloque oscuro usa `:where(.dark)` para que el ámbito claro le gane) sin tocar la variante `dark:` de Tailwind ni el tema del panel.

**Aviso en el panel.** `getColorPreview(principal, plantilla, { accent, background })` devuelve `primaryAdjusted`, `accentAdjusted` y `backgroundAdjusted` (y `adjusted`, el OR de los tres) mirando el tema claro: el tinte del tema oscuro es parte del diseño, no una corrección.

Ejemplos (principal `#1F4E79`):

| Fondo elegido | Claro: página · texto · card · muted · secundario · borde | Oscuro: página · card · muted · secundario · borde |
|---|---|---|
| `#FBF8F2` crema | `#FBF8F2` · tinta · `#FDFCF9` · `#F1EEE8` · `#6A6967` · `#CBC8C4` | `#272726` · `#333332` · `#40403F` · `#B0B0B0` · `#515150` |
| `#1C1A17` casi negro | `#1C1A17` · `#FAFAFA` · `#282724` · `#363432` · `#A1A09F` · `#484744` | igual que en claro (ya es oscuro) |
| `#808080` gris medio | **`#A0A0A0`** (aclarado) · tinta · `#D0D0D0` · `#9A9A9A` · `#303030` · `#7B7B7B` | `#181818` · `#252525` · `#333333` · `#A0A0A0` · `#454545` |
| `#FFD60A` amarillo | `#FFD60A` · tinta · `#FFEB85` · `#F5CD0A` · `#60510A` · `#CEAD0A` | `#27220A` · `#332E17` · `#403B26` · `#B0AEA6` · `#514D3A` |

Acento (`accentText` claro · oscuro): `#E63946` → `#C4303C` · `#EB616B`; `#FFD60A` → `#806B05` · `#FFD60A`; `#E63946` sobre fondo `#FBF8F2` → `#C4303C` · `#F19299`.

---

## 3. Las tres variantes

Sustituye a las antiguas §3, §4 y §5 (una por plantilla). Las §6 y §7 conservan su número porque el código las cita.

Diferencias de clases sobre el HTML común (`public-menu.tsx`, `menu-header.tsx`, `category-nav.tsx`, `dish-card.tsx`, `menu-footer.tsx`). Todo con tokens; el color del negocio solo vía `--pm-*`.

| Parte | `clasica` | `moderna` | `minimal` |
|---|---|---|---|
| Carácter | Carta de toda la vida, serif. Restaurantes, asadores. | Limpia, tarjetas, el color del local presente. Bares de tapas, cafeterías. | Solo tipografía, mucho aire. Coctelerías, cafés de especialidad. La más ligera. |
| Página | `background` | `background` | `background` con franja superior de 4 px en `--pm-primary` |
| Cabecera | Centrada; nombre en Lora (o la tipografía elegida, §3.1); logo 64 | Alineada a la izquierda; logo 64 | Alineada a la izquierda; nombre `text-2xl`; logo 48 |
| Chip de categoría activo | Píldora con contorno `--pm-accent-text` y texto `foreground` | Píldora rellena `--pm-primary` con texto `--pm-on-primary` (+ `--pm-primary-border`); inactivas en `muted` | Pestaña de texto con subrayado de 2 px `--pm-accent-text` |
| Título de categoría | Lora `text-xl` centrado, con una línea de 24 px a cada lado en `--pm-accent-text` | `text-xl` a la izquierda | `text-lg` a la izquierda |
| Plato | `Card` con borde, `rounded-lg`, sin sombra; nombre en Lora `text-lg`; precio en `--pm-accent-text` solo con acento elegido; foto 80×80 | `Card` `rounded-xl` con `shadow-sm`; precio en `--pm-accent-text`; foto 96×96 | Lista sin cards separada por bordes (sin el `Separator` de Radix); línea de puntos entre nombre y precio; precio en `--pm-accent-text` solo con acento elegido; foto 64×64 |
| Aviso de alergias | Acento cálido mínimo: borde `warning/40` y fondo `warning/10`, icono `warning` | Fondo `muted/50` | Fondo `muted/50` |

Las tres en claro y en oscuro: los fondos y textos son tokens, y el color del negocio cambia de valores con `.dark` (§2). `--pm-accent-text` vale lo mismo que `--pm-primary-text` si el negocio no ha elegido acento (§2.5).

### 3.1 Tipografía de los títulos

Títulos = nombre del local (`h1`), títulos de categoría (`h2`) y nombre del plato (`h3`), en las tres plantillas. Descripciones, precios, alérgenos, avisos y navegación siempre en Geist (legibilidad).

| `font_family` | Familia | Notas |
|---|---|---|
| `null` (automático) | La de la plantilla: `clasica` → Lora; `moderna` y `minimal` → Geist | Aspecto de siempre |
| `serif` | Lora | |
| `sans` | Geist | |
| `rounded` | Nunito | |

Implementación: `resolveMenuFont(plantilla, font_family)` (`src/lib/public-menu/template.ts`) da la familia efectiva, que va en `data-menu-font` en la raíz de la carta (y de la vista previa del panel); `menu-colors.css` la convierte en `--pm-font-heading` y los títulos usan `font-(family-name:--pm-font-heading)`. Lora y Nunito se cargan con `next/font/google` y `preload: false`: el navegador solo las descarga si la página las usa. Peso `font-semibold` en las tres (las tres son variables).

---

## 6. Selector de plantillas en el panel y aspecto "bloqueado" (premium)

Ubicación: Diseño (`/panel/diseno`), bloque «Plantilla» (solo administrador). `src/components/settings/template-picker.tsx`.

- Rejilla: 2 columnas en móvil y 3 desde `sm` (la columna del editor es estrecha). Orden: Clásica, Moderna, Minimal, Pizarra, Terraza.
- Las miniaturas reflejan el borrador: color principal, acento, fondo, tipografía y logo.
- Cada tarjeta: miniatura 3:4, nombre `text-sm` medium y descripción `text-sm` `muted-foreground`.
- **Gratuita**: `<label>` con `<input type="radio" name="template">` (oculto); la seleccionada lleva borde y anillo `primary`, fondo `accent` y `Badge` "En uso" con check.
- **Premium (bloqueada)**:
  - Miniatura genérica en `muted` con el nombre; `Badge` "Pro" con candado.
  - Texto "Disponible en el plan de pago" y borde **discontinuo** `input` (indicador no cromático).
  - `<button type="button" aria-disabled="true" aria-haspopup="dialog">` con `aria-label="{Nombre}, plantilla del plan de pago, no disponible"`. Abre una hoja informativa ("Esta plantilla estará incluida en el plan de pago...", botón "Entendido"). Sin precios ni pagos.
- Debajo, en otros bloques de la misma página: colores (§2.4), tipografía (§3.1) y logo; la vista previa completa va en la columna lateral (o en la hoja «Vista previa» en móvil).

---

## 7. Textos fijos de la carta pública en los 8 idiomas

En `src/lib/public-menu/menu-i18n.ts` (incluye además `themeToggle` y los nombres de los temas). Revisar por hablante nativo (eu, gl en especial) antes de producción.

| clave | es | eu | ca | gl | en | fr | de | it |
|---|---|---|---|---|---|---|---|---|
| `language` | Idioma | Hizkuntza | Idioma | Idioma | Language | Langue | Sprache | Lingua |
| `categories` | Categorías | Kategoriak | Categories | Categorías | Categories | Catégories | Kategorien | Categorie |
| `allergens` | Alérgenos | Alergenoak | Al·lèrgens | Alérxenos | Allergens | Allergènes | Allergene | Allergeni |
| `marketPrice` | Según mercado | Merkatuaren arabera | Segons mercat | Segundo mercado | Market price | Prix du marché | Tagespreis | Prezzo di mercato |
| `allergyNotice` | Si tienes alguna alergia o intolerancia, pregunta al personal. | Alergia edo intolerantziaren bat baduzu, galdetu langileei. | Si tens alguna al·lèrgia o intolerància, pregunta al personal. | Se tes algunha alerxia ou intolerancia, pregunta ao persoal. | If you have any allergy or intolerance, please ask our staff. | Si vous avez une allergie ou une intolérance, demandez au personnel. | Bei Allergien oder Unverträglichkeiten fragen Sie bitte unser Personal. | Se hai allergie o intolleranze, chiedi al personale. |
| `untranslatedNote` | — | Testu batzuk gaztelaniaz baino ez daude. | Alguns textos només estan en castellà. | Algúns textos só están en castelán. | Some items are only available in Spanish. | Certains textes ne sont disponibles qu'en espagnol. | Einige Texte sind nur auf Spanisch verfügbar. | Alcuni testi sono disponibili solo in spagnolo. |
| `emptyMenu` | Esta carta se está preparando. Vuelve a mirarla en un rato. | Karta hau prestatzen ari gara. Begiratu berriro geroago. | Aquesta carta s'està preparant. Torna-hi d'aquí a una estona. | Esta carta estase a preparar. Volve mirala nun anaco. | This menu is being prepared. Please check back soon. | Cette carte est en préparation. Revenez dans un instant. | Diese Speisekarte wird gerade vorbereitet. Schauen Sie bald wieder vorbei. | Questo menù è in preparazione. Torna a guardarlo tra poco. |
| `poweredBy` | Carta digital con Cartela | Karta digitala Cartela-rekin | Carta digital amb Cartela | Carta dixital con Cartela | Digital menu by Cartela | Carte digitale par Cartela | Digitale Speisekarte mit Cartela | Menù digitale con Cartela |

---

## 8. Pendiente

- Miniaturas y diseño real de `pizarra` y `terraza` (plan de pago).
- Revisión nativa de los textos en euskera y gallego (§7).
- "IVA incluido" en el pie: no se muestra (es obligación del local y no la podemos garantizar).
