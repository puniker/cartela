# Aclaraciones

Preguntas del clarifier y respuestas de la persona. Las escribe el host.

## Ronda 1 · 2026-12-15

### alcance-rehacer · ¿Se rehacen las tres plantillas desde cero o se ajusta lo que no coincida con la página 07 del Pencil?

Por qué importa: Cambia el tamaño: rehacer desde cero reescribe tres plantillas con riesgo de regresiones. Ajustar solo toca las diferencias reales. El código ya cita los nodos del diseño (ecEiO, g6R8G…).
Opciones: Ajustar: comparar cada pantalla con el export de Pencil y corregir solo las diferencias · Rehacer el interior de las tres desde cero · Ajustar Mantel y rehacer Noche y Mañana
Recomendación del clarifier: Ajustar: comparar cada pantalla con el export de Pencil y corregir solo las diferencias
**Respuesta:** Ajustar: comparar cada pantalla con el export de Pencil y corregir solo las diferencias

### parametros-conjunto · ¿Qué parámetros puede declarar el manifiesto como editables?

Por qué importa: Hoy Diseño ya edita color, acento, fondo y letra. La idea solo nombra color, acento y letra. Si se quita el fondo, hay que decidir qué pasa con el `background_color` ya guardado.
Opciones: Solo color principal, acento y letra; se retira el fondo editable · Color, acento, fondo y letra, como hoy; cada plantilla declara cuáles admite · Los de hoy más nuevos (mostrar fotos, densidad)
Recomendación del clarifier: Color, acento, fondo y letra, como hoy; cada plantilla declara cuáles admite
**Respuesta:** Color, acento, fondo y letra, como hoy; cada plantilla declara cuáles admite

### parametros-por-plantilla · ¿Qué declara cada plantilla?

Por qué importa: Define el contenido de los tres manifiestos y lo que ve el admin en Diseño. Noche es siempre oscura, así que su fondo no tiene sentido editable.
Opciones: Mantel: color, acento, fondo y letra (serif, rounded, sans). Mañana igual. Noche: color, acento y letra, sin fondo · Las tres con los cuatro parámetros · Las tres solo con color, acento y letra
Recomendación del clarifier: Mantel: color, acento, fondo y letra (serif, rounded, sans). Mañana igual. Noche: color, acento y letra, sin fondo
**Respuesta:** Mantel: color, acento, fondo y letra (serif, rounded, sans). Mañana igual. Noche: color, acento y letra, sin fondo

### datos-columnas · ¿Los parámetros se siguen guardando en las columnas actuales de `businesses` (`primary_color`, `accent_color`, `background_color`, `font_family`)?

Por qué importa: Si sí, no hay migración ni cambios en la API ni en `packages/shared`. Si cada plantilla necesitara su propio modelo, sería otra feature.
Opciones: Sí, columnas actuales, sin migración ni cambios de contrato · No, modelo por plantilla
Recomendación del clarifier: Sí, columnas actuales, sin migración ni cambios de contrato
**Respuesta:** Sí, columnas actuales, sin migración ni cambios de contrato

### valores-no-editables · Si una plantilla no declara un parámetro, ¿qué pasa con el valor que el negocio ya tenía guardado?

Por qué importa: Afecta a negocios existentes y al cambio de plantilla. Por ejemplo, un fondo guardado con Mantel y luego se pasa a Noche.
Opciones: Se conserva en BD pero la carta lo ignora y Diseño no lo muestra; al volver a una plantilla que lo admite se recupera · Se borra (se pone a null) al guardar con la nueva plantilla · Se aplica igualmente aunque no se pueda editar
Recomendación del clarifier: Se conserva en BD pero la carta lo ignora y Diseño no lo muestra; al volver a una plantilla que lo admite se recupera
**Respuesta:** Se conserva en BD pero la carta lo ignora y Diseño no lo muestra; al volver a una plantilla que lo admite se recupera

### galeria-proximamente · ¿Entran en el alcance las miniaturas de Diseño y las tarjetas «Próximamente» (pizarra, terraza, vermut, mercado)?

Por qué importa: Si entran, hay que tocar `coming-soon-templates.ts` y el selector. Si no, la feature se limita a las tres plantillas y al contrato del manifiesto.
Opciones: Solo las miniaturas de Mantel, Noche y Mañana; las tarjetas «Próximamente» no se tocan · Miniaturas y tarjetas «Próximamente» · Ninguna miniatura
Recomendación del clarifier: Solo las miniaturas de Mantel, Noche y Mañana; las tarjetas «Próximamente» no se tocan
**Respuesta:** Solo las miniaturas de Mantel, Noche y Mañana; las tarjetas «Próximamente» no se tocan

### carpetas-aparcadas · ¿Qué se hace con las carpetas aparcadas `escaparate/` y `deslizable/`?

Por qué importa: Están fuera del catálogo pero dentro de `templates/`. Si se quedan, los tests de conformidad y la regla «ningún fichero común nombra ids» deben seguir pasando.
Opciones: Se dejan intactas y fuera de alcance · Se eliminan · Se actualizan al nuevo contrato aunque sigan fuera del catálogo
Recomendación del clarifier: Se dejan intactas y fuera de alcance
**Respuesta:** Se eliminan

### comparacion-visual · ¿Cómo se comprueba la fidelidad visual con Pencil?

Por qué importa: Es el criterio principal de la feature y debe poder verificarse sin depender de la apreciación de quien valida.
Opciones: Capturas móviles de cada pantalla (portada, categoría, ficha, idioma, final, estados) comparadas con los PNG de `design/rediseno/export/07-carta-publica/`, con una tabla de diferencias aceptadas en la spec · Solo tests automáticos (conformidad y coherencia) más revisión humana · Tests visuales automáticos con diferencia de píxeles
Recomendación del clarifier: Capturas móviles de cada pantalla (portada, categoría, ficha, idioma, final, estados) comparadas con los PNG de `design/rediseno/export/07-carta-publica/`, con una tabla de diferencias aceptadas en la spec
**Respuesta:** Solo tests automáticos (conformidad y coherencia) más revisión humana
