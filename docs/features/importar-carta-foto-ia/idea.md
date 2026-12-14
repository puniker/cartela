# Importar la carta desde una foto con IA

## Problema
Un bar que se da de alta en Cartela suele tener su carta en papel. Para empezar tiene que teclear a mano decenas de platos con su precio y descripción, y muchos abandonan antes de terminar. Ejemplo: una pizzería con 6 categorías y 45 platos tarda más de una hora en dejar la carta lista.

## Para quién
Admin del negocio (quien crea el local), sobre todo justo después del onboarding o al renovar la carta. `staff` no importa cartas.

## Propuesta
En la Carta, un botón «Importar desde foto» abre un diálogo. El admin sube una o varias fotos de su carta. La API las envía a un modelo de IA (API de inferencia de DevExpert, compatible con OpenAI, `POST /chat/completions` con imagen) y devuelve una propuesta con:
- el **idioma detectado** de la carta (uno de los 8 admitidos: es, eu, ca, gl, en, fr, de, it). **El admin puede cambiarlo** antes de guardar;
- categorías con sus platos: nombre, precio, descripción y **alérgenos** (solo los del catálogo de 14 de la UE, y solo si aparecen en la carta o se deducen).

Los alérgenos sugeridos por la IA salen **ya marcados**, con un distintivo «sugerido por la IA», sin tener que aceptarlos uno a uno. El admin puede desmarcarlos o marcar otros. Se le recuerda que debe revisarlos antes de guardar.

La carta se importa en el idioma elegido, tal cual. No se traduce a otros idiomas: eso es otra feature, posterior.

El admin revisa todo en el mismo diálogo: edita, borra o añade filas. Solo al confirmar se crean las categorías y los platos. Si cancela, no se guarda nada.

La llamada a la IA solo se hace desde la API, con `fetch` y sin dependencias nuevas. Configuración en `apps/api`: `AI_BASE_URL` (https://inference.devexpert.io/v1), `AI_API_KEY` y `AI_MODEL` (`chat`), documentadas sin valor secreto en `apps/api/.env.example`. La IA se accede por un puerto, con un proveedor falso en los tests (nunca llamadas reales).

## Valor
Reduce la mayor fricción de la activación: pasar de la carta en papel a una carta digital con QR en minutos. Encaja con el posicionamiento de «sin instalar nada» y con que hoy todo es gratis.

## Encaje con las reglas de CLAUDE.md
- Multi-tenant: la ruta exige `business_id` y permiso de edición de carta de admin; lo creado se filtra siempre por `business_id`.
- Mutaciones por server action y `revalidateMenu(businessId)` tras guardar. La propuesta (lectura generada) no escribe nada.
- Secretos: `AI_API_KEY` solo en `apps/api/.env` y en el entorno del NAS; nunca en el repo ni en el cliente.
- Errores: códigos nuevos en `ERROR_CODES` y traducción en `lib/errors.ts`.
- Alérgenos (regla 7): se usan los 14 fijos del catálogo; la IA solo los sugiere y no inventa otros ni traduce sus textos. Salen preseleccionados pero el admin los ve y puede cambiarlos antes de guardar. Riesgo de seguridad alimentaria: no se guarda nada sin pasar por el diálogo de revisión con los alérgenos visibles.
- Traducción automática (regla 8): no se traduce nada; solo se importa en el idioma elegido.
- Idiomas (regla 6): `es` es la base obligatoria; ver duda sobre qué pasa si el idioma elegido no es `es`.
- Imágenes (regla 10): solo PNG, JPEG y WebP validando el tipo real; las fotos son temporales y no se guardan en `FileStorage`.
- Sin tickets ni pagos: los precios son los de la carta, nada más.
- UI en castellano, objetivos táctiles ≥ 44 px, foco visible, móvil primero (la foto se hará desde el móvil).

## Dudas para el clarifier
- **Idioma base:** el modelo tiene `es` como base obligatoria. Si el idioma elegido (detectado o corregido) no es `es`, ¿el contenido se guarda como traducción en ese idioma y `es` queda vacío, se guarda en `es` igualmente, o se bloquea hasta tener `es`? ¿Se activa ese idioma en `enabled_languages` si no lo estaba?
- Alérgenos: ¿qué se hace si el plato no menciona alérgenos y la IA solo los deduce del nombre (se marcan igualmente con el distintivo)?
- ¿Cómo se envía la foto a la API: la web la reenvía en una server action (límite de tamaño de Vercel) o el navegador usa un ticket de subida como las imágenes?
- ¿Máximo de fotos por importación y tamaño por foto? ¿Se redimensionan antes?
- ¿Qué pasa si el negocio ya tiene categorías o platos: se añaden siempre, se fusionan con categorías del mismo nombre o se avisa de duplicados?
- ¿Cómo se guarda: con server actions existentes en secuencia o con una ruta de importación en bloque atómica (todo o nada)?
- Precios: ¿cómo se tratan precios ausentes, ilegibles o varios por plato (tamaños, medias raciones)? ¿Se puede guardar un plato sin precio?
- Formato de precio de la IA (céntimos o decimal con coma) y qué se hace con textos que no son platos.
- ¿Se limita el uso (p. ej. N importaciones por día y negocio) para controlar coste y abuso?
- Aviso de privacidad: las fotos se envían a un proveedor externo; ¿qué texto se muestra y se guarda algún registro del consentimiento?
- ¿Qué se muestra durante la espera (puede tardar decenas de segundos) y qué timeout tiene la llamada?
- Los platos importados, ¿entran publicados/disponibles o ocultos hasta que el admin los revise?

## Fuera de alcance
- Traducir la carta importada a otros idiomas (feature posterior).
- Importar desde PDF o desde una URL.
- Fotos de platos.
- Detectar cambios de precio en una carta ya cargada (reimportar y comparar).
- Importar a la carta de un negocio con varias cartas o con staff.
- Historial de importaciones y cuotas por plan.
- Posibles siguientes features: traducción de lo importado, reimportación con comparación, límite de uso por negocio, importar desde PDF.

## Tamaño
M: un puerto de IA con adaptador real y falso, una ruta de API, tal vez una ruta de guardado en bloque, un diálogo de revisión con alérgenos y selector de idioma, y varios códigos de error. Si el clarifier ve que crece, partir en (1) API de propuesta + diálogo de solo lectura y (2) edición y guardado.
