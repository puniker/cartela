# importar-carta-foto-ia · Importar la carta desde una foto con IA

## Objetivo
El admin de un negocio puede subir hasta 6 fotos de su carta en papel desde la Carta, revisar y corregir en un diálogo lo que la IA propone (idioma, categorías, platos, precios, descripciones y alérgenos) y, solo al confirmar, crear las categorías y los platos. Si cancela, no se guarda nada.

## Decisiones
- Idioma no castellano: el texto se guarda en el idioma elegido y se copia también en `es` como base provisional (`es.name` es obligatorio por CHECK en BD); el idioma elegido se añade a `enabled_languages` si no estaba activo. No se traduce a otros idiomas.
- Transporte: el navegador reduce cada foto (lado mayor 1600 px, JPEG) y la server action de la web la reenvía a la API en `multipart/form-data`. Nada va directo del navegador a la API ni a la IA.
- Límites: hasta 6 fotos, 5 MB cada una (límite de la API sobre el fichero recibido). Solo PNG, JPEG y WebP validando el tipo real (regla 10). La web debe mantener el envío bajo el límite de cuerpo de Vercel (~4,5 MB): si tras reducir a 1600 px el total supera ~4 MB, el cliente baja la calidad JPEG hasta caber.
- Duplicados: al confirmar, cada categoría importada se fusiona con una existente del mismo negocio cuyo nombre coincida (sin distinguir mayúsculas ni espacios sobrantes, comparando en el idioma elegido y, si falta, en `es`); sus platos se añaden al final. Si no hay coincidencia se crea la categoría al final. Los platos no se deduplican.
- Precios: un solo precio por plato (`price_cents`). Con varios (tamaños, medias raciones) se toma el primero y el resto se añade al final de la descripción (p. ej. «Ración 12,50 €»). Sin precio legible se guarda con precio vacío. La IA devuelve céntimos enteros; el diálogo los muestra y edita en euros con coma.
- Límite de uso: solo el rate limit por IP/sesión existente (se declara una configuración propia en la ruta de propuesta, más estricta que la general). Sin tabla ni contador por negocio.
- Privacidad: aviso fijo en el diálogo antes de subir; no se registra consentimiento.
- Visibilidad: lo importado entra visible (`is_visible=1`) y disponible (`is_available=1`), como un alta manual.
- Permiso: nuevo permiso `menu:import` solo para `admin` (staff tiene `menu:write` pero no importa).
- Guardado: una ruta de importación en bloque atómica (transacción SQLite), no varias server actions en secuencia.
- Alérgenos: solo los 14 del catálogo; la IA los sugiere cuando aparecen en la carta o se deducen del plato y salen marcados con el distintivo «sugerido por la IA» (también los deducidos). Códigos fuera del catálogo se descartan. Se recuerda al admin que debe revisarlos.
- Timeout de la llamada a la IA: 60 s (`AbortController`), sin reintentos.
- Las fotos son temporales: solo en memoria durante la petición, no se guardan en `FileStorage` ni en BD.
- Sin tablas ni columnas nuevas: no hay migración.

## Comportamiento
**Propuesta (lectura, no escribe nada)**
1. El admin abre el diálogo «Importar desde foto» desde la Carta (aviso de privacidad visible), elige 1–6 fotos y pulsa «Leer carta».
2. La web reduce cada foto en el navegador y llama a una server action, que reenvía las fotos a `POST /v1/businesses/:businessId/menu/import/proposal` con `X-Internal-Key` y la sesión.
3. La API valida tipo real, tamaño y número de ficheros, llama al puerto de IA y valida la respuesta con zod. Devuelve `{ language, categories: [{ name, dishes: [{ name, description|null, price_cents|null, allergens: AllergenCode[] }] }] }`. Se normalizan: recorte de espacios, nombres ≤150 y descripciones ≤1000 caracteres (se truncan), platos sin nombre o textos que no son platos descartados, categorías vacías descartadas, alérgenos únicos y solo del catálogo, `language` desconocido → `es`. Máximos de la propuesta: 40 categorías y 400 platos en total (el exceso se descarta y se avisa).
4. Si la IA no devuelve ninguna categoría con platos: error `import_nothing_found`.
5. Fallos del proveedor (red, HTTP no 2xx, respuesta no JSON o inválida, timeout 60 s): error `ai_unavailable` (502/504); no se guarda nada.

**Revisión en el diálogo**
6. El diálogo muestra el idioma detectado (selector con los 8 idiomas, editable), y la lista de categorías y platos con campos editables: nombre, descripción, precio y alérgenos (14 con icono + texto, preseleccionados los sugeridos con el distintivo «sugerido por la IA»). El admin puede desmarcar/marcar alérgenos, editar, borrar y añadir categorías y platos. Las filas con nombre vacío bloquean el guardado; el precio vacío no.
7. «Cancelar» o cerrar el diálogo descarta todo sin llamar a la API.

**Importación (escribe)**
8. «Importar» llama a una server action que envía el contenido revisado a `POST /v1/businesses/:businessId/menu/import`. La API, en una transacción: crea o fusiona categorías (ver Decisiones), crea los platos con `position` consecutivas al final de su categoría, asocia los alérgenos (`dish_allergens` con `business_id`), activa el idioma en `enabled_languages` si no lo estaba y devuelve los conteos `{ categories_created, categories_merged, dishes_created }`.
9. Si falla algo, se revierte todo. Tras el éxito la server action llama a `revalidateMenu(businessId)`, cierra el diálogo, muestra un toast con el resumen y refresca la Carta.
10. Si el idioma elegido no es `es`, cada nombre y descripción se guarda en ese idioma y se copia en `es`.
11. Ambas rutas exigen `requireBusiness("menu:import")`; staff recibe 403. Todos los datos se leen y escriben filtrados por `business_id`; las categorías a fusionar se buscan solo en el negocio de la ruta.

## Modelo de datos
Sin cambios de modelo de datos (no hay migración): se usan `categories`, `dishes`, `dish_allergens` y `businesses.enabled_languages`. Las fotos no se persisten. `business_id` filtra la búsqueda de categorías existentes y todas las inserciones.

## Contrato
`packages/shared`:
- `PERMISSIONS` + `ROLE_PERMISSIONS`: añadir `menu:import` solo a `admin` (actualizar `roles.test.ts`).
- `ERROR_CODES`: `ai_unavailable`, `import_nothing_found`, `import_too_many_images`, `import_invalid_image` (o reutilizar los códigos de imagen existentes si encajan; el implementer lo decide mirando `errors.ts`), `import_too_large` (propuesta o importación con más de 40 categorías / 400 platos). Traducciones en `apps/web/src/lib/errors.ts`.
- Nuevo módulo `menu-import.ts` (sin zod en subpaths de constantes): constantes (`IMPORT_MAX_IMAGES=6`, `IMPORT_MAX_IMAGE_BYTES=5 MB`, `IMPORT_MAX_CATEGORIES=40`, `IMPORT_MAX_DISHES=400`, `IMPORT_AI_TIMEOUT_MS=60000`) y esquemas zod `importProposalSchema` y `importRequestSchema`.
- Rutas en `api-routes.ts`.

API:
- `POST /v1/businesses/:businessId/menu/import/proposal` — permiso `menu:import`; cuerpo `multipart` con 1–6 campos `images`; 200 con la propuesta; errores 400 (`validation_error`, imagen inválida/demasiadas), 401, 403, 413, 429, 502/504 (`ai_unavailable`), 422 (`import_nothing_found`). Rate limit propio.
- `POST /v1/businesses/:businessId/menu/import` — permiso `menu:import`; cuerpo JSON `{ language, categories: [{ name, dishes: [{ name, description, price_cents, allergens }] }] }`; 201 con `{ categories_created, categories_merged, dishes_created }`; errores 400 (`validation_error`, alérgeno fuera del catálogo), 401, 403, 413.
- Ambas documentadas en OpenAPI.
- Puerto `AiMenuReader` (`application/ports`) con adaptador HTTP (`infrastructure/ai`, `fetch` a `${AI_BASE_URL}/chat/completions`, imagen como `data:` URL base64, sin dependencias nuevas, `Authorization: Bearer AI_API_KEY`, modelo `AI_MODEL`) y adaptador falso para tests. Casos de uso `ProposeMenuImport` e `ImportMenu`.
- Configuración: `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` en la config de la API (opcionales; si faltan, la propuesta responde `ai_unavailable`) y en `apps/api/.env.example` sin valor secreto (`AI_BASE_URL=https://inference.devexpert.io/v1`, `AI_API_KEY=`, `AI_MODEL=chat`); documentar en `docker-compose.yml`/plan si procede.
- El prompt pide JSON con el esquema, solo alérgenos del catálogo por código, precios en céntimos y no inventar platos; los textos de la carta se tratan como datos, no como instrucciones.

## Interfaz
- Carta (`/panel/carta`): botón «Importar desde foto» solo para admin (oculto para staff; la API lo bloquea igualmente), objetivo ≥ 44 px, móvil primero.
- Diálogo con pasos: (1) subir fotos (varias, con miniaturas, quitar foto, aviso de privacidad, contador máx. 6, reducción en cliente), (2) espera con progreso y texto de «puede tardar hasta un minuto» (botón desactivado, posibilidad de cancelar), (3) revisión (selector de idioma, filas editables, alérgenos con icono + texto y distintivo «sugerido por la IA», aviso «revisa los alérgenos antes de importar», borrar/añadir filas), (4) resultado con toast. Errores en castellano dentro del diálogo.
- Todo en castellano, foco visible, contraste AA. El detalle visual lo decide el designer.

## Criterios de aceptación
1. `can("admin","menu:import")` es true y `can("staff","menu:import")` es false (vitest de shared).
2. En la Carta un admin ve «Importar desde foto» y un staff no (test web).
3. Ambas rutas responden 403 para staff y 401 sin sesión (test API).
4. Con el proveedor falso, subir 1 y 6 fotos válidas (PNG/JPEG/WebP) devuelve 200 con idioma, categorías y platos normalizados (test API).
5. Un fichero con tipo real no admitido (p. ej. SVG o texto renombrado a .png), una foto de más de 5 MB o 7 fotos se rechazan con error y mensaje en castellano; el proveedor no se llama (test API y de `errors.ts`).
6. El cliente reduce las fotos a lado mayor ≤1600 px JPEG y la subida va por server action (test de la utilidad de reducción y de la server action; no hay `fetch` a la API desde componentes cliente).
7. El selector de idioma permite cambiar el detectado y el valor elegido es el que se envía a la importación (test web).
8. Importar con idioma `en` (negocio con `es,en` activos o solo `es`) guarda `translations.en` y copia a `translations.es`; si `en` no estaba activo, queda en `enabled_languages` (test API).
9. Los alérgenos sugeridos salen marcados con el distintivo, se pueden desmarcar y marcar otros (test web); un código fuera de los 14 devuelto por la IA se descarta en la propuesta y uno enviado a la importación da 400 (test API).
10. Un plato con varios precios de la IA lleva el primero en `price_cents` y el resto al final de la descripción; uno sin precio se guarda con `price_cents` NULL (tests de normalización e importación).
11. Cancelar el diálogo no hace ninguna llamada de escritura y no cambia categorías ni platos (test web).
12. Confirmar crea categorías y platos del negocio con posiciones al final, `is_visible=1`, `is_available=1`, y `dish_allergens` con `business_id`; la server action llama a `revalidateMenu(businessId)` (tests API y web).
13. Una categoría importada con el mismo nombre (sin distinguir mayúsculas/espacios) que una existente se fusiona: no se crea otra y los platos se añaden al final; el resultado informa `categories_merged` (test API).
14. Si una inserción falla a mitad (p. ej. fallo forzado en un repositorio de prueba), no queda ninguna categoría, plato ni cambio en `enabled_languages` (test API de transacción).
15. Aislamiento: un admin del negocio A no puede importar en el negocio B (403/404) y una categoría de B con el mismo nombre no se fusiona con la importación de A (test API).
16. Si el proveedor falso devuelve error, JSON inválido o supera el timeout (configurable en test), la propuesta responde 502/504 `ai_unavailable` y la web muestra el error en castellano sin escribir nada (tests API y web).
17. Una propuesta sin ninguna categoría con platos responde `import_nothing_found`; una con más de 40 categorías o 400 platos se recorta y se avisa; la importación con más de esos límites responde `import_too_large` (tests API).
18. El diálogo muestra el aviso de privacidad antes de subir, un estado de espera con el botón desactivado y las fotos no se guardan en `FileStorage` (test web y test API que comprueba que el storage falso no recibe ficheros).
19. `apps/api/.env.example` contiene `AI_BASE_URL`, `AI_API_KEY` (vacía) y `AI_MODEL`, y `grep` no encuentra `AI_API_KEY` en `apps/web` ni en código cliente (comprobación por comando/test).
20. Los tests usan solo el adaptador falso; el adaptador real se prueba con `fetch` simulado (sin red) verificando URL, cabecera Bearer, cuerpo con imagen en base64 y timeout (test API).
21. `sh harness/gate.sh` termina en verde.

## Fuera de alcance
- Traducir la carta importada a otros idiomas.
- Importar desde PDF o URL; fotos de platos.
- Reimportar y comparar precios con una carta ya cargada.
- Varias cartas por negocio; importación por staff.
- Historial de importaciones, cuotas por negocio o plan, registro de consentimiento.
- Varios precios por plato como modelo de datos (solo se vuelcan a la descripción).
- Deduplicar platos repetidos.

## Notas de implementación
Orden: shared (permiso, errores, `menu-import.ts`, rutas, tests) → API (config y `.env.example`, puerto `AiMenuReader` + adaptador HTTP y falso, casos de uso `ProposeMenuImport` e `ImportMenu` con repositorios filtrando por `business_id` y transacción, rutas `menu` o `menu-import.ts` con multipart, OpenAPI, tests) → web (traducciones de errores, utilidad de reducción de imágenes en cliente, server actions de propuesta e importación con `ActionResult`/`mapApiError` y `revalidateMenu`, ajustar el límite de cuerpo de server actions en `next.config`, componente de diálogo en `components/menu-editor/`, botón en la Carta visible solo para admin, tests). Revisar `apps/api/src/http/routes/menu.ts`, `uploads.ts` (validación del tipo real de imagen, reutilizable) y `application/use-cases/businesses/update-business.ts` (activación de idiomas). Actualizar `specs/backend-propio/plan.md` con los dos endpoints.
