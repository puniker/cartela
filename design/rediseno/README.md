# Diseño Cartela v4 (Pencil)

Fuente de verdad visual del rediseño v4. Decisiones e implementación: [`specs/rediseno-v4/spec.md`](../../specs/rediseno-v4/spec.md); sistema visual en código: [`design/sistema-visual.md`](../sistema-visual.md).

## Qué hay aquí

| Ruta | Qué es |
|---|---|
| `cartela-rediseno.pen` | Fichero de diseño de [Pencil](https://pen.dev) (propuesta v4). Está cifrado: solo se abre con la app de Pencil o con sus herramientas MCP, no con un editor de texto. |
| `export/` | Exportación para desarrollo: una imagen PNG por pantalla y un `screens.html` (HTML/CSS) por página. |
| `export/INDEX.txt` | Índice de la exportación, una línea por pantalla: `<carpeta>/<id>.png \| <nombre de la pantalla>`. |
| `export/marca-svg/` | Símbolo (`qhI70.svg`) y logotipo horizontal (`pkivd.svg`) en SVG. |
| `assets-web.md` | Qué imagen de la web (`apps/web/public/images/rediseno/`) sale de qué pantalla y bloque del diseño, y a qué tamaño se muestra. |
| `generated*.png` | Fotos del banco de imágenes generadas en Pencil (JPEG de 1408 × 768 pese a la extensión). Las versiones optimizadas para la web están en `apps/web/public/images/rediseno/`. |
| `scripts/qr.js` | Script de Pencil que dibuja el QR de muestra (nodo de script del `.pen`). |

## Organización del `.pen` (7 páginas)

| Página | Carpeta de `export/` | Contenido |
|---|---|---|
| 01 · Marca | `01-marca` | Identidad, componentes de marca e índice de la propuesta |
| 02 · Sistema | `02-sistema` | Componentes (`fP1Tv`), claro y oscuro (solo se implementa el claro), banco de fotos, QR de muestra |
| 03 · Landing y legal | `03-landing-y-legal` | Landing escritorio y móvil, plantilla legal |
| 04 · Acceso y onboarding | `04-acceso-y-onboarding` | Entrar, crear cuenta, recuperar y nueva contraseña; onboarding (nombre, logo, ubicación, listo) en móvil y escritorio |
| 05 · Panel escritorio | `05-panel-escritorio` | Inicio, Carta (también vacía), editar y nuevo plato, diálogo de categoría, Idiomas, Diseño (también viendo una plantilla «Próximamente»), QR y carteles, Ajustes, Equipo (próximamente), Visitas (con datos y estados vacíos), «Ver como cliente» |
| 06 · Panel móvil y tablet | `06-panel-movil-y-tablet` | Móvil (390 px): Inicio, Carta, buscar y marcar agotado, editar plato, Más, Visitas, Idiomas; tablet horizontal (1180 px): Carta en servicio |
| 07 · Carta pública | `07-carta-publica` | Componentes de la carta; Mantel, Noche y Mañana (hoja de idiomas, fichas de bebida y de plato, final de la carta); estados (no disponible, vacía, dirección que no existe) y fichas de especificación |

Los ids (`Q8YWqT`, `dipJ4`…) son los de los nodos del `.pen`; el código y las specs los citan para localizar cada pantalla.

## Cómo usar la exportación

- **Las imágenes mandan sobre el HTML.** El `screens.html` sirve para medir (tamaños, radios, colores, pesos), no para copiar su marcado.
- Busca la pantalla en `export/INDEX.txt` por su nombre y abre el PNG.
- Las pantallas de modo oscuro no se implementan (spec v4 D1). Las de Visitas sí, salvo «Platos más abiertos» (`specs/visitas/spec.md`, que sustituye a D3).

## Regenerar la exportación desde Pencil

Hace falta la app de Pencil abierta con `cartela-rediseno.pen`. Con las herramientas MCP de Pencil (`get_app_state` para obtener la URI del documento y `execute` para lanzar el script):

1. Para cada página, exportar sus pantallas en PNG a su carpeta: `Export([<ids de las pantallas>], "png", "design/rediseno/export/<carpeta>")`. Cada nodo se escribe como `<id>.png`, a 2x por defecto.
2. Exportar la misma página en HTML/CSS: `Export([<ids>], "html-css", "design/rediseno/export/<carpeta>/screens.html")`.
3. Para la marca en vectorial: `Export([<id del símbolo>, <id del logotipo>], "svg", "design/rediseno/export/marca-svg")`.
4. Rehacer `export/INDEX.txt` con una línea `<carpeta>/<id>.png | <nombre del nodo>` por pantalla (los nombres salen del árbol del documento con `Get`).
5. Si cambian fotos o maquetas usadas en la web, volver a generar los WebP de `apps/web/public/images/rediseno/` y actualizar `assets-web.md`.

Guarda el `.pen` antes de exportar (`save`) y conserva los nombres de fichero (`<id>.png`): el índice, las specs y los comentarios del código citan esos ids.
