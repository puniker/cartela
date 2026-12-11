# CLAUDE.md — CMS de cartas digitales para hostelería

@AGENTS.md

SaaS multi-tenant para bares y restaurantes independientes de España: el local gestiona su carta multilingüe y el cliente la abre con un QR, sin instalar nada. Nombre de producto provisional: "Cartela" (`apps/web/src/components/marketing/brand.ts`).

Referencias: `specs/backend-propio/plan.md` (arquitectura, modelo de datos, contrato HTTP, sesión Vercel↔NAS), `specs/iteracion-1.md` (requisitos de producto), `design/` (sistema visual, plantillas de la carta, landing). La documentación de la API es su OpenAPI: `/docs` (Swagger UI) y `/docs/json`.

## Stack

- Monorepo pnpm 10 (`pnpm-workspace.yaml`), **Node 24** (`.nvmrc`; pnpm con `corepack enable`).
- `apps/web` (`@cartela/web`): Next.js 16 (App Router, Turbopack, `src/proxy.ts` en lugar de middleware, `cacheComponents: true`), React 19, TypeScript estricto, Tailwind CSS 4, shadcn/ui. Se despliega en Vercel.
- `apps/api` (`@cartela/api`): Fastify 5 + TypeScript, arquitectura hexagonal, SQLite (better-sqlite3 + Kysely, WAL y foreign keys), argon2id, emails con Resend (o consola en desarrollo), Google OAuth, OpenAPI con `@fastify/swagger`. Se despliega con Docker en un NAS, tras un proxy inverso HTTPS.
- `packages/shared` (`@cartela/shared`): contrato entre web y API (esquemas zod, tipos, `ERROR_CODES`, roles y `can()`, idiomas, alérgenos, slugs, imágenes, rutas). Paquete interno sin build. Los subpaths de constantes no importan zod; desde código de cliente solo se importan esos (o `import type`).
- BD versionada con **Flyway**: `apps/api/db/migrations/V<n>__nombre.sql`, se aplica en cada despliegue (servicio one-shot del `docker-compose.yml`).

## Estructura

```
apps/web/src/
  app/              landing, (legal), (auth), auth/callback, auth/confirm, onboarding, panel/*, c/[slug]/[lang]
  components/ui/    SOLO componentes de shadcn
  lib/api/          cliente server-only de la API (X-Internal-Key, Bearer de la cookie), URLs de ficheros, subida
  lib/auth/         sesión (GET /v1/me), roles
  lib/menu/         cache-tags, revalidate
  lib/errors.ts     ErrorCode → mensaje en castellano
  proxy.ts          comprobación optimista de la cookie de sesión; rewrite de idioma en /c/*
apps/api/
  src/domain/       entidades, value objects, errores, política de autorización
  src/application/  puertos, servicios y casos de uso
  src/infrastructure/ sqlite, storage (disco), email, oauth, crypto
  src/http/         Fastify: plugins (internal key, authenticate, requireBusiness, errores, seguridad) y rutas
  db/migrations/    Flyway (fuente de verdad del esquema)
  Dockerfile
packages/shared/src/
docker-compose.yml  volumes-init → flyway (migrate) → api
```

## Arquitectura (resumen)

- El navegador solo habla con Next. Server components, server actions y route handlers llaman a la API con `X-Internal-Key` (secreto compartido, solo servidor) y la sesión como `Bearer`. La sesión es un token opaco en la cookie httpOnly `cartela_sesion` del dominio de la web.
- Excepciones: la subida de imágenes (`PUT /v1/uploads/:ticket`, ticket de un solo uso que pide una server action; CORS solo para la web) y las imágenes públicas (`GET /files/...`).
- Auth propia (email+contraseña y Google; un usuario puede tener varias authorities). El registro abre sesión en el acto; **verificar el email es opcional** y no bloquea nada. Google no se vincula a una cuenta con email sin verificar (`account_exists_unverified`): ver Anexo C del plan.
- Autorización multi-tenant **en la API**: guard `requireBusiness(permission)` + `AuthorizationPolicy` (`can()` de shared) + repositorios que exigen y filtran siempre por `business_id`. No hay RLS.

## Reglas clave (no negociables)

1. **Nunca tickets, facturas, cobros ni pagos.** El producto convive con el TPV del local. Ni en código, ni en textos, ni en el modelo de datos.
2. **`business_id` es la clave de tenant** en todas las tablas de negocio (también en las futuras: pedidos, reservas). Ningún acceso a datos de negocio sin filtrar por él; los permisos se aplican en la API, no solo en la web.
3. **Roles:** `admin` (todo; quien crea el negocio) y `staff` (carta y disponibilidad; previsto, aún no se puede crear). Gestión de equipo e invitaciones: **pendiente** (`/panel/equipo` redirige a `/panel`; `/invitacion/*` muestra un aviso).
4. **Nada de secretos en el repo.** `API_INTERNAL_SECRET`, credenciales de Google y Resend solo en `apps/api/.env`, `apps/web/.env.local` y Vercel (ignorados por git).
5. **Errores:** la API responde `{ error: { code, message, field_errors? } }` con códigos de `ERROR_CODES` (`packages/shared/src/errors.ts`); la web los traduce en `apps/web/src/lib/errors.ts`. Código nuevo = añadirlo a shared y a la traducción.
6. **UI en castellano** (también `sr-only`, `aria-label` y textos de shadcn). La carta pública admite 8 idiomas: es (base, obligatorio), eu, ca, gl, en, fr, de, it. Cada negocio elige los activos (`enabled_languages`, por defecto `es,en`). Desactivar un idioma no borra traducciones. Fallback a `es`. Idioma inactivo en la URL → 307.
7. **Alérgenos:** los 14 de la UE, fijos (migración de catálogo), con textos en los 8 idiomas. Nunca se traducen automáticamente ni los edita el usuario. Icono + texto siempre.
8. **Traducción automática:** no implementada. Si se añade, el dueño siempre revisa y nunca afecta a los alérgenos.
9. **Carta pública rápida (< 2 s en 4G) y fresca:** `getPublicMenu` usa `'use cache'` + `cacheTag(menu:<business_id>, menu-slug:<slug>)` sin cookies. **Toda** mutación de carta o negocio va por server action, que llama a la API y después a `revalidateMenu(businessId)`. Prohibido mutar desde el cliente.
10. **Imágenes:** puerto `FileStorage` (hoy disco del NAS). Claves `logos/{business_id}/...` y `dish-images/{business_id}/{dish_id}/...` generadas por la API. Solo PNG, JPEG y WebP, validando el tipo real del fichero (sin SVG). Logo 2 MB y foto 5 MB.
11. **Accesibilidad:** contraste WCAG AA en claro y oscuro, objetivos táctiles ≥ 44 px en móvil, foco visible, móvil primero.
12. **Cambio de slug:** el antiguo queda en `slug_redirects` y `/c/<antiguo>` redirige con 308.

## UI y tema (apps/web)

- `src/components/ui/` contiene **solo** componentes de shadcn; los propios van en `forms/`, `common/`, `theme/` o la carpeta de su dominio. Para añadir uno: `pnpm dlx shadcn@latest add <componente>` desde `apps/web`. Después: el import de `cn` pasa a `@/lib/utils`, se quita la dependencia `cn`, altura táctil `h-11 md:h-9` (`size-11 md:size-9` en los botones de icono) y textos en castellano.
- Tokens en `src/app/globals.css` (paleta de Tailwind deshabilitada). Nada de hex sueltos salvo las excepciones documentadas en `design/sistema-visual.md`.
- Tema con `next-themes` (`ThemeToggle` en panel y landing; `ThemeToggleButton` en auth, onboarding y carta). Toasts con `sonner`.
- Carta pública: server component sin Radix; 3 plantillas (`clasica`, `moderna`, `minimal`); color del negocio con `deriveMenuColors()`/`menuColorStyle()`.

## Comandos

```bash
nvm use 24 && corepack enable
pnpm install
pnpm lint && pnpm typecheck        # todos los paquetes
pnpm --filter @cartela/web build

# API con Docker (local y NAS)
cp apps/api/.env.example apps/api/.env            # rellenar; API_INTERNAL_SECRET ≥ 32 caracteres
docker compose up -d --build                      # volumes-init → flyway migrate → api (localhost:4000, /docs)
docker compose run --rm flyway migrate            # solo migraciones (= pnpm --filter @cartela/api db:migrate)

# API en el host (desarrollo)
pnpm --filter @cartela/api db:migrate:local       # Flyway en Docker sobre apps/api/.data/cartela.db
pnpm --filter @cartela/api dev                    # con DATABASE_PATH=./.data/cartela.db y STORAGE_DIR=./.data/files

# Web
cp apps/web/.env.example apps/web/.env.local      # API_URL, API_INTERNAL_SECRET, NEXT_PUBLIC_API_PUBLIC_URL, NEXT_PUBLIC_SITE_URL
pnpm --filter @cartela/web dev                    # http://localhost:3000
```

Variables: `apps/api/.env.example` y `apps/web/.env.example`.

## Convenciones

- Server components por defecto; `"use client"` solo donde haga falta interacción.
- Mutaciones con server actions que devuelven `ActionResult` (`apps/web/src/lib/actions.ts`) y mapean errores con `mapApiError`. Formularios con `FormData` + `useActionState`.
- Rutas que leen sesión: `export const instant = false`.
- API: casos de uso en `application/`, sin dependencias de Fastify ni de SQLite; los adaptadores implementan puertos. Validación con los esquemas de `@cartela/shared` en las rutas. Cada ruta declara su documentación OpenAPI (respuestas y códigos de error).
- Migraciones nuevas: `apps/api/db/migrations/V<n+1>__nombre.sql`. Las aplicadas son inmutables. Si cambia el contrato, actualiza `packages/shared` y `specs/backend-propio/plan.md`.
- Git: no se hacen commits, push ni despliegues sin confirmación explícita del usuario.
