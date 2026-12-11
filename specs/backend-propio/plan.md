# Plan técnico — Backend propio (salida de Supabase)

Estado: aprobado por el lead para ejecución · Fecha: 2026-12-11

Objetivo: sustituir Supabase (Postgres + Auth + Storage) por un backend propio (Fastify + SQLite + disco) desplegado con Docker en un NAS, manteniendo toda la funcionalidad actual de la web (Next.js en Vercel), salvo la gestión de equipo/invitaciones, que queda fuera de alcance.

Fuente de verdad de lo que se replicó: las antiguas `supabase/migrations/*.sql` (incluida `20261113000001_enabled_languages_default.sql`). Tras la verificación se eliminaron `supabase/` y `docs/` (copia en `../cms-hosteleria-backup-supabase-20261211-1442.tar.gz`); el esquema vigente es `apps/api/db/migrations/` y la documentación de la API es su OpenAPI (`/docs`).

Decisiones cerradas con el usuario (no se reabren): monorepo pnpm; Fastify + TS + arquitectura hexagonal; SQLite (WAL + foreign keys); Flyway en cada despliegue; Docker en local y NAS; la web sigue en Vercel con SSR; auth propia con varias authorities por usuario; rol `admin` al crear el negocio, sin gestión de equipo; imágenes en disco tras un puerto; empezar sin datos; cero dependencias de Supabase al terminar.

---

## 1. Estructura del monorepo

```
/                         raíz del workspace (pnpm 10, Node 24)
  package.json            scripts agregados (-r), engines node >=24, packageManager pnpm
  pnpm-workspace.yaml     packages: apps/*, packages/*
  tsconfig.base.json      opciones TS estrictas comunes
  .nvmrc                  24
  docker-compose.yml      flyway (one-shot) + api
  apps/
    web/                  @cartela/web  — la app Next.js actual (movida tal cual)
    api/                  @cartela/api  — Fastify (hexagonal)
      db/migrations/      V1__schema.sql, V2__seed_catalogs.sql, V3__menu_design.sql ... (Flyway)
      Dockerfile
  packages/
    shared/               @cartela/shared — contratos (zod, tipos, constantes, códigos de error)
  specs/ docs/ design/    se quedan en la raíz
```

- `@cartela/shared` es un **paquete interno "just in time"**: exporta TypeScript fuente (`exports` → `./src/*.ts`), sin paso de build. La web lo consume con `transpilePackages: ["@cartela/shared"]`; la API lo usa con `tsx` en desarrollo y lo empaqueta (tsup/esbuild con `noExternal: ["@cartela/shared"]`) en el build de producción. Vitest lo resuelve directamente.
- Única dependencia de runtime de `shared`: `zod` (v4). Nada de Node ni de React dentro de `shared` (se importa desde cliente y servidor).
- `components.json`, `e2e/`, `playwright.config.ts`, `vitest.config.mts`, `eslint.config.mjs`, `next.config.ts`, `public/`, `src/` se mueven a `apps/web/`. `AGENTS.md` se copia también a `apps/web/` (lo regenera `next dev`).
- **Node 24 LTS** en todo el monorepo (`engines`, `.nvmrc`, imagen `node:24-bookworm-slim` de la API). Vercel soporta Node 24. Desaparece el pin a Node 20 que imponían `@supabase/*`; se pueden subir `@types/node` a 24. `vitest` 4 se mantiene.
- Scripts raíz: `pnpm dev` (web + api en paralelo), `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (todos con `pnpm -r`), `pnpm test:e2e` (web).

## 2. Arquitectura de despliegue y sesión

```
Navegador ──HTTPS──► Vercel (Next.js: SSR, server actions, route handlers, caché de la carta)
   │                      │  fetch server-to-server
   │                      │  X-Internal-Key: <API_INTERNAL_SECRET>
   │                      │  Authorization: Bearer <token de sesión>   (si hay sesión)
   │                      │  X-Client-IP: <ip del visitante>           (para rate limit)
   │                      ▼
   │               NAS: proxy inverso HTTPS ──► api (Fastify, Docker) ──► SQLite (volumen) + ficheros (volumen)
   │                                               ▲
   ├── PUT  /v1/uploads/:ticket  (subida directa, CORS solo para el origen de la web, ticket de un solo uso)
   └── GET  /files/...           (imágenes públicas; normalmente las pide el optimizador de next/image)
```

1. El navegador **no** llama a la API salvo en dos casos: la subida de imágenes con ticket firmado (motivo: Vercel limita el cuerpo de una función a 4,5 MB y las fotos de plato admiten 5 MB) y la descarga pública de ficheros.
2. Toda ruta `/v1/*` exige `X-Internal-Key` (comparación en tiempo constante) excepto `PUT /v1/uploads/:ticket`. `/files/*` y `/health` son públicas. Así, aunque la API esté en internet, solo Next puede usar la API de negocio y de auth.
3. **Sesión**: token opaco aleatorio (32 bytes, base64url) emitido por la API; en BD solo su SHA-256 (tabla `sessions`). Next lo guarda en la cookie `cartela_sesion` (`httpOnly`, `Secure` en producción, `SameSite=Lax`, `path=/`, 30 días) del dominio de la web y lo reenvía como `Bearer`. Caducidad absoluta de 30 días (sin renovación deslizante en esta iteración). Logout = borrar la sesión en BD + borrar la cookie. Restablecer contraseña revoca el resto de sesiones del usuario.
4. `src/proxy.ts` hace solo la comprobación **optimista** (existe la cookie) para `/panel` y `/onboarding`; la validación real la hacen las páginas/acciones con `GET /v1/me` (memoizado por petición con `React.cache`). La carta pública sigue sin tocar la API en el proxy.
5. Rate limit: la API usa como clave `X-Client-IP` **solo** si la petición trae una `X-Internal-Key` válida; si no, `request.ip` (con `trustProxy` configurado para el proxy inverso del NAS).
6. Seguridad HTTP de la API: `@fastify/helmet`, `@fastify/cors` (solo en `/v1/uploads/*`, orígenes de `CORS_ORIGINS`), `@fastify/rate-limit` (en memoria; una sola instancia), límite de cuerpo JSON 1 MB, logs con `pino` sin datos sensibles (redactar `authorization`, `x-internal-key`, `password`, `token`).
7. **Caché de la carta pública intacta**: `getPublicMenu(slug)` sigue siendo `'use cache'` + `cacheLife(MENU_CACHE_LIFE)` + `cacheTag(menu-slug:<slug>)` + `cacheTag(menu:<business_id>)`, pero hace `fetch` a `GET /v1/public/menus/:slug` sin cookies. Toda mutación de carta o negocio sigue siendo una server action que llama a la API y después a `revalidateMenu(businessId)`. El objetivo < 2 s en 4G no depende del NAS en el caso caliente (se sirve desde la caché de Vercel); en frío añade la latencia Vercel→NAS (riesgo anotado en §12).

## 3. Modelo de datos (SQLite)

Convenciones:
- IDs `TEXT` UUID v4 generados por la aplicación (`crypto.randomUUID()`), puerto `IdGenerator`.
- Fechas `TEXT` ISO-8601 UTC con milisegundos (`2026-12-11T10:00:00.000Z`), puestas por la aplicación (puerto `Clock`). `created_at`/`updated_at` los gestiona un helper común de los repositorios, no triggers.
- Booleanos `INTEGER` 0/1 con `CHECK (x IN (0,1))`.
- JSON en `TEXT` con `CHECK (json_valid(x))`; validación completa en el dominio.
- Emails y slugs se guardan en minúsculas (`CHECK (x = lower(x))`) y se comparan con `COLLATE NOCASE`.
- Precio: `price_cents INTEGER NULL CHECK (price_cents >= 0)`. La API expone `price` en euros (`number | null`, 2 decimales).
- `business_id` es la clave de tenant en **todas** las tablas de negocio (también en las futuras: pedidos, reservas…).
- `PRAGMA foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000`, `synchronous = NORMAL`: los fija la API al abrir la conexión (WAL no puede activarse dentro de una transacción de Flyway; queda persistido en el fichero).
- SQLite no tiene `REGEXP`: los CHECK usan `GLOB`/`LIKE`/`instr` como defensa en profundidad; la validación exacta (regex) vive en `shared`/dominio.

### 3.1 Tablas

| Tabla | Columnas y restricciones clave |
|---|---|
| `users` | `id` PK · `email TEXT NOT NULL UNIQUE COLLATE NOCASE` (minúsculas, ≤ 254) · `email_verified_at TEXT NULL` · `created_at`, `updated_at` |
| `user_authorities` | `id` PK · `user_id` FK→users ON DELETE CASCADE · `provider TEXT CHECK IN ('password','google')` · `provider_subject TEXT NOT NULL` (google: `sub`; password: el `user_id`) · `password_hash TEXT NULL` · `created_at`, `last_used_at` · `UNIQUE(provider, provider_subject)` · `UNIQUE(user_id, provider)` · `CHECK ((provider = 'password') = (password_hash IS NOT NULL))` |
| `sessions` | `id` PK · `user_id` FK CASCADE · `token_hash TEXT UNIQUE` (sha256 hex) · `created_at`, `expires_at`, `last_seen_at` · `user_agent`, `ip` (nullable, truncados) · índice `(user_id)` |
| `auth_tokens` | `id` PK · `user_id` FK CASCADE · `purpose CHECK IN ('email_verification','password_reset')` · `token_hash UNIQUE` · `next_path TEXT NULL` · `created_at`, `expires_at`, `used_at NULL`. Verificación 24 h, reset 1 h. Un token nuevo invalida los anteriores del mismo propósito. |
| `oauth_states` | `state_hash` PK · `provider` · `code_verifier` · `nonce` · `next_path NULL` · `created_at`, `expires_at` (10 min). Un solo uso. |
| `templates` | igual que hoy: `id` PK, `name`, `description`, `is_premium`, `position`. Seed: clasica, moderna, minimal, pizarra (premium), terraza (premium). |
| `allergens` | `code` PK, `icon`, `position`, `texts` JSON con las 8 claves de idioma. Seed: los 14 de la UE con los textos **exactos** de `20261112000006_seed_catalogs.sql`. |
| `businesses` | `id` PK · `name` (1–80 tras trim) · `slug UNIQUE COLLATE NOCASE` (minúsculas, 3–60, formato) · `logo_path NULL` (debe empezar por `logos/{id}/`) · `location NULL` (≤ 200) · `template_id` FK→templates DEFAULT `'clasica'` · `primary_color` DEFAULT `'#1F4E79'` (`#RRGGBB`) · `accent_color NULL` y `background_color NULL` (`#RRGGBB`; `NULL` = automático, V3) · `font_family NULL` (`CHECK IN ('serif','sans','rounded')`; `NULL` = la de la plantilla, V3) · `default_language` DEFAULT `'es'` · `enabled_languages TEXT` JSON array DEFAULT `'["es","en"]'` · `plan CHECK IN ('free','pro')` DEFAULT `'free'` · `is_published` DEFAULT 1 · `created_by` FK→users ON DELETE SET NULL · `created_at`, `updated_at` |
| `business_members` | `business_id` FK CASCADE · `user_id` FK CASCADE · `role CHECK IN ('admin','staff')` · `created_at` · PK `(business_id, user_id)` · índice `(user_id)`. Sin restricción de "un solo admin" (se deja abierto a varios). |
| `slug_redirects` | `old_slug` PK `COLLATE NOCASE` · `business_id` FK CASCADE · `created_at` |
| `categories` | `id` PK · `business_id` FK CASCADE · `position` · `is_visible` · `translations` JSON (campos: `name`) · `created_at`, `updated_at` · `UNIQUE(id, business_id)` · índice `(business_id, position)` |
| `dishes` | `id` PK · `business_id` FK CASCADE · `category_id` · `position` · `price_cents NULL ≥ 0` · `image_path NULL` (debe empezar por `dish-images/{business_id}/{id}/`) · `is_available` · `translations` JSON (`name`, `description`) · timestamps · `UNIQUE(id, business_id)` · **FK compuesta** `(category_id, business_id)` → `categories(id, business_id)` ON DELETE CASCADE · índices `(business_id)`, `(category_id, business_id, position)` |
| `dish_allergens` | `dish_id` · `business_id` FK CASCADE · `allergen_code` FK→allergens · PK `(dish_id, allergen_code)` · FK compuesta `(dish_id, business_id)` → `dishes(id, business_id)` CASCADE |
| `upload_tickets` | `id` PK · `token_hash UNIQUE` · `business_id` FK CASCADE · `user_id` FK CASCADE · `kind CHECK IN ('logo','dish_image')` · `dish_id NULL` · `storage_key` · `content_type` · `max_bytes` · `created_at`, `expires_at` (10 min), `used_at NULL` |
| `qr_designs` | `business_id` PK y FK→businesses CASCADE (1:1; sin fila = `DEFAULT_QR_DESIGN`) · `design TEXT` objeto JSON versionado (`CHECK json_valid AND json_type = 'object'`; validación completa con `qrDesignSchema` de `shared`) · `updated_by` FK→users ON DELETE SET NULL (índice) · `created_at`, `updated_at`. V4, `specs/qr-personalizable/spec.md` |

Fuera de alcance (no se crean ahora): `business_invitations`. Se añadirá con su propia migración cuando se implemente el equipo.

### 3.2 Reglas que antes estaban en triggers/RPC y ahora viven en casos de uso

| Regla (origen) | Dónde vive ahora |
|---|---|
| Validación de traducciones (`is_valid_translations`): claves ⊂ 8 idiomas, campos permitidos, `es.name` obligatorio, name ≤ 150, description ≤ 1000 | `shared` (zod) + entidad de dominio |
| Slug: formato, reservados (`admin, api, app, auth, c, panel, login, registro, onboarding, invitacion, ayuda, soporte, static, assets, www`), ocupado por otro negocio o por una redirección de otro negocio | servicio de dominio `SlugPolicy` + repositorio |
| Cambio de slug → upsert del antiguo en `slug_redirects` y borrado de la redirección propia igual al nuevo | caso de uso `UpdateBusinessSettings`, en una transacción |
| Plantilla premium con plan `free` → `premium_template` | caso de uso |
| `enabled_languages`: sin duplicados, ordenado en el orden canónico (es, eu, ca, gl, en, fr, de, it), contiene `es`, y `default_language ∈ enabled_languages` | `shared` (normalizador) + dominio |
| `create_business`: nombre/ubicación válidos, slug libre, plan `free`, plantilla `clasica`, membresía del creador | caso de uso `CreateBusiness` (rol **`admin`**) en una transacción |
| `reorder_categories` / `reorder_dishes`: el array debe ser exactamente el conjunto actual → `invalid_ids`; `position` = índice | casos de uso |
| `set_dish_allergens`: reemplaza el conjunto; códigos válidos → `invalid_allergen` | caso de uso |
| `get_public_menu` (forma, filtros `is_published`/`is_visible`/`is_available`, orden `position, created_at, id`, alérgenos ordenados por `allergens.position`, filtro de traducciones por `enabled_languages`, `redirect` por slug antiguo solo si el negocio está publicado) | caso de uso `GetPublicMenu` |
| RLS (`is_member`, `is_owner`) | guard HTTP + `AuthorizationPolicy` + repositorios con scope de tenant (§5) |
| Storage policies (carpeta por negocio, tipos y tamaños) | caso de uso de subida + adaptador de almacenamiento (§7) |

## 4. Roles y permisos

Roles: `admin` (antes `owner`) y `staff` (previsto, no se puede crear todavía). Matriz en `@cartela/shared` (`ROLE_PERMISSIONS`, `can(role, permission)`), la usan la API (autoriza) y la web (oculta navegación):

| Permiso | admin | staff |
|---|---|---|
| `business:read` (ver negocio, QR) | ✓ | ✓ |
| `menu:read`, `menu:write` (categorías, platos, alérgenos, fotos, disponibilidad, orden) | ✓ | ✓ |
| `qr:write` (guardar el diseño del QR; leerlo usa `business:read`) | ✓ | ✓ |
| `business:update` (ajustes, slug, logo, plantilla, color, idiomas, publicación) | ✓ | ✗ |
| `team:manage` (futuro) | ✓ | ✗ |

## 5. Arquitectura de la API (hexagonal)

```
apps/api/src/
  domain/            entidades y value objects (Slug, Translations, Price, LanguageSet, Role),
                     DomainError(code: ErrorCode, …), AuthorizationPolicy (usa can() de shared)
  application/
    ports/           UserRepository, SessionRepository, BusinessRepository, MenuRepository, …,
                     UnitOfWork (transacción), Clock, IdGenerator, TokenGenerator, PasswordHasher,
                     EmailSender, FileStorage, OAuthProvider
    use-cases/       auth/*, businesses/*, menu/*, uploads/*, public-menu/*, catalog/*
  infrastructure/
    sqlite/          conexión (better-sqlite3 + Kysely), pragmas, repositorios, UnitOfWork
    storage/         LocalDiskFileStorage (S3 en el futuro implementa el mismo puerto)
    email/           ResendEmailSender (si RESEND_API_KEY) · ConsoleEmailSender (dev: log del enlace
                     y, si EMAIL_OUTBOX_DIR, un JSON por email para los tests E2E)
    oauth/           GoogleOAuthProvider (authorization code + PKCE + nonce, verifica id_token)
    crypto/          Argon2PasswordHasher (@node-rs/argon2, argon2id), tokens con crypto.randomBytes
  http/
    plugins/         internal-key, client-ip, authenticate (Bearer → request.auth), tenant-access
                     (resuelve membresía de :businessId y comprueba permiso → request.tenant),
                     error-handler (DomainError/ZodError → JSON de error), security (helmet, rate limit)
    routes/          auth, me, businesses, menu, uploads, files, public, catalog, health
  config.ts          variables de entorno validadas con zod (falla al arrancar si falta algo)
  container.ts       composición de dependencias
  main.ts            arranque
```

Piezas reutilizables (obligatorias, no duplicar lógica por endpoint):
- **Guard de autenticación**: `preHandler: [app.authenticate]` → `request.auth = { userId, sessionId }`.
- **Guard de tenant**: `preHandler: [app.authenticate, app.requireBusiness('menu:write')]` → carga la membresía de `params.businessId`, aplica `AuthorizationPolicy`, y deja `request.tenant = { businessId, userId, role }`. Si no es miembro → `404 not_member` (no revela existencia); si es miembro sin permiso → `403 not_owner`.
- **Repositorios con scope**: todo método de repositorio de datos de negocio recibe `businessId` (o un `TenantScope`) como primer argumento y filtra por él en **todas** las consultas (lectura, update, delete). Nunca un `WHERE id = ?` sin `AND business_id = ?`.
- **Validación**: esquemas zod de `@cartela/shared` con `fastify-type-provider-zod`; los errores de validación salen como `validation_failed` con `fieldErrors`.
- **Mapeo de errores**: un solo error handler (DomainError → status + código; desconocidos → `500 internal` sin filtrar detalles).
- **Timestamps e IDs**: helpers comunes vía `Clock`/`IdGenerator` (deterministas en tests).
- **Subida de ficheros**: un caso de uso genérico con perfiles (`logo`, `dish_image`) que definen permiso, carpeta y tamaño máximo.

Tecnología: Fastify 5, zod 4, better-sqlite3 + Kysely (tipado de consultas; el esquema lo gobierna Flyway, no Kysely), `@node-rs/argon2`, `pino`. Build con `tsup` (bundle a `dist/`, `@cartela/shared` dentro), desarrollo con `tsx watch`.

## 6. Contrato HTTP (v1)

Convenciones:
- JSON en **snake_case** (igual que el contrato anterior, para no reescribir los tipos de la web).
- Error: `HTTP 4xx/5xx` + `{ "error": { "code": ErrorCode, "message": string, "field_errors"?: Record<string,string> } }`. `message` es solo para logs; la web traduce siempre por `code` en `src/lib/errors.ts`.
- Cabeceras: `X-Internal-Key` (todas las `/v1/*` salvo uploads), `Authorization: Bearer <token>` (las marcadas 🔒), `X-Client-IP`.
- Tipos y esquemas de cada request/response en `@cartela/shared` (`schemas/*.ts` + tipos inferidos).

### 6.1 Tipos compartidos

```ts
type AppLanguage = "es" | "eu" | "ca" | "gl" | "en" | "fr" | "de" | "it";
type MemberRole = "admin" | "staff";
type BusinessPlan = "free" | "pro";
type MenuFont = "serif" | "sans" | "rounded"; // MENU_FONTS en business.ts
type Translations<F extends string> = Partial<Record<AppLanguage, Partial<Record<F, string | null>>>>;

type SessionUser = { id: string; email: string; email_verified: boolean };
type AuthSession = { token: string; expires_at: string };

type BusinessSummary = {
  id: string; name: string; slug: string; logo_path: string | null; location: string | null;
  template_id: string; primary_color: string;
  accent_color: string | null; background_color: string | null; font_family: MenuFont | null; // null = automático
  default_language: AppLanguage; enabled_languages: AppLanguage[]; plan: BusinessPlan; is_published: boolean;
};
type Membership = { role: MemberRole; business: BusinessSummary };

type Category = { id: string; position: number; is_visible: boolean; translations: Translations<"name"> };
type Dish = {
  id: string; category_id: string; position: number; price: number | null; image_path: string | null;
  is_available: boolean; translations: Translations<"name" | "description">; allergen_codes: AllergenCode[];
};
type Template = { id: string; name: string; description: string | null; is_premium: boolean; position: number };
type Allergen = { code: AllergenCode; icon: string; position: number; texts: Record<AppLanguage, string> };
type PublicMenuResult = /* misma forma que el antiguo get_public_menu: status ok|redirect|not_found, business, categories[].dishes[] */;
// PublicMenuBusiness (business de `ok`) incluye también accent_color, background_color y font_family.
```

`logo_path` e `image_path` son **claves de almacenamiento completas** (`logos/{business_id}/logo-….webp`, `dish-images/{business_id}/{dish_id}/foto-….jpg`). URL pública: `${NEXT_PUBLIC_API_PUBLIC_URL}/files/<clave>` (helper en `shared`: `publicFileUrl(baseUrl, key)`).

### 6.2 Endpoints

**Sistema**
| Método y ruta | Auth | Respuesta |
|---|---|---|
| `GET /health` | pública | `{ status: "ok" }` (comprueba BD) |

**Auth** (todas con `X-Internal-Key`; rate limit estricto)
| Método y ruta | Body | Respuesta / errores |
|---|---|---|
| `GET /v1/auth/providers` | — | `{ password: true, google: boolean }` |
| `POST /v1/auth/signup` | `{ email, password, accepted_privacy: true, next?: string }` | `202 { status: "verification_sent" }` también si el email ya existe (no revela cuentas; si ya existe no hace nada). `validation_failed`, `weak_password` |
| `POST /v1/auth/resend-verification` | `{ email, next? }` | `202` siempre (salvo `rate_limited`) |
| `POST /v1/auth/verify-email` | `{ token }` | `200 { session: AuthSession, user, next: string \| null }` (verifica y abre sesión). `token_invalid` |
| `POST /v1/auth/login` | `{ email, password }` | `200 { session, user }`. `invalid_credentials` (401), `email_not_confirmed` (403), `rate_limited` (429) |
| `POST /v1/auth/logout` 🔒 | — | `204` |
| `POST /v1/auth/password-reset/request` | `{ email }` | `202` siempre |
| `POST /v1/auth/password-reset/complete` | `{ token, password }` | `200 { session, user }`. Crea la authority `password` si el usuario no la tenía (así se vincula email+contraseña a una cuenta de Google), marca el email como verificado y revoca las demás sesiones. `token_invalid`, `weak_password` |
| `POST /v1/auth/oauth/google/start` | `{ next? }` | `{ authorization_url, state }`. `oauth_unavailable` si no hay credenciales |
| `POST /v1/auth/oauth/google/callback` | `{ code, state }` | `{ session, user, next }`. `oauth_failed`, `oauth_unavailable` |
| `GET /v1/me` 🔒 | — | `{ user: SessionUser, memberships: Membership[] }` (por antigüedad de membresía). `not_authenticated` (401) |

Enlaces de email (los construye la API con `WEB_BASE_URL`):
- Verificación: `${WEB_BASE_URL}/auth/confirm?type=signup&token=<token>` (el `next` va guardado con el token).
- Recuperación: `${WEB_BASE_URL}/auth/confirm?type=recovery&token=<token>`.
- `redirect_uri` de Google: `${WEB_BASE_URL}/auth/callback`.

Reglas de vinculación de authorities (Google):
1. Existe authority `google` con ese `sub` → login.
2. Si no, y Google dice `email_verified = true` y existe un usuario con ese email → se vincula la authority `google`. **Si ese usuario no tenía el email verificado**, se elimina su authority `password` antes de vincular (evita la pre-apropiación de cuentas) y se marca el email verificado.
3. Si no existe, se crea el usuario (email verificado) con la authority `google`.
4. Si `email_verified = false` → `oauth_failed`.

Contraseñas: mínimo 8 caracteres (`MIN_PASSWORD_LENGTH` en `shared`), máximo 128, argon2id. Login con usuario sin authority `password` → `invalid_credentials` (mismo mensaje). Tiempos de respuesta igualados (hash ficticio cuando el usuario no existe).

**Catálogos** (`X-Internal-Key`, sin sesión; cacheables)
| `GET /v1/catalog/templates` | `Template[]` por `position` |
| `GET /v1/catalog/allergens` | `Allergen[]` por `position` |

**Negocios** 🔒
| Método y ruta | Permiso | Body | Respuesta / errores |
|---|---|---|---|
| `GET /v1/slugs/availability?slug=&business_id=` | sesión | — | `{ available: boolean, reason: "slug_invalid" \| "slug_reserved" \| "slug_taken" \| null }`. `business_id` solo cuenta si el usuario es miembro |
| `POST /v1/businesses` | sesión | `{ name, slug, location? }` | `201 BusinessSummary` (creador = `admin`). `invalid_name`, `invalid_location`, `slug_*` |
| `GET /v1/businesses/:businessId` | `business:read` | — | `BusinessSummary` |
| `PATCH /v1/businesses/:businessId` | `business:update` | parcial de `{ name, slug, location, template_id, primary_color, accent_color, background_color, font_family, default_language, enabled_languages, is_published }` (`accent_color`/`background_color`: `#RRGGBB` o `null`; `font_family`: `serif`/`sans`/`rounded` o `null`; `null` = automático) | `{ business: BusinessSummary, previous_slug: string \| null }`. `slug_*`, `premium_template`, `invalid_languages`, `invalid_color`, `invalid_font`, `template_not_found` |
| `PUT /v1/businesses/:businessId/logo` | `business:update` | `{ path: string \| null }` | `BusinessSummary`. La ruta debe estar en `logos/{businessId}/` y existir; borra el fichero anterior. `invalid_path` |

**Carta** 🔒 (permiso `menu:read` / `menu:write`)
| Método y ruta | Body | Respuesta / errores |
|---|---|---|
| `GET /v1/businesses/:businessId/menu` | — | `{ categories: Category[], dishes: Dish[] }` ordenados por `position, created_at, id` (editor y cobertura de idiomas) |
| `POST /v1/businesses/:businessId/categories` | `{ translations, is_visible? }` | `201 { id }` (posición = última + 1). `translations_invalid` |
| `PATCH /v1/businesses/:businessId/categories/:categoryId` | `{ translations?, is_visible? }` | `Category`. `category_not_found` |
| `DELETE /v1/businesses/:businessId/categories/:categoryId` | — | `204` (borra platos en cascada y sus ficheros) |
| `PUT /v1/businesses/:businessId/categories/order` | `{ ids: string[] }` | `204`. `invalid_ids` |
| `GET /v1/businesses/:businessId/dishes/:dishId` | — | `Dish`. `dish_not_found` |
| `POST /v1/businesses/:businessId/dishes` | `{ category_id, translations, price, is_available?, allergen_codes }` | `201 { id }`. `category_not_found`, `translations_invalid`, `invalid_price`, `invalid_allergen` |
| `PATCH /v1/businesses/:businessId/dishes/:dishId` | parcial de `{ category_id, translations, price, is_available, allergen_codes }` | `Dish` (al cambiar de categoría va al final de la nueva) |
| `PUT /v1/businesses/:businessId/dishes/:dishId/image` | `{ path: string \| null }` | `Dish`. La ruta debe estar en `dish-images/{businessId}/{dishId}/` y existir; borra el fichero anterior. `invalid_path` |
| `DELETE /v1/businesses/:businessId/dishes/:dishId` | — | `204` (borra su foto) |
| `PUT /v1/businesses/:businessId/categories/:categoryId/dishes/order` | `{ ids }` | `204`. `invalid_ids`, `category_not_found` |

**QR** 🔒 (`specs/qr-personalizable/spec.md`)
| Método y ruta | Permiso | Body | Respuesta / errores |
|---|---|---|---|
| `GET /v1/businesses/:businessId/qr-design` | `business:read` | — | `QrDesignResponse` = `{ design: QrDesign, updated_at: string \| null }`. Sin diseño guardado (o JSON guardado que no valida, con aviso en el log) → `DEFAULT_QR_DESIGN` y `updated_at: null` |
| `PUT /v1/businesses/:businessId/qr-design` | `qr:write` | `QrDesign` completo (objeto estricto: clave desconocida → `invalid_qr_design`) | `QrDesignResponse` (upsert). `validation_failed` con `field_errors`: `invalid_color`, `invalid_qr_title`, `invalid_qr_design`, `qr_low_contrast` (contraste < 2:1, en `foreground`) |

**Subidas**
| Método y ruta | Auth | Body | Respuesta / errores |
|---|---|---|---|
| `POST /v1/businesses/:businessId/uploads` | 🔒 logo: `business:update`; foto: `menu:write` (el plato debe ser del negocio) | `{ kind: "logo" \| "dish_image", dish_id?, content_type, size }` | `201 { upload_url, path, expires_at, max_bytes }`. `invalid_image_type`, `image_too_large`, `dish_not_found` |
| `PUT /v1/uploads/:ticket` | ticket (sin internal key; CORS para `CORS_ORIGINS`) | bytes del fichero, `Content-Type` = el del ticket | `201 { path }`. Valida un solo uso, caducidad, tamaño real ≤ `max_bytes` y **firma real del fichero** (magic bytes PNG/JPEG/WebP; nada de SVG). `upload_invalid`, `invalid_image_type`, `image_too_large` |

Límites (en `shared`): logo 2 MB, foto de plato 5 MB; tipos `image/png`, `image/jpeg`, `image/webp`.

**Ficheros públicos**
| `GET /files/*` | pública | Sirve solo claves bajo `logos/` y `dish-images/` con extensión permitida, sin `..`; `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`, `Content-Type` por extensión. `404` si no existe. |

**Carta pública** (`X-Internal-Key`, sin sesión)
| `GET /v1/public/menus/:slug` | `PublicMenuResult` con la forma exacta de `get_public_menu` (contrato §2.6) incluido `status` `ok`/`redirect`/`not_found` (siempre `200`); `business` añade `accent_color`, `background_color` y `font_family` (V3) |

### 6.3 Códigos de error (`ERROR_CODES` en `@cartela/shared`)

Se conservan todos los `hint` actuales que siguen teniendo sentido y se añaden los de auth/subidas:

`not_authenticated`, `not_owner` (sin permiso; se mantiene el código por compatibilidad), `not_member`, `invalid_name`, `invalid_location`, `invalid_email`, `slug_taken`, `slug_invalid`, `slug_reserved`, `premium_template`, `template_not_found`, `invalid_languages`, `invalid_color`, `invalid_font`, `invalid_price`, `translations_invalid`, `invalid_ids`, `category_not_found`, `dish_not_found`, `invalid_allergen`, `invalid_qr_design`, `invalid_qr_title`, `qr_low_contrast`, `invalid_path`, `invalid_image_type`, `image_too_large`, `upload_invalid`, `invalid_credentials`, `email_not_confirmed`, `weak_password`, `token_invalid`, `oauth_unavailable`, `oauth_failed`, `rate_limited`, `validation_failed`, `forbidden_client` (falta/incorrecta la internal key), `not_found`, `internal`.

Los de invitaciones (`already_member`, `invitation_*`, `email_mismatch`) se quedan reservados para cuando vuelva el equipo; no se emiten ahora.

## 7. Imágenes

- Puerto `FileStorage { put(key, stream|buffer, contentType), exists(key), delete(key), read(key) }`. Adaptador `LocalDiskFileStorage(STORAGE_DIR)` con escritura atómica (fichero temporal + `rename`). El día que se pase a S3 solo cambia el adaptador y la URL pública.
- Claves generadas por la API (nunca por el cliente): `logos/{business_id}/logo-<timestamp>-<rand>.<ext>`, `dish-images/{business_id}/{dish_id}/foto-<timestamp>-<rand>.<ext>`. Nombre único por subida (CDN/optimizador no sirven la anterior).
- Flujo en la web (mismo esquema que hoy: subir y después guardar la ruta con server action):
  1. Cliente valida tipo/tamaño (UX) → server action `requestUploadAction(businessId, kind, dishId?, contentType, size)` → API `POST …/uploads` → `{ upload_url, path }`.
  2. Navegador `PUT upload_url` con el fichero.
  3. Server action `setDishImageAction` / `setBusinessLogoAction` → API `PUT …/image` o `…/logo` → `revalidateMenu(businessId)`.
- La API borra el fichero anterior al reemplazar o quitar, y los ficheros de platos/categorías al borrarlos.
- Huérfanos (subidos y nunca asignados): se toleran en esta iteración; anotado como deuda (barrido periódico).
- `next/image`: `remotePatterns` desde `NEXT_PUBLIC_API_PUBLIC_URL` con `pathname: "/files/**"`.

## 8. Flyway y Docker

- Migraciones en `apps/api/db/migrations/`: `V1__schema.sql` (todas las tablas e índices de §3), `V2__seed_catalogs.sql` (plantillas y 14 alérgenos con los textos exactos del seed actual). `V3__menu_design.sql` (columnas `accent_color`, `background_color` y `font_family` de `businesses`, nulas por defecto; `specs/diseno-carta/spec.md` §4). Inmutables una vez aplicadas; cambios futuros = `V4__…`.
- `docker-compose.yml` en la raíz:
  - `flyway`: imagen oficial `flyway/flyway` con versión fijada, `command: migrate`, `-url=jdbc:sqlite:/data/db/cartela.db`, monta `./apps/api/db/migrations:/flyway/sql:ro` y el volumen de la BD. One-shot.
  - `api`: build `apps/api/Dockerfile` (multi-stage, `node:24-bookworm-slim`, usuario no root, `pnpm deploy`/bundle), `depends_on: { flyway: { condition: service_completed_successfully } }`, volúmenes `db` (`/data/db`) y `files` (`/data/files`), `env_file: apps/api/.env`, `healthcheck` a `/health`, `restart: unless-stopped`, puerto 4000.
  - Volúmenes con nombre (`cartela_db`, `cartela_files`); permisos coherentes entre flyway y api (mismo UID o `chown` en el arranque).
- Tests y desarrollo sin Java: los tests aplican los mismos `V*__*.sql` en orden sobre un SQLite temporal (aplicador mínimo solo para tests). La BD de desarrollo se migra **siempre** con Flyway (`pnpm --filter @cartela/api db:migrate` → `docker compose run --rm flyway`), para no mezclar historiales.

## 9. Variables de entorno

`apps/api/.env.example`: `NODE_ENV`, `HOST=0.0.0.0`, `PORT=4000`, `LOG_LEVEL`, `DATABASE_PATH=/data/db/cartela.db`, `STORAGE_DIR=/data/files`, `API_PUBLIC_URL` (URL pública HTTPS de la API, para `upload_url`), `WEB_BASE_URL` (enlaces de email y `redirect_uri`), `CORS_ORIGINS` (lista separada por comas; por defecto `WEB_BASE_URL`), `API_INTERNAL_SECRET` (≥ 32 caracteres), `TRUST_PROXY` (p. ej. `1` o la IP del proxy del NAS), `SESSION_TTL_DAYS=30`, `RESEND_API_KEY?`, `EMAIL_FROM?`, `EMAIL_OUTBOX_DIR?` (solo dev/test), `GOOGLE_CLIENT_ID?`, `GOOGLE_CLIENT_SECRET?`.

`apps/web/.env.example`: `API_URL` (solo servidor; URL de la API vista desde Next), `API_INTERNAL_SECRET` (solo servidor, el mismo valor), `NEXT_PUBLIC_API_PUBLIC_URL` (imágenes), `NEXT_PUBLIC_SITE_URL`. Desaparecen todas las `NEXT_PUBLIC_SUPABASE_*`. `RESEND_API_KEY`/`EMAIL_FROM` pasan a la API (la web ya no envía emails: las invitaciones están fuera de alcance).

## 10. Cambios en la web (apps/web)

- Eliminar `src/lib/supabase/*` (incluido `database.types.ts`) y las dependencias `@supabase/ssr` y `@supabase/supabase-js`.
- Nuevo `src/lib/api/`: `server.ts` (`server-only`; `apiFetch` con internal key, Bearer desde la cookie, `X-Client-IP`, timeout, `ApiError { status, code, fieldErrors }`), `session-cookie.ts` (nombre y opciones de `cartela_sesion`), `files.ts` (URLs públicas, límites y validación de imágenes desde `shared`), `upload.ts` (cliente: pide ticket por server action y hace el `PUT`).
- `lib/auth/session.ts`: `getCurrentUser`/`getMemberships` → `GET /v1/me` (una sola llamada memoizada). `isOwner` pasa a derivarse de `can(role, "business:update")` (se puede renombrar a `isAdmin`; textos visibles "Administrador").
- `proxy.ts`: comprobación optimista de cookie; la carta pública igual que ahora.
- Auth: `(auth)/actions.ts`, `auth/callback` (Google: valida `state` contra la cookie `cartela_oauth_state`, llama al callback de la API, fija la sesión), `auth/confirm` (`type=signup` → `verify-email` y sesión; `type=recovery` → guarda el token en una cookie httpOnly de 15 min `cartela_reset` y redirige a `/restablecer`), `lib/auth/google.ts` → `GET /v1/auth/providers`.
- Disponibilidad de slug: el hook de cliente pasa a llamar a una server action (`checkSlugAvailabilityAction`) en lugar de Supabase.
- Server actions de carta, ajustes, logo, onboarding e idiomas → API + `revalidateMenu` (sin cambios en la estrategia de caché).
- `lib/errors.ts`: un solo `mapApiError(error)` por `code` (mensajes en castellano); se eliminan los mapeos de PostgREST/Auth/Storage.
- Equipo e invitaciones (**fuera de alcance**): se quita "Equipo" del menú del panel; `/panel/equipo` redirige a `/panel`; `/invitacion/[token]` muestra una página "Las invitaciones no están disponibles todavía" con enlace a login (sin romper enlaces antiguos). Se elimina el código que dependía de Supabase (`lib/team/queries.ts`, `invite.ts`, acciones); se pueden conservar helpers puros con sus tests si compilan. Pendiente documentado.
- Textos legales/política de cookies: sustituir las menciones a Supabase por la nueva realidad (servidor propio en España, Vercel, Resend, Google) y la cookie `cartela_sesion`. **El usuario debe revisar los textos legales.**
- `next.config.ts`: `transpilePackages: ["@cartela/shared"]`, `remotePatterns` de la API.

## 11. Fases, responsables y criterios de aceptación

| Fase | Responsable | Contenido | Depende de |
|---|---|---|---|
| F0 | lead | Este plan | — |
| F1 | backend-developer | Esqueleto del monorepo; mover la web a `apps/web` sin cambios funcionales; `packages/shared` con el contrato completo (§4, §6) y tests | F0 |
| F2a | backend-developer | `apps/api` completa (§5–§8), Flyway, Docker, tests de dominio, casos de uso e integración HTTP con SQLite temporal | F1 |
| F2b | web-developer | Migrar `apps/web` a la API (§10), quitar Supabase | F1 (en paralelo con F2a) |
| F3 | backend-developer | Documentación OpenAPI con `@fastify/swagger` + `@fastify/swagger-ui` generada desde los esquemas zod de las rutas (§14) | F2a |
| F4 | lead | Integración y verificación manual (§13) | F2, F3 |
| F5 | lead | CLAUDE.md mínimo y veraz; borrar la documentación y los tests ligados a Supabase | F4 |

Criterios de aceptación globales:
1. `pnpm install`, `pnpm lint` y `pnpm typecheck` en verde en todos los paquetes; `pnpm --filter @cartela/web build` en verde. (Sin suites de tests como requisito: ver Anexo B.)
2. `docker compose up` levanta flyway (termina OK) y la API (healthy).
3. Humo real: registro con email → enlace de verificación (consola/outbox) → onboarding crea negocio (miembro `admin`) → categoría y plato → foto subida → `/c/<slug>/es` muestra todo → una mutación posterior se ve en la carta sin esperar (revalidación por etiqueta).
4. Un usuario no puede leer ni modificar nada de otro negocio (garantizado por el guard de tenant y los repositorios con scope; se comprueba en la prueba de humo manual).
6. `/docs` (Swagger UI) carga y muestra todos los endpoints.
5. `grep -ri supabase apps packages` no devuelve código (solo, como mucho, notas históricas en docs).

## 12. Riesgos y deuda

- **Latencia Vercel → NAS doméstico**: el panel hace al menos una llamada a la API por petición (`/v1/me`) más las de datos. La carta pública no se ve afectada en caliente (caché de Vercel). Si la conexión del NAS cae, el panel deja de funcionar y la carta sigue sirviéndose mientras esté en caché (hasta `expire` 24 h).
- **Disponibilidad y copias**: SQLite + ficheros en el NAS = punto único de fallo. Hace falta copia de seguridad (snapshot del volumen o `sqlite3 .backup` + ficheros) — se documenta en la guía de despliegue.
- **Exposición a internet**: mitigada con internal key, HTTPS en el proxy inverso, rate limit y CORS limitado a la subida. Rotar `API_INTERNAL_SECRET` exige redeploy de ambos lados.
- **Rate limit en memoria**: válido para una instancia; si se escala, pasar a un almacén compartido.
- **Huérfanos de subidas**: sin barrido periódico todavía.
- **Equipo e invitaciones**: fuera de alcance; las tablas y endpoints se crearán en una iteración posterior (el modelo `business_members` ya admite varios usuarios y roles).
- **Google OAuth**: requiere credenciales del usuario (cliente OAuth con `redirect_uri` `${WEB_BASE_URL}/auth/callback`); sin ellas el botón muestra "no disponible".
- **Textos legales**: cambian los encargados del tratamiento; revisión del usuario.

## 13. Verificación final (F4)

```bash
nvm use 24 && pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter @cartela/web build
docker compose up -d --build && docker compose ps   # flyway exited (0), api healthy
pnpm --filter @cartela/web dev                      # con API_URL=http://localhost:4000
```
Prueba de humo manual según el criterio 3, más `/docs` con todos los endpoints.

## Anexo A — Decisiones cerradas en F1 (contrato en `packages/shared`)

- Estados HTTP (`ERROR_HTTP_STATUS`): 400 validación; 401 `not_authenticated`/`invalid_credentials`; 403 `not_owner`, `email_not_confirmed`, `premium_template`, `forbidden_client`; 404 `not_member`, `category_not_found`, `dish_not_found`, `not_found`; 409 `slug_taken`; 413 `image_too_large`; 415 `invalid_image_type`; 429 `rate_limited`; 503 `oauth_unavailable`; 500 `internal`.
- `field_errors`: los valores son `ErrorCode` (la web los traduce), la clave es la ruta con puntos.
- Los esquemas zod usan el `ErrorCode` como mensaje del issue; `issuesToApiError` produce el código del primer issue o `validation_failed`.
- Ids de ruta mal formados → el código "no encontrado" correspondiente (`not_member`, `category_not_found`, `dish_not_found`); UUID en minúsculas.
- Email mal formado en signup/login → `invalid_email`; fallo de contraseña en login → siempre `invalid_credentials`.
- `PATCH /v1/businesses/:id` vacío → sin cambios (devuelve el negocio y `previous_slug: null`).
- `next` solo admite rutas internas (`/…`, sin `//` ni `\`).
- Tipos de la web con el mismo nombre que los de `shared` (p. ej. `PublicMenuResult` camelCase) se importan con alias.
- Node 24 + pnpm vía corepack (`corepack enable`).

## Anexo B — Cambio de alcance (2026-12-11, decisión del usuario)

- **Documentación = solo Swagger/OpenAPI** (§14). No se escriben guías ni docs en Markdown (ni guía de despliegue en el NAS ni contrato de datos). Única excepción: `CLAUDE.md`, actualizado al mínimo para que describa el stack real. Los `.env.example` de cada app se mantienen. Se borran `docs/configuracion-supabase-auth.md`, `docs/testing.md` y `docs/contrato-datos.md`.
- **Sin tests nuevos y sin QA en esta migración.** Se borran `supabase/tests/` y cualquier test ligado a Supabase. Los tests unitarios y de integración ya escritos que no dependen de Supabase se conservan mientras pasen sin esfuerzo, pero no son requisito.
- La verificación final no incluye suites de tests: install, lint, typecheck, build de la web, `docker compose up` (flyway + API) y la prueba de humo manual, incluido `/docs`.

## 14. Documentación OpenAPI

- `@fastify/swagger` + `@fastify/swagger-ui`, con el OpenAPI generado desde los esquemas zod de las rutas (`fastify-type-provider-zod`: `jsonSchemaTransform`) para que no se desincronice.
- Cada endpoint lleva `tags`, `summary`/`description`, request (params, query, body), respuestas de éxito y de error (`ApiErrorBody` con los códigos posibles) y `security`.
- `components.securitySchemes`: `bearerAuth` (sesión) e `internalKey` (cabecera `X-Internal-Key`); el ticket de subida se documenta como parámetro de ruta.
- UI en `/docs` y JSON en `/docs/json`. Como la API está expuesta a internet: `DOCS_ENABLED` (por defecto `true` en desarrollo y `false` en producción) y, si se activa en producción, protegida con HTTP Basic (`DOCS_USER`/`DOCS_PASSWORD`).

## Anexo C — Verificación de email opcional (2026-12-11, decisión del usuario)

Sustituye a lo que diga §6.2 sobre signup, login y Google.

- `POST /v1/auth/signup` → `201 { session, user }`: crea la cuenta y abre sesión en el acto. Error `email_exists` (409) si el email ya tiene cuenta, además de `invalid_email`, `weak_password`, `rate_limited` y `validation_failed`. Registrarse revela, inevitablemente, si un email ya tiene cuenta; queda mitigado con el rate limit de 5/min. El email de verificación se envía en segundo plano: no bloquea la respuesta ni añade latencia.
- `POST /v1/auth/login` ya no exige el email verificado. `email_not_confirmed` deja de emitirse; el código queda reservado para invitaciones futuras.
- Ni `/v1/me`, ni los guards, ni la creación de negocio dependen de la verificación.
- La verificación es opcional: `verify-email` y `/auth/confirm` siguen marcando `email_verified` y abren sesión. Sin UI nueva.
- Los emails transaccionales (signup, resend y password-reset/request) se envían siempre en segundo plano, con el error registrado en el log.
- Vinculación con Google (sustituye a la regla 2 de §6.2):
  1. Existe la authority `google` con ese `sub` → login.
  2. Existe un usuario con ese email **verificado** → se vincula `google`.
  3. Existe un usuario con ese email **sin verificar** → **no** se vincula ni se borra nada, y se responde `account_exists_unverified` (409). La web pide entrar con la contraseña o recuperarla. Recuperar la contraseña prueba el control del email, fija una contraseña nueva, revoca las sesiones y verifica el email; desde ahí Google se vincula normalmente. No se envía ningún email automático, para no empujar a confirmar una cuenta creada por otro.
  4. No existe → se crea el usuario, con el email verificado.
  5. Google dice `email_verified = false` → `oauth_failed`.
  - Motivo: conservar la contraseña al vincular dejaría el acceso a quien hubiera pre-registrado el email (pre-account takeover). Borrarla, como antes, haría perder la contraseña a usuarios legítimos que nunca verificaron.
