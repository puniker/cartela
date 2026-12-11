# Landing (`/`) — estructura y textos definitivos

Versión 2 (13-11-2026): estilo shadcn/ui neutral, claro y oscuro (tokens en [`sistema-visual.md`](sistema-visual.md)). Implementación: `src/app/page.tsx` y `src/components/marketing/*`.

Público: dueños y encargados de bares y restaurantes independientes en España, muchas veces mirando desde el móvil entre servicios. Objetivo único: que se registren (`/registro`). Secundario: que quien ya tiene cuenta entre (`/login`).

Reglas de contenido:
- Nunca prometer ni mencionar como función: tickets, facturas, cobros, pagos, pedidos ni reservas.
- "Gratis" se refiere al plan gratuito actual; no se anuncian precios ni planes futuros.
- Tuteo, frases cortas, vocabulario de barra ("se ha acabado", "la caja", "la barra").
- `PRODUCT_NAME` = "Cartela" (provisional, ver [`sistema-visual.md`](sistema-visual.md) §8.3).

Rendimiento: página estática (SSG), sin imágenes de stock. El "móvil" del hero se construye con HTML/CSS (una mini carta) en lugar de una foto: pesa menos y se ve nítido. Iconos de Lucide. El único JS de cliente es el `ThemeToggle` de la cabecera.

---

## Metadatos

- `<title>`: Cartela — Carta digital en varios idiomas para tu bar
- `meta description`: Crea gratis la carta digital de tu bar o restaurante. Tus clientes la leen en su idioma escaneando un QR, con los alérgenos claros. Cámbiala desde el móvil al momento.
- `og:title` = title; `og:description` = description; `lang="es"`.

---

## 0. Cabecera (sticky, alto 64, fondo `background` translúcido con desenfoque y borde inferior)

- Enlace "Saltar al contenido" (visible al recibir el foco).
- Izquierda: logo (símbolo + "Cartela", enlace a `/`).
- Centro, desde `md`: enlaces "Cómo funciona" (`/#como-funciona`) y "Preguntas frecuentes" (`/#preguntas`).
- Derecha: `ThemeToggle` (Claro/Oscuro/Sistema), botón `ghost` **"Ya tengo cuenta"** → `/login` y, desde `sm`, botón primario **"Crear mi carta gratis"** → `/registro`. En móvil el CTA principal está en el hero, a la vista sin hacer scroll.
- "Ya tengo cuenta" aparece **solo en la cabecera**: es el único enlace con ese nombre en la página (lo exige el e2e `e2e/landing.spec.ts`).

## 1. Hero

Layout: móvil, una columna (texto → botones → mini móvil); escritorio (≥ 1024), dos columnas con el móvil a la derecha. Fondo `background`.

- Etiqueta superior (`Badge` `outline`, píldora, con un punto `success`): **Para bares y restaurantes**
- H1 (`text-4xl` móvil / `text-6xl` escritorio, semibold, `text-balance`):
  **Tu carta, en el idioma de cada cliente.**
- Subtítulo (`text-lg`, `muted-foreground`, máx. `max-w-xl`):
  Crea la carta digital de tu local en unos minutos. Tus clientes escanean el QR y la leen en su idioma, con los alérgenos bien claros. Y tú la cambias desde el móvil cuando quieras.
- Botón primario (`size="lg"`, ancho completo en móvil, con flecha): **Crear mi carta gratis** → `/registro`
- Botón secundario (`outline`, `size="lg"`): **Ver cómo funciona** → `/#como-funciona`
- Microcopy bajo los botones (`text-sm`, `muted-foreground`, checks en `success`):
  Gratis · Sin tarjeta · Tus clientes no instalan nada
- Visual: marco de móvil en `muted` con una mini carta (cabecera "Bar Txoko", idioma "English", chips de categoría y dos platos con alérgenos). `aria-hidden="true"` y `role="presentation"`; el contenido real lo cuenta el texto.

## 2. Beneficios

Título de sección (`text-2xl` móvil / `text-4xl` escritorio, centrado):
**Todo lo que necesita la carta de un bar. Nada más.**

Rejilla de `Card` de shadcn: 1 columna móvil, 2 tablet, 3 escritorio. Cada tarjeta: icono en un cuadro de 40 con borde y fondo `muted`, título `text-base` semibold, texto `CardDescription`.

1. **icono `languages`** — **En ocho idiomas, sin reimprimir**
   Castellano, euskara, català, galego, English, français, Deutsch e italiano. El turista elige su idioma en el móvil y tú no vuelves a imprimir cartas.
2. **icono `wheat`** (o el icono propio `gluten`) — **Alérgenos claros y correctos**
   Marca en cada plato cuáles de los 14 alérgenos oficiales lleva. Se muestran con icono y nombre, ya traducidos a todos los idiomas.
3. **icono `toggle-right`** — **¿Se ha acabado? Un toque**
   Quita un plato de la carta desde el móvil en un segundo y vuelve a ponerlo cuando quieras. El cambio se ve al momento.
4. **icono `monitor-check`** — **Con tu caja de siempre**
   Funciona con cualquier TPV porque no se mete en él. No cambias de caja ni de forma de facturar: esto es solo tu carta.
5. **icono `timer`** — **Alta en minutos y gratis**
   Pon el nombre de tu local, añade tus platos y descarga tu QR. Sin instalar nada y sin pedirte la tarjeta.

Tarjeta complementaria al final de la rejilla (borde discontinuo, fondo `muted/40`, icono `users`):
**Tu equipo también puede.** Invita a tus camareros para que marquen lo que se acaba. Tú decides quién entra.

## 3. Cómo funciona (`id="como-funciona"`)

Fondo `muted/40` con bordes arriba y abajo. Título: **Tu carta digital en tres pasos**

Lista ordenada (`<ol>`), 1 columna móvil / 3 columnas escritorio. Número en círculo de 40 (borde, fondo `background`, Geist Mono), título `text-base` semibold, texto `muted-foreground`.

1. **Crea tu cuenta**
   Con tu email o con tu cuenta de Google. Escribe el nombre del local y, si quieres, sube el logo.
2. **Añade tu carta**
   Categorías, platos, precios, fotos y alérgenos. Escríbela en castellano y añade las traducciones que quieras, cuando quieras.
3. **Pon el QR en las mesas**
   Descárgalo o imprímelo y colócalo en las mesas o en la barra. Tus clientes lo escanean con la cámara del móvil y ven la carta al instante.

Botón primario centrado bajo los pasos: **Empezar ahora, es gratis** → `/registro`

## 4. Preguntas frecuentes

Sección `id="preguntas"`. Título: **Preguntas frecuentes**. Acordeón con `<details>/<summary>` sin JS, con el estilo del Accordion de shadcn (cada `summary` de 56 de alto como mínimo, chevron a la derecha). Una columna, máx. `max-w-3xl`.

- **¿Tengo que cambiar de TPV o de forma de facturar?**
  No. Cartela solo muestra tu carta. Sigues cobrando y facturando con tu caja de siempre, como hasta ahora.
- **¿Mis clientes tienen que instalar algo?**
  No. Escanean el QR con la cámara del móvil y la carta se abre en el navegador, en su idioma.
- **¿Quién traduce la carta?**
  Tú escribes los textos en castellano y añades las traducciones de cada plato desde el panel. Los nombres de los alérgenos ya vienen traducidos a los ocho idiomas.
- **¿Cuánto cuesta?**
  Crear tu carta, traducirla, marcar alérgenos y descargar el QR es gratis.
- **¿Y si cambio algo de la carta, tengo que imprimir otro QR?**
  No. El QR siempre lleva a tu carta, y lo que cambies se ve al momento.

## 5. Llamada final

Bloque centrado con borde, radio `2xl` y fondo `muted/40` (no hay color de marca: sigue el tema).

- Título (`text-3xl`/`text-4xl`, semibold): **Tu carta digital, lista hoy.**
- Texto (`text-lg`, `muted-foreground`): Crea tu cuenta, añade tus platos y pon el QR en las mesas.
- Botón primario (`size="lg"`): **Crear mi carta gratis** → `/registro`
- Botón `ghost`: **¿Ya tienes cuenta? Entra** → `/login`

## 6. Pie

Borde superior, `text-sm`, `muted-foreground`.

- Fila 1: símbolo + "Cartela" · "Carta digital para la hostelería independiente."
- Fila 2 (`<nav aria-label="Legal">`, enlaces de 44 de alto en móvil y 36 desde `md`): **Aviso legal** → `/aviso-legal` · **Privacidad** → `/privacidad` · **Cookies** → `/cookies`
- Fila 3: © 2026 Cartela. Servidores en la Unión Europea.

---

## Notas de implementación

- Todos los CTA a `/registro` y `/login` son `<a>` (`next/link`), no botones.
- Pendiente: con sesión activa, sustituir "Ya tengo cuenta" por **"Ir a mi panel"** → `/panel` (hoy la landing es estática y no lo hace).
- Anchos: contenido máx. 1120 px; textos largos máx. 38 rem.
- Animaciones: ninguna obligatoria. Si se añade aparición al hacer scroll, desactivarla con `prefers-reduced-motion`.
- La mini carta del hero (`menu-preview.tsx`) es una maqueta propia con tokens, no los componentes reales de la carta.
