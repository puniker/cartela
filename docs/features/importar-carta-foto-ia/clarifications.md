# Aclaraciones

Preguntas del clarifier y respuestas de la persona. Las escribe el host.

## Ronda 1 · 2026-12-14

### idioma-base · Si el idioma de la carta importada no es castellano, ¿cómo se guarda, dado que es.name es obligatorio en BD?

Por qué importa: Decide el modelo de datos (es obligatorio por CHECK), qué ve la carta pública y si se activa el idioma en enabled_languages.
Opciones: Bloquear: solo se importa si el idioma elegido es es (aviso claro en el diálogo) · Guardar el texto en es igualmente (como base) y no tocar otros idiomas · Guardar el texto en el idioma elegido y copiarlo también en es como base provisional; activar el idioma en enabled_languages · Guardar solo en el idioma elegido, y es queda con el mismo texto marcado para revisar
Recomendación del clarifier: Guardar el texto en el idioma elegido y copiarlo también en es como base provisional; activar el idioma en enabled_languages
**Respuesta:** Guardar el texto en el idioma elegido y copiarlo también en es como base provisional; activar el idioma en enabled_languages

### transporte-fotos · ¿Cómo llegan las fotos a la API?

Por qué importa: Vercel limita el cuerpo de las funciones (~4,5 MB); afecta a la arquitectura y al tamaño máximo real de las fotos.
Opciones: El navegador reduce cada foto (lado mayor 1600 px, JPEG) y la server action de la web la reenvía a la API en multipart · El navegador la sube a la API con un ticket de un solo uso, como las imágenes de platos · La server action recibe la foto original sin reducir
Recomendación del clarifier: El navegador reduce cada foto y la server action la reenvía a la API en multipart
**Respuesta:** El navegador reduce cada foto (lado mayor 1600 px, JPEG) y la server action de la web la reenvía a la API en multipart

### limites-fotos · ¿Cuántas fotos y de qué tamaño por importación?

Por qué importa: Controla coste de IA, tiempo de espera y el límite del cuerpo de la petición.
Opciones: Hasta 4 fotos, 5 MB cada una antes de reducir · Hasta 6 fotos, 5 MB cada una · Hasta 10 fotos, 3 MB cada una
Recomendación del clarifier: Hasta 4 fotos, 5 MB cada una antes de reducir
**Respuesta:** Hasta 6 fotos, 5 MB cada una

### duplicados · Si el negocio ya tiene categorías, ¿cómo se importa?

Por qué importa: Cambia la lógica de guardado y el diálogo (fusión vs. añadir).
Opciones: Siempre se añaden categorías y platos nuevos al final, sin fusionar · Se fusionan con una categoría existente del mismo nombre (sin distinguir mayúsculas), añadiendo los platos al final · Se añaden y se avisa en el diálogo de posibles duplicados por nombre
Recomendación del clarifier: Se fusionan con una categoría existente del mismo nombre, añadiendo los platos al final
**Respuesta:** Se fusionan con una categoría existente del mismo nombre (sin distinguir mayúsculas), añadiendo los platos al final

### precios · ¿Cómo se tratan los platos con varios precios (tamaños, medias raciones) o sin precio legible?

Por qué importa: El modelo solo tiene un price_cents; define qué propone la IA y qué puede guardar el admin.
Opciones: Un solo precio: se toma el primero y el resto se añade al final de la descripción; sin precio se puede guardar (precio vacío) · Un solo precio: se toma el menor; el resto se ignora; sin precio se puede guardar · Se obliga a corregir las filas sin precio antes de guardar
Recomendación del clarifier: Un solo precio: se toma el primero y el resto se añade al final de la descripción; sin precio se puede guardar
**Respuesta:** Un solo precio: se toma el primero y el resto se añade al final de la descripción; sin precio se puede guardar (precio vacío)

### limite-uso · ¿Se limita el número de importaciones por negocio?

Por qué importa: Cada propuesta cuesta una llamada a la IA; afecta a si hace falta tabla o contador.
Opciones: Sí: 5 propuestas por negocio y día, contadas en memoria con el rate limit existente (sin tabla nueva) · Sí: 5 por negocio y día, con tabla nueva para que persista tras reiniciar · No, solo el rate limit por IP/sesión actual
Recomendación del clarifier: Sí: 5 propuestas por negocio y día, contadas en memoria con el rate limit existente
**Respuesta:** No, solo el rate limit por IP/sesión actual

### privacidad · ¿Qué aviso de privacidad se muestra al enviar fotos a un proveedor externo?

Por qué importa: Define el texto y si se guarda algo nuevo en BD.
Opciones: Un aviso fijo en el diálogo antes de subir («las fotos se envían a un servicio de IA para leerlas y no se guardan»), sin registrar consentimiento · Casilla obligatoria de aceptación, sin registrarla en BD · Casilla obligatoria y registro de la aceptación (tabla nueva)
Recomendación del clarifier: Un aviso fijo en el diálogo antes de subir, sin registrar consentimiento
**Respuesta:** Un aviso fijo en el diálogo antes de subir («las fotos se envían a un servicio de IA para leerlas y no se guardan»), sin registrar consentimiento

### visibilidad · Los platos y categorías importados, ¿entran visibles en la carta pública?

Por qué importa: Si la carta ya está publicada, lo importado sale al público en cuanto se confirma.
Opciones: Sí, visibles y disponibles (como cualquier alta manual); el admin ya los revisó en el diálogo · Las categorías entran ocultas (is_visible=0) hasta que el admin las muestre
Recomendación del clarifier: Sí, visibles y disponibles; el admin ya los revisó en el diálogo
**Respuesta:** Sí, visibles y disponibles (como cualquier alta manual); el admin ya los revisó en el diálogo
