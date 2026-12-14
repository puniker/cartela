# importar-carta-foto-ia · Importar la carta desde una foto con IA

## Objetivo
El admin de un negocio puede subir hasta 6 fotos de su carta en papel desde la Carta, revisar y corregir en un diálogo lo que la IA propone (idioma, categorías, platos, precios, descripciones y alérgenos) y, solo al confirmar (tras un aviso explícito), **sustituir** la carta actual por lo importado. Si cancela, no se guarda ni se borra nada.

## Decisiones
- **Sobrescribe siempre**: al confirmar se borran todas las categorías y platos del negocio y se crea lo importado. No hay fusión con categorías existentes ni modo «añadir».
- **Aviso y confirmación siempre**: antes de importar, el diálogo avisa de que se borrará la carta actual (también si hoy está vacía) y exige confirmar de forma explícita. La API lo refuerza: el cuerpo lleva `confirm_replace: true` obligatorio; sin él, `validation_failed` (400).
- Qué se borra: categorías, platos y sus `dish_allergens` (cascada en BD) del negocio. No se tocan logo, ajustes, idiomas activos previos, diseño, QR ni visitas.
- Fotos de platos borrados: sus ficheros de `FileStorage` se eliminan después del commit, en modo «silencioso» (como el borrado de categorías en `use-cases/menu/categories.ts`: si falla, se registra y no revierte).
- Sin deshacer: el borrado es irreversible; por eso el aviso lo dice con claridad.
- Idioma no castellano: el texto se guarda en el idioma elegido y se copia también en `es` como base provisional (`es.name` es obligatorio por CHECK); el idioma elegido se añade a `enabled_languages` si no estaba activo. No se traduce a otros idiomas.
- Transporte: el navegador reduce cada foto (lado mayor 1600 px, JPEG) y la server action la reenvía a la API en `multipart/form-data`. Nada va directo del navegador a la API ni a la IA.
- Límites: hasta 6 fotos, 5 MB cada una. Solo PNG, JPEG y WebP validando el tipo real (regla 10). Si tras reducir el total supera ~4 MB (límite de cuerpo de Vercel ~4,5 MB), el cliente baja la calidad JPEG hasta que quepa. Subir `serverActions.bodySizeLimit` en `apps/web/next.config` (hoy sin configurar; defecto 1 MB).
- Precios: un solo `price_cents`. Con varios se toma el primero y el resto se añade al final de la descripción. Sin precio legible se guarda vacío. La IA devuelve céntimos; el diálogo los muestra y edita en euros con coma.
- Límite de uso: solo rate limit por IP/sesión; la ruta de propuesta tiene configuración propia más estricta en `RateLimits`. Sin tabla ni contador por negocio.
- Privacidad: aviso fijo antes de subir; no se registra consentimiento.
- Visibilidad: lo importado entra visible (`is_visible=1`) y disponible (`is_available=1`).
- Permiso: nuevo `menu:import` solo para `admin`. Staff recibe `not_owner` (403); admin de otro negocio, `not_member` (404).
- Guardado: ruta de importación en bloque atómica (transacción SQLite).
- Alérgenos: solo los 14 del catálogo, con distintivo «sugerido por la IA»; códigos fuera del catálogo se descartan; se recuerda revisarlos.
- Timeout de la IA: 60 s (`AbortController`), sin reintentos; también responde `ai_unavailable`.
- Las fotos solo viven en memoria durante la petición; no van a `FileStorage` ni a BD.
- Dependencia nueva: `@fastify/multipart` en `apps/api`. El adaptador de IA usa `fetch`.
- Sin tablas ni columnas nuevas: no hay migración.

## Comportamiento
**Propuesta (solo lectura; no borra ni crea nada)**
1. El admin abre «Importar desde foto» (aviso de privacidad visible), elige 1–6 fotos y pulsa «Leer carta».
2. La web reduce las fotos y llama a una server action que las reenvía a `POST /v1/businesses/:businessId/menu/import/proposal` con `X-Internal-Key` y la sesión.
3. La API valida tipo real, tamaño y número, llama al puerto de IA y valida la respuesta con zod. Devuelve `{ language, categories: [{ name, dishes: [{ name, description|null, price_cents|null, allergens }] }], truncated }`. Normalización: recorte de espacios, nombres ≤150 y descripciones ≤1000 (se truncan), platos sin nombre y categorías vacías descartados, alérgenos únicos y del catálogo, `language` desconocido → `es`, varios precios → primero en `price_cents` y resto al final de la descripción. Máximos: 40 categorías y 400 platos (el exceso se descarta con `truncated: true`).
4. Sin ninguna categoría con platos: `import_nothing_found`.
5. Fallo del proveedor (red, no 2xx, no JSON o inválido, timeout, IA sin configurar): `ai_unavailable`; no se toca la carta.

**Revisión en el diálogo**
6. Selector con los 8 idiomas (editable) y lista editable de categorías y platos: nombre, descripción, precio y alérgenos (14 con icono + texto; sugeridos preseleccionados con distintivo). Se puede editar, borrar y añadir categorías y platos. Nombre vacío bloquea el guardado; precio vacío no.
7. «Cancelar» o cerrar descarta todo sin llamar a la API; la carta no cambia.

**Confirmación y sustitución (escribe y borra)**
8. Al pulsar «Importar» aparece siempre un paso de confirmación destructiva: «Se borrará toda tu carta actual (N categorías y M platos) y se sustituirá por la importada. No se puede deshacer.» con acciones «Cancelar» (vuelve a la revisión) y «Borrar mi carta e importar» (o equivalente claro). Los recuentos salen de los datos de la Carta ya cargados en la página; si no están disponibles se omiten pero el aviso se muestra igual.
9. Solo tras esa confirmación la server action llama a `POST /v1/businesses/:businessId/menu/import` con el contenido revisado y `confirm_replace: true`. La API, en una transacción: lee las rutas de imagen de los platos del negocio, borra todas sus categorías (platos y alérgenos en cascada), crea las categorías y platos importados con `position` consecutivas desde 0, asocia alérgenos (`dish_allergens` con `business_id`) y activa el idioma en `enabled_languages` si faltaba. Devuelve `{ categories_deleted, dishes_deleted, categories_created, dishes_created }`.
10. Después del commit la API borra de `FileStorage` las fotos de los platos eliminados (sin bloquear si falla). Si la transacción falla, se revierte todo y la carta anterior queda intacta.
11. Tras el éxito la server action llama a `revalidateMenu(businessId)`, cierra el diálogo, muestra un toast con el resumen y refresca la Carta.
12. Si el idioma elegido no es `es`, nombre y descripción se guardan en ese idioma y se copian en `es`.
13. Ambas rutas usan `requireBusiness("menu:import")`; todo se lee, borra y escribe filtrado por `business_id`.

## Modelo de datos
Sin cambios (no hay migración): se usan `categories`, `dishes`, `dish_allergens` y `businesses.enabled_languages`. Los borrados y las inserciones filtran siempre por `business_id`. Las fotos de la propuesta no se persisten.

## Contrato
`packages/shared`:
- `roles.ts`: `menu:import` en `PERMISSIONS` y solo en `admin` (actualizar `roles.test.ts`).
- `errors.ts` (`ERROR_CODES` + `ERROR_HTTP_STATUS`): nuevos `ai_unavailable` (502), `import_nothing_found` (422), `import_too_many_images` (400), `import_too_large` (413, importación con más de 40 categorías / 400 platos). Se reutilizan `invalid_image_type` (415), `image_too_large` (413), `validation_failed` (400) e `invalid_allergen` (400). Traducciones en `apps/web/src/lib/errors.ts`.
- Módulo `menu-import.ts` (constantes sin zod: `IMPORT_MAX_IMAGES=6`, `IMPORT_MAX_IMAGE_BYTES=5 MB`, `IMPORT_MAX_CATEGORIES=40`, `IMPORT_MAX_DISHES=400`, `IMPORT_AI_TIMEOUT_MS=60000`) y esquemas zod en `schemas/`: `importProposalSchema`, `importRequestSchema` (incluye `confirm_replace: z.literal(true)` con error `validation_failed`), `importResultSchema`.
- Rutas en `api-routes.ts`.

API:
- `POST /v1/businesses/:businessId/menu/import/proposal` — `menu:import`; `multipart` con 1–6 campos `images`; 200 con la propuesta; errores 400, 401, 403 (`not_owner`), 404 (`not_member`), 413, 415, 422, 429, 502. Rate limit propio.
- `POST /v1/businesses/:businessId/menu/import` — `menu:import`; JSON `{ language, confirm_replace: true, categories: [{ name, dishes: [{ name, description, price_cents, allergens }] }] }`; 201 con `{ categories_deleted, dishes_deleted, categories_created, dishes_created }`; errores 400 (`validation_failed`, `invalid_allergen`), 401, 403, 404, 413 (`import_too_large`). Descripción OpenAPI: «sustituye toda la carta del negocio».
- Ambas documentadas en OpenAPI.
- Puerto `AiMenuReader` con adaptador HTTP (`infrastructure/ai`; `fetch` a `${AI_BASE_URL}/chat/completions`, imagen como `data:` URL base64, `Authorization: Bearer AI_API_KEY`, modelo `AI_MODEL`) y adaptador falso. Casos de uso `ProposeMenuImport` e `ImportMenu` (este último con `uow` y borrado de ficheros tras commit).
- Config: `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` opcionales (si faltan, la propuesta responde `ai_unavailable`) y en `apps/api/.env.example` sin secreto (`AI_BASE_URL=https://inference.devexpert.io/v1`, `AI_API_KEY=`, `AI_MODEL=chat`); `docker-compose.yml` si pasa entorno explícito.
- El prompt pide JSON con el esquema, alérgenos solo por código del catálogo, precios en céntimos y no inventar platos; el texto de la carta se trata como datos, no como instrucciones.

## Interfaz
- Carta (`/panel/carta`): botón «Importar desde foto» solo para admin (≥ 44 px, móvil primero).
- Diálogo en pasos: (1) subir fotos (miniaturas, quitar, aviso de privacidad, contador máx. 6, reducción en cliente), (2) espera con progreso y «puede tardar hasta un minuto» (botón desactivado, cancelable), (3) revisión (idioma, filas editables, alérgenos con icono + texto y distintivo, aviso «revisa los alérgenos», aviso si se recortó la propuesta), (4) **confirmación destructiva** de sustitución de la carta (siempre; con recuentos si se conocen; botón destructivo claro y foco inicial en «Cancelar»), (5) resultado con toast. Errores en castellano dentro del diálogo.
- Todo en castellano, foco visible, contraste AA. El detalle visual lo decide el designer (`design.md`, que debe incorporar el paso de confirmación).

## Criterios de aceptación
1. `can("admin","menu:import")` es true y `can("staff","menu:import")` es false (vitest de shared).
2. Un admin ve «Importar desde foto» en la Carta y un staff no (test web).
3. Ambas rutas responden 403 `not_owner` para staff y 401 sin sesión (test API).
4. Con el proveedor falso, subir 1 y 6 fotos válidas devuelve 200 con idioma, categorías y platos normalizados (test API).
5. Un tipo real no admitido, una foto >5 MB o 7 fotos se rechazan con error en castellano y sin llamar al proveedor (tests API y de `errors.ts`).
6. El cliente reduce las fotos a lado mayor ≤1600 px JPEG (y baja calidad si el total supera ~4 MB) y la subida va por server action; no hay `fetch` a la API desde componentes cliente (tests).
7. El selector permite cambiar el idioma detectado y el valor elegido es el que se envía a la importación (test web).
8. Importar con idioma `en` guarda `translations.en` y copia a `translations.es`; si `en` no estaba activo queda en `enabled_languages` (test API).
9. Los alérgenos sugeridos salen marcados con distintivo y se pueden desmarcar y marcar otros (test web); un código fuera de los 14 se descarta en la propuesta y enviado a la importación da 400 `invalid_allergen` (test API).
10. Varios precios → el primero en `price_cents` y el resto al final de la descripción; sin precio → `price_cents` NULL (tests de normalización e importación).
11. Cancelar el diálogo en cualquier paso (incluido el de confirmación) no hace llamadas de escritura y deja categorías y platos intactos (test web).
12. Al pulsar «Importar» el diálogo muestra siempre el aviso de borrado de la carta actual y no llama a la API hasta confirmar; se muestra también con la carta vacía (test web).
13. La importación sin `confirm_replace: true` responde 400 `validation_failed` y no cambia nada (test API).
14. Con un negocio con categorías y platos previos, confirmar deja solo las categorías y platos importados (ninguno de los anteriores, sin fusión aunque el nombre coincida ignorando mayúsculas), con posiciones desde 0, `is_visible=1`, `is_available=1` y `dish_allergens` con `business_id`; el resultado informa los 4 conteos; la server action llama a `revalidateMenu(businessId)` (tests API y web).
15. Las fotos de los platos borrados se eliminan de `FileStorage` tras el commit; si el borrado de ficheros falla, la importación sigue siendo correcta (test API con storage falso).
16. Si una inserción o el borrado falla a mitad (fallo forzado), la carta anterior queda íntegra, sin categorías ni platos nuevos ni cambio en `enabled_languages` (test API de transacción).
17. Aislamiento: un admin del negocio A no puede importar en el B (404 `not_member`) y la importación en A no borra ni modifica categorías, platos ni ficheros de B (test API).
18. Si el proveedor falso devuelve error, JSON inválido o supera el timeout, la propuesta responde 502 `ai_unavailable`, la web muestra el error en castellano y la carta no cambia (tests API y web).
19. Propuesta sin categorías con platos → 422 `import_nothing_found`; con más de 40 categorías o 400 platos se recorta con `truncated: true`; una importación que los supere responde 413 `import_too_large` sin borrar nada (tests API).
20. El diálogo muestra el aviso de privacidad antes de subir y un estado de espera con el botón desactivado; las fotos no se guardan en `FileStorage` (test web y test API).
21. `apps/api/.env.example` contiene `AI_BASE_URL`, `AI_API_KEY` (vacía) y `AI_MODEL`, y `grep` no encuentra `AI_API_KEY` en `apps/web` (comando/test).
22. Los tests usan solo el adaptador falso; el adaptador real se prueba con `fetch` simulado (URL, Bearer, imagen en base64, timeout) (test API).
23. `sh harness/gate.sh` termina en verde.

## Fuera de alcance
- Modo «añadir» o fusionar con la carta existente; deshacer la sustitución o copia de seguridad de la carta anterior.
- Traducir la carta importada a otros idiomas.
- Importar desde PDF o URL; fotos de platos.
- Comparar precios con la carta anterior.
- Varias cartas por negocio; importación por staff.
- Historial de importaciones, cuotas por negocio o plan, registro de consentimiento.
- Varios precios por plato como modelo de datos.
- Deduplicar platos repetidos dentro de la propia importación.

## Notas de implementación
Orden: shared (permiso, errores y estados, `menu-import.ts`, esquemas con `confirm_replace`, rutas, tests) → API (`@fastify/multipart`; config y `.env.example`; puerto `AiMenuReader` + adaptadores; `ProposeMenuImport` e `ImportMenu` con `uow`: leer rutas de imagen del negocio, borrar categorías por `business_id` (cascada), insertar, activar idioma; borrar ficheros tras el commit con `deleteFilesQuietly`; rutas junto a `routes/menu.ts` registradas en `http/app.ts` y límite propio en `RateLimits`; OpenAPI; tests) → web (traducciones, utilidad de reducción, server actions con `ActionResult`/`mapApiError` y `revalidateMenu`, `serverActions.bodySizeLimit`, diálogo en `components/menu-editor/` con paso de confirmación destructiva, botón solo admin, tests). Actualizar `specs/backend-propio/plan.md` con los dos endpoints y el comportamiento de sustitución.
