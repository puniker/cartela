# Imágenes del rediseño v4

Origen: `design/rediseno/cartela-rediseno.pen` (banco de fotos `U7IL6`, página «02 · Sistema», y las maquetas de la landing). WebP con calidad 80–82. Las fotos originales miden 1408 × 768 (la terraza, 1376 × 768): no hay versión de 1600 px porque no se amplían. `-800` es la misma foto a 800 px de ancho, para cuando se muestra pequeña.

Todas las fotos van con `object-fit: cover` y centradas, como en el diseño.

## Fotos

| Fichero | Pantalla y bloque | Tamaño mostrado (CSS px) |
|---|---|---|
| `foto-terraza-bar.webp` | Landing escritorio · Hero · «Visual hero», foto detrás del móvil (`mt44Q`) | 500 × 600, radio 32 |
| `foto-terraza-bar.webp` | Landing móvil · «Visual», foto detrás del móvil (`j30KuR`) | 350 × 340, radio 28 |
| `foto-encargada-barra-vertical.webp` | Acceso · Entrar y Crear cuenta (escritorio) · columna izquierda (`j7nb8`), con degradado `#0B102000` 45 % → `#0B1020E6` 100 % y la cita encima | 640 × alto de la ventana (900 en el diseño) |
| `foto-encargada-barra.webp` | La misma foto sin recortar (horizontal), por si la columna cambia de proporción | — |
| `plato-croquetas(-800).webp` | Carta de muestra Mantel (landing hero, plantillas, vista previa del panel, carta pública) | 84 × 84, radio 12 |
| `plato-ensaladilla(-800).webp` | Carta de muestra Mantel | 84 × 84 |
| `plato-gambas-al-ajillo(-800).webp` | Carta de muestra Mantel; Inicio del panel · Agotados | 84 × 84 · 48 × 48 |
| `plato-pulpo-a-la-gallega(-800).webp` | Inicio del panel · Agotados | 48 × 48 |
| `plato-tortilla(-800).webp` | Banco de fotos (sin uso en pantallas) | — |
| `plato-bacalao-al-pil-pil(-800).webp` | Panel · Editar plato · foto actual / móvil | 160 × 120 · 358 × 150 |
| `bebida-gin-tonic(-800).webp` | Carta Noche · portada y ficha; landing · Plantillas · teléfono Noche | 390 × 300 · 390 × 400 |
| `bebida-vermut(-800).webp` | Carta Noche · Categoría · «Vermut de la casa» | 350 × 190 |
| `bebida-espresso-martini(-800).webp` | Carta Noche · Categoría · «Espresso Farola» | 350 × 190 |
| `desayuno-tostada-con-tomate(-800).webp` | Carta Mañana · tarjeta; landing · Plantillas · teléfono Mañana | 169 × 120 |
| `desayuno-zumo-de-naranja(-800).webp` | Carta Mañana · tarjeta | 169 × 120 |
| `desayuno-bowl-de-yogur(-800).webp` | Carta Mañana · tarjeta | 169 × 120 |
| `desayuno-churros-con-chocolate(-800).webp` | Carta Mañana · tarjeta y ficha de plato (hoja) | 169 × 120 · 350 × 210 |
| `desayuno-cafe(-800).webp` | Miniatura de la plantilla Mañana (Diseño) | 67 × 26 |

Para miniaturas (≤ 200 px) usa la versión `-800`; para la portada y la ficha de Noche o la hoja de Mañana, la grande.

## Maquetas de móvil (landing)

Recortadas al cuerpo del teléfono, sin el fondo de la sección ni la sombra. Fondo transparente con las esquinas redondeadas. Si quieres la sombra del diseño, ponla en CSS: `filter: drop-shadow(0 30px 60px rgb(11 16 32 / 0.25))`.

| Fichero | Pantalla y bloque | Tamaño mostrado (CSS px) |
|---|---|---|
| `maqueta-hero-movil-mantel.webp` | Landing escritorio · Hero · móvil con la carta Mantel (`t5GRvV`), encima de la foto de la terraza | 406 × 700 (imagen a 2x) |
| `maqueta-hero-movil-mantel-pequena.webp` | Landing móvil · «Visual» · móvil pequeño (`iPlsB`) | 226 × 440 (2x) |
| `maqueta-plantilla-mantel.webp` | Landing · Plantillas · teléfono Mantel (`m9ylNV`) | 406 × 600 (2x) |
| `maqueta-plantilla-noche.webp` | Landing · Plantillas · teléfono Noche (`QdlRP`) | 406 × 600 (2x) |
| `maqueta-plantilla-manana.webp` | Landing · Plantillas · teléfono Mañana (`Tk2Y6`) | 406 × 600 (2x) |

El aviso flotante del hero («Agotado · Gambas al ajillo · hace 1 min», `ko0t5`) no va en la imagen: es UI y se maqueta con los componentes (etiqueta «Agotado» sobre tarjeta `surface`, radio 16).
