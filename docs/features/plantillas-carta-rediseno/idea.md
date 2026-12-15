# Rehacer las cartas Mantel, Noche y Mañana según el diseño de Pencil

## Problema
La página «07 · Carta pública» de `design/rediseno/cartela-rediseno.pen` define tres cartas: Mantel (restaurante), Noche (bar de copas) y Mañana (cafetería). El código ya tiene tres plantillas con esos ids (`templates/mantel|noche|manana/`), cada una con su manifiesto, pero no hay garantía de que coincidan con el diseño final. Además, qué se puede personalizar en cada carta está fijado de forma común en Diseño (color principal, acento, letra), no lo decide cada plantilla. Hoy, si una carta futura solo admitiera cambiar el color, Diseño seguiría mostrando la letra y el acento.

## Para quién
- Admin del local: elige la carta y la personaliza en Diseño.
- Cliente de la carta: abre el QR y ve la carta en móvil.

## Propuesta
- Rehacer el interior de las tres plantillas contra el diseño de Pencil: portada, categorías, fichas de plato, selector de idioma, final y estados. Se descarta lo que no case con el diseño.
- Conservar los ids `mantel`, `noche` y `manana` y su fila en la BD. Así no hace falta migración y los negocios existentes no pierden su elección.
- Cada plantilla queda encapsulada en su carpeta y declara en su manifiesto qué parámetros son editables (color principal, acento, letra de los títulos y sus valores permitidos). Diseño y la vista previa leen esa declaración y no conocen ids de plantilla.
- Actualizar la guía `templates/README.md` y `design/plantillas-carta.md` para que añadir la cuarta carta sea copiar una carpeta y una línea en el catálogo.

## Valor
Es la base para añadir más cartas sin tocar código común, y deja la carta pública alineada con el diseño vigente.

## Encaje con las reglas de CLAUDE.md
- Carta pública rápida y fresca (regla 9): se mantiene `'use cache'` con `cacheTag` y sin cookies; plantillas universales y con la regla de islas del README para no cargar JS ni CSS ajeno.
- Alérgenos (7): icono y texto, sin traducir automáticamente.
- Idiomas (6): 8 idiomas, fallback a `es`, textos propios con los 8 completos.
- Visitas (13): el contador no cambia; no se añaden cookies ni almacenamiento.
- Accesibilidad (11): AA en la paleta fija de cada plantilla, incluida Noche, objetivos ≥ 44 px y foco visible.
- Mutaciones de diseño siguen por server action y `revalidateMenu`.
- Pie «hecha con Cartela» siempre último. Sin pedidos, pagos ni tickets (1).

## Dudas para el clarifier
- ¿Qué difiere hoy entre el código y la página 07 del Pencil? ¿Se rehace desde cero o se ajusta lo que no case? (El código ya cita los nodos del diseño.)
- ¿«Borrar las actuales» incluye también las miniaturas de Diseño y las tarjetas «Próximamente» (pizarra, terraza, vermut, mercado)?
- ¿Qué parámetros editables más allá de color principal, acento y letra (por ejemplo fondo, mostrar fotos, densidad)? ¿Cuáles por plantilla?
- ¿La paleta de cada plantilla sigue siendo fija (Noche siempre oscura) o se puede cambiar el fondo?
- ¿Se guardan los parámetros en las columnas actuales (`primary_color`, `accent_color`, `font_family`) o hace falta un modelo por plantilla? Eso sería una migración y cambia el contrato.
- ¿Se mantiene la personalización existente de los negocios tal cual al cambiar de plantilla?
- ¿Qué hacer con las carpetas aparcadas `escaparate/` y `deslizable/` (`specs/plantillas-carta-v2/pendiente-escaparate-deslizable.md`)? ¿Se dejan fuera?

## Fuera de alcance
- Cartas nuevas (Escaparate, Deslizable, Pizarra, Terraza, Vermut, Mercado).
- Parámetros nuevos por encima de color, acento y letra, y cualquier modelo de datos por plantilla (siguiente feature si se pide).
- Traducción automática, cambios en API y visitas.

## Tamaño
M. No toca API ni migraciones, pero reescribe tres plantillas y el contrato del manifiesto. Si el clarifier descubre mucha diferencia con el Pencil, partir por plantilla: una por feature, empezando por el contrato de parámetros con Mantel.
