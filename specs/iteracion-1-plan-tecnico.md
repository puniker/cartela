# Plan técnico — Iteración 1 (plan gratuito)

Complementa a `specs/iteracion-1.md`. Este documento es el **contrato** entre backend, web, UI/UX y QA. Si algo cambia, se cambia aquí primero.

- Supabase: proyecto `cms-hosteleria`, ref `eahdnkpqqhdfjpabjdsl`, región `eu-west-3` (París), organización Puniker (plan free).
- URL API: `https://eahdnkpqqhdfjpabjdsl.supabase.co`

## 1. Fases

| Fase | Contenido | Agentes | Depende de |
|---|---|---|---|
| F0 | Plan, contrato de datos, proyecto Supabase | lead | — |
| F1a | Migraciones SQL, RLS, Storage, seed, tipos | backend-developer (+ lead aplica vía MCP) | F0 |
| F1b | Sistema visual, 3 plantillas, landing, iconos de alérgenos | ui-ux (+ designer) | F0 |
| F1c | Scaffold Next.js, auth, middleware, onboarding, panel, editor, QR, equipo, carta pública (funcional), legales | web-developer | F0 (contrato); tipos reales al cerrar F1a |
| F2 | Aplicar sistema visual, plantillas y landing | web-developer | F1b, F1c |
| F3 | Estrategia de tests, tests RLS (criterios 5 y 6), unitarios, E2E | qa + tester | F1a (RLS), F1c/F2 (E2E) |
| F4 | Revisión, advisors, build/lint/test, CLAUDE.md, informe | lead | todo |

F1a, F1b y F1c arrancan en paralelo.

## 2. Contrato de datos (Postgres)

Convenciones: `snake_case`, `uuid` con `gen_random_uuid()`, `timestamptz`, `created_at`/`updated_at` con trigger. Toda tabla de `public` con RLS activada. **`business_id` es la clave de tenant en todas las tablas de negocio** (también en las futuras: pedidos, reservas, mesas).

### 2.1 Enums

- `app_language`: `es, eu, ca, gl, en, fr, de, it`
- `member_role`: `owner, staff` (ampliable en el futuro, p. ej. `waiter`)
- `invitation_status`: `pending, accepted, revoked, expired`
- `business_plan`: `free, pro` (solo `free` en uso)

### 2.2 Tablas

**templates** (catálogo, solo lectura)
- `id text pk` (`clasica`, `moderna`, `minimal`, `pizarra`, `terraza`)
- `name text`, `description text`, `is_premium bool`, `position int`
- Seed: gratuitas `clasica` (Clásica), `moderna` (Moderna), `minimal` (Minimal); premium bloqueadas `pizarra` (Pizarra), `terraza` (Terraza).

**allergens** (catálogo fijo, solo lectura, 14 filas)
- `code text pk`, `icon text` (clave del icono en el frontend = `code`), `position int`, `texts jsonb` → `{"es":"Gluten","eu":"Glutena",...}` con las 8 claves obligatorias.
- Códigos (Reglamento UE 1169/2011, anexo II), en este orden: `gluten, crustaceans, eggs, fish, peanuts, soy, milk, tree_nuts, celery, mustard, sesame, sulphites, lupin, molluscs`.

| code | es | eu | ca | gl | en | fr | de | it |
|---|---|---|---|---|---|---|---|---|
| gluten | Gluten | Glutena | Gluten | Glute | Gluten | Gluten | Gluten | Glutine |
| crustaceans | Crustáceos | Krustazeoak | Crustacis | Crustáceos | Crustaceans | Crustacés | Krebstiere | Crostacei |
| eggs | Huevos | Arrautzak | Ous | Ovos | Eggs | Œufs | Eier | Uova |
| fish | Pescado | Arraina | Peix | Peixe | Fish | Poisson | Fisch | Pesce |
| peanuts | Cacahuetes | Kakahueteak | Cacauets | Cacahuetes | Peanuts | Arachides | Erdnüsse | Arachidi |
| soy | Soja | Soja | Soja | Soia | Soybeans | Soja | Soja | Soia |
| milk | Leche | Esnea | Llet | Leite | Milk | Lait | Milch | Latte |
| tree_nuts | Frutos de cáscara | Fruitu lehorrak | Fruits de closca | Froitos de casca | Tree nuts | Fruits à coque | Schalenfrüchte | Frutta a guscio |
| celery | Apio | Apioa | Api | Apio | Celery | Céleri | Sellerie | Sedano |
| mustard | Mostaza | Ziapea | Mostassa | Mostaza | Mustard | Moutarde | Senf | Senape |
| sesame | Sésamo | Sesamoa | Sèsam | Sésamo | Sesame | Sésame | Sesam | Sesamo |
| sulphites | Sulfitos | Sulfitoak | Sulfits | Sulfitos | Sulphites | Sulfites | Sulfite | Solfiti |
| lupin | Altramuces | Lupinuak | Tramussos | Chochos | Lupin | Lupin | Lupinen | Lupini |
| molluscs | Moluscos | Moluskuak | Mol·luscs | Moluscos | Molluscs | Mollusques | Weichtiere | Molluschi |

> Pendiente: revisión por hablante nativo de euskera y gallego antes de producción.

**businesses**
- `id uuid pk`, `name text not null` (1–80), `slug citext unique not null` (regex `^[a-z0-9]+(-[a-z0-9]+)*$`, 3–60, no reservado)
- `logo_path text null` (ruta en bucket `logos`), `location text null` (≤ 200)
- `template_id text fk templates default 'clasica'`, `primary_color text not null default '#1F4E79'` (hex `^#[0-9A-Fa-f]{6}$`)
- `default_language app_language default 'es'`, `enabled_languages app_language[] default '{es,en}'` (debe contener `es` y `default_language`; un trigger lo deduplica y lo ordena según el enum). Ver §7 "Idiomas activos".
- `plan business_plan default 'free'`, `is_published bool default true`
- `created_by uuid fk auth.users`, `created_at`, `updated_at`
- Trigger: con `plan = 'free'` no se puede asignar una plantilla `is_premium`.
- Slugs reservados: `admin, api, app, auth, c, panel, login, registro, onboarding, invitacion, ayuda, soporte, static, assets, www`.

**business_members**
- `business_id uuid fk cascade`, `user_id uuid fk auth.users cascade`, `role member_role`, `created_at`; pk `(business_id, user_id)`
- Índice único parcial: un solo `owner` por negocio.
- Altas solo vía RPC (`create_business`, `accept_invitation`); no hay política INSERT.

**business_invitations**
- `id uuid pk`, `business_id fk cascade`, `email citext`, `role member_role default 'staff'` (check `= 'staff'` en esta iteración)
- `token_hash text unique` (sha256 hex del token; el token en claro solo se devuelve una vez), `status invitation_status default 'pending'`
- `invited_by uuid`, `created_at`, `expires_at default now() + 7 days`, `accepted_at`, `accepted_by`, `revoked_at`
- Índice único parcial `(business_id, email) where status = 'pending'`.

**slug_redirects**
- `old_slug citext pk`, `business_id fk cascade`, `created_at`
- Trigger en `businesses` al cambiar `slug`: inserta el antiguo (upsert) y borra la fila cuyo `old_slug` sea el nuevo slug del mismo negocio. Un negocio no puede tomar un slug que esté en `slug_redirects` de **otro** negocio (protege los QR impresos).

**categories**
- `id uuid pk`, `business_id fk cascade`, `position int default 0`, `is_visible bool default true`
- `translations jsonb` → `{"es":{"name":"Entrantes"},"en":{"name":"Starters"}}`; claves ⊂ `app_language`; `es.name` obligatorio y no vacío.
- `unique (id, business_id)` (para FK compuesta), `created_at`, `updated_at`

**dishes**
- `id uuid pk`, `business_id`, `category_id`; FK compuesta `(category_id, business_id) → categories(id, business_id) on delete cascade` (impide mezclar negocios)
- `position int default 0`, `price numeric(10,2) null check (price >= 0)` (EUR; null = "según mercado"), `image_path text null` (bucket `dish-images`), `is_available bool default true`
- `translations jsonb` → `{"es":{"name":"Croquetas","description":"..."},...}`; `es.name` obligatorio; `description` opcional.
- `unique (id, business_id)`, `created_at`, `updated_at`

**dish_allergens**
- `dish_id`, `business_id`, `allergen_code fk allergens`; FK compuesta `(dish_id, business_id) → dishes(id, business_id) cascade`; pk `(dish_id, allergen_code)`

Índices en todas las FK (`business_id`, `category_id`, `user_id`...).

### 2.3 Funciones auxiliares de RLS (schema `private`, no expuesto por la API)

Todas `security definer`, `stable`, `set search_path = ''`, `grant execute` a `authenticated`:
- `private.is_member(p_business_id uuid) returns boolean` — existe fila en `business_members` con `user_id = auth.uid()`.
- `private.is_owner(p_business_id uuid) returns boolean` — ídem con `role = 'owner'`.

En las políticas se usa `(select auth.uid())` y `private.is_member(business_id)` para que el planificador lo cachee.

### 2.4 Políticas RLS

| Tabla | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| templates, allergens | anon + authenticated | — | — | — |
| businesses | miembro | — (RPC) | dueño | dueño |
| business_members | miembro del mismo negocio | — (RPC) | — | dueño, solo filas `staff` |
| business_invitations | dueño | — (RPC) | — (RPC) | — |
| slug_redirects | miembro | — (trigger) | — | — |
| categories, dishes, dish_allergens | miembro | miembro | miembro | miembro |

`anon` no tiene acceso directo a tablas de negocio: la carta pública se sirve por la RPC `get_public_menu`.

### 2.5 RPC públicas (schema `public`)

Salvo indicación, `security definer`, `set search_path = ''`, validación explícita de `auth.uid()` y permisos dentro. `revoke execute ... from public` y `grant` solo a los roles indicados. Errores con `raise exception` y `errcode` legibles (mensajes en castellano).

| Función | Roles | Descripción |
|---|---|---|
| `create_business(p_name text, p_slug text, p_location text default null) returns businesses` | authenticated | Crea el negocio (`free`, `clasica`) y la membresía `owner` en una transacción. El logo se sube después y se guarda con `update businesses set logo_path`. |
| `is_slug_available(p_slug text, p_business_id uuid default null) returns boolean` | authenticated | Formato, reservados, otros negocios y redirecciones de otros negocios. |
| `get_public_menu(p_slug text) returns jsonb` | anon, authenticated | Ver 2.6. |
| `invite_staff(p_business_id uuid, p_email text) returns table(invitation_id uuid, token text, expires_at timestamptz)` | authenticated (dueño) | Si ya hay una pendiente para ese email, la revoca y crea otra (reenviar). Error si el email ya es miembro. Token: 32 bytes aleatorios en base64url/hex; se guarda solo el sha256. |
| `revoke_invitation(p_invitation_id uuid) returns void` | authenticated (dueño) | Pasa a `revoked`. |
| `get_invitation(p_token text) returns table(business_name text, email text, status invitation_status, expires_at timestamptz)` | anon, authenticated | Para la pantalla de aceptación. Marca `expired` si procede. |
| `accept_invitation(p_token text) returns uuid` | authenticated | Comprueba pendiente, no caducada, y que el email del usuario (`auth.users.email`, confirmado) coincide sin distinguir mayúsculas. Inserta `staff` y devuelve `business_id`. |
| `get_business_team(p_business_id uuid) returns table(user_id uuid, email text, role member_role, created_at timestamptz)` | authenticated (dueño) | Lista de miembros con email (lee `auth.users`). |
| `reorder_categories(p_business_id uuid, p_ids uuid[]) returns void` | authenticated | **security invoker** (aplica RLS). `position` = índice del array. |
| `reorder_dishes(p_category_id uuid, p_ids uuid[]) returns void` | authenticated | **security invoker**. |
| `set_dish_allergens(p_dish_id uuid, p_codes text[]) returns void` | authenticated | **security invoker**. Reemplaza el conjunto. |

La revocación de un miembro es un `delete from business_members` (RLS: solo el dueño y solo filas `staff`). Efecto inmediato: el siguiente request ya no pasa RLS.

### 2.6 `get_public_menu(p_slug)` — forma de la respuesta

```json
{ "status": "ok" | "redirect" | "not_found",
  "redirect_slug": "nuevo-slug",              // solo si status = redirect
  "business": { "id", "name", "slug", "logo_path", "location", "template_id",
                "primary_color", "default_language", "enabled_languages" },
  "categories": [ { "id", "position", "translations",
                    "dishes": [ { "id", "position", "price", "image_path",
                                  "translations", "allergens": ["gluten","milk"] } ] } ] }
```
Solo negocios `is_published`, categorías `is_visible` y platos `is_available`, ordenados por `position`. Los textos de alérgenos y plantillas se cargan aparte (catálogos estáticos).

`translations` de categorías y platos solo incluye las claves de los idiomas de `enabled_languages` (`{}` si no queda ninguna). Las traducciones de idiomas desactivados siguen en la base de datos y vuelven a salir al reactivarlos.

### 2.7 Storage

| Bucket | Público (lectura por URL) | Ruta | Escritura | Límite |
|---|---|---|---|---|
| `logos` | sí | `{business_id}/{nombre}` | dueño | 2 MB; `image/png`, `image/jpeg`, `image/webp` |
| `dish-images` | sí | `{business_id}/{dish_id}/{nombre}` | miembro | 5 MB; `image/png`, `image/jpeg`, `image/webp` |

Políticas sobre `storage.objects` con `(storage.foldername(name))[1]::uuid` y las funciones `private.*`. SELECT solo para miembros de su carpeta (necesario para upsert/delete); **sin** política SELECT para `anon` (los buckets públicos sirven por URL sin permitir listar). SVG no permitido (XSS).

### 2.8 Hueco para pedidos y reservas (no se implementa)

- Toda entidad futura cuelga de `businesses.id` y reutiliza `private.is_member/is_owner`.
- `dishes.id` es estable y `price` es `numeric`, válidos para líneas de pedido futuras.
- `business_plan` y `templates.is_premium` modelan el plan de pago.
- `member_role` es ampliable (p. ej. `waiter`) sin migrar datos.
- Futuras tablas previstas (NO crear): `tables`, `orders`, `order_items`, `reservations`. Nunca tickets ni facturas.

## 3. Flujos

### 3.1 Registro, login y onboarding
- Email + contraseña con verificación (Supabase Auth, PKCE) y Google OAuth.
- Rutas: `/auth/callback` (intercambio de `code`), `/auth/confirm` (`token_hash` + `type` para confirmación de email y recuperación), `/recuperar` (pide email), `/restablecer` (nueva contraseña).
- Tras login: si el usuario no tiene membresías → `/onboarding`; si tiene → `/panel`. Parámetro `next` respetado solo si es ruta interna.
- Onboarding: nombre → slug sugerido (slugify sin tildes, comprobado con `is_slug_available`, editable) → `create_business` → subir logo opcional a `logos/{business_id}/...` → `update logo_path` → `/panel`.
- Varios negocios por usuario: cookie `negocio_actual` (business_id); si no existe, el primero. Selector simple en el panel si hay más de uno.

### 3.2 Invitación del personal
1. Dueño en `/panel/equipo` introduce email → server action llama `invite_staff` → obtiene `token`.
2. Envío: server action manda el email con el enlace `${SITE_URL}/invitacion/${token}` usando Resend (API HTTP, región UE) si `RESEND_API_KEY` está configurada. **Siempre** muestra además el enlace copiable al dueño (WhatsApp, etc.), de modo que el flujo funciona sin proveedor de email.
3. `/invitacion/[token]`: `get_invitation` muestra el negocio y el email. Si no hay sesión → botones a login/registro con `next=/invitacion/[token]` (registro precargado con el email). Con sesión y email coincidente → botón "Aceptar" → `accept_invitation` → `/panel`. Email distinto → mensaje claro.
4. Un usuario invitado no pasa por onboarding (ya tiene membresía).
5. Revocación: invitación pendiente → `revoke_invitation`; miembro activo → `delete` en `business_members`.
- No se usa la service role en ningún punto de la app.

### 3.3 Cambio de slug
- Solo el dueño, en `/panel/ajustes`. Validación con `is_slug_available`. El trigger guarda el antiguo en `slug_redirects`.
- `/c/<antiguo>` → `get_public_menu` devuelve `redirect` → redirección permanente (308) a `/c/<nuevo>`. Los QR impresos siguen funcionando; el QR del panel se regenera porque es función del slug actual.

### 3.4 QR
- No se almacena: es determinista a partir de `${NEXT_PUBLIC_SITE_URL}/c/${slug}`. "Se genera al terminar el onboarding" = existe en cuanto existe el negocio.
- `/panel/qr`: vista previa, descarga PNG (≥ 2048 px) y SVG (librería `qrcode`, corrección de errores M o Q), y vista imprimible A4/A5 con CSS `@page` (logo, nombre, "Carta · Menu · Karta") → imprimir/guardar como PDF desde el navegador.

## 4. Carta pública: rendimiento y frescura (< 2 s en 4G)

- `/c/[slug]/[lang]` renderizado en servidor y **cacheado** (ISR/Data Cache de Next) con etiqueta `menu:<business_id>` y un TTL de seguridad (p. ej. 1 h). Cliente Supabase **anónimo sin cookies** dentro de la función cacheada.
- `/c/[slug]` (la URL del QR): el middleware/proxy hace *rewrite* a `/c/[slug]/[lang]` según cookie `carta_lang` → `Accept-Language` → `default_language` del negocio → `es`. El middleware no refresca sesión de Supabase en `/c/*` (cero llamadas extra).
- **Todas** las mutaciones de carta y negocio pasan por server actions que llaman a `revalidateTag('menu:<business_id>')` (o el equivalente de la versión de Next usada) → los cambios se ven al momento. Prohibido mutar la carta desde el cliente directamente con Supabase.
- Catálogos (alérgenos, plantillas) cacheados con etiqueta `catalog` y TTL largo.
- Página mayoritariamente server components; JS de cliente mínimo (selector de idioma y navegación de categorías con anclas). Imágenes con `next/image` (lazy, tamaños responsive), fuentes con `next/font` (self-hosted, `display: swap`).
- Textos: idioma pedido → si falta, `es`. Alérgenos siempre desde la tabla `allergens`.
- Platos no disponibles: no se muestran en la carta pública (decisión de esta iteración).

## 5. Variables de entorno (`.env.example`)

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (o anon), `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY` (opcional), `EMAIL_FROM` (opcional). Nunca la service role en ficheros versionados; la app no la necesita.

## 6. Pasos manuales del usuario (Supabase / terceros)

1. Auth → URL Configuration: Site URL y Redirect URLs (`http://localhost:3000/**`, dominio de Vercel).
2. Auth → Providers → Google: Client ID/Secret de Google Cloud (redirect `https://eahdnkpqqhdfjpabjdsl.supabase.co/auth/v1/callback`).
3. Auth → SMTP propio (p. ej. Resend SMTP, UE): el SMTP por defecto de Supabase solo envía a miembros de la organización y con límites muy bajos.
4. Plantillas de email de Auth con enlaces `/auth/confirm?token_hash={{ .TokenHash }}&type=...`.
5. Resend: dominio verificado y `RESEND_API_KEY` para invitaciones.
6. Datos del titular (razón social, NIF, domicilio, email) para aviso legal y privacidad.

## 7. Idiomas activos

Cada negocio elige qué idiomas publica en su carta (`businesses.enabled_languages`). Migración: `supabase/migrations/20261113000001_enabled_languages_default.sql` (pendiente de aplicar). Test: `supabase/tests/idiomas_activos.test.sql`.

- **Default**: `'{es,en}'` para negocios nuevos. `es` es obligatorio (CHECK) y `default_language` tiene que estar dentro (CHECK).
- **Normalización**: trigger `before insert or update of enabled_languages` que deduplica y ordena según el enum (`es, eu, ca, gl, en, fr, de, it`).
- **Permisos**: solo el dueño (política UPDATE de `businesses` + grant por columna). El personal no puede cambiarlo.
- **Backfill**: los negocios con los 8 idiomas (default antiguo) pasan a `{es,en}` más su `default_language` si es otro; los que ya tenían una selección propia se respetan. La migración es idempotente.
- **Carta pública**: `get_public_menu` solo devuelve en `translations` las claves de los idiomas activos (menos bytes en la respuesta cacheada). El selector de idioma usa `business.enabled_languages`; si alguien abre `/c/<slug>/<idioma inactivo>`, la ruta debe redirigir o caer a `default_language` (responsabilidad del frontend).
- **Desactivar no borra**: las traducciones siguen en `categories`/`dishes` y vuelven a publicarse al reactivar el idioma. El editor del panel puede seguir mostrándolas.
- **Caché**: el cambio de idiomas pasa por server action con `revalidateMenu(businessId)`. Al aplicar la migración, las cartas ya cacheadas siguen con todos los idiomas hasta su revalidación o el TTL.
