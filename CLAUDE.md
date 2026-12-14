# CLAUDE.md — CMS de cartas digitales para hostelería

@AGENTS.md

SaaS multi-tenant para bares y restaurantes independientes de España: el local gestiona su carta multilingüe y el cliente la abre con un QR, sin instalar nada. Nombre de producto provisional: "Cartela" (`apps/web/src/components/marketing/brand.ts`). Hoy **todo es gratis**; lo que no existe solo se anuncia como «Próximamente» (sin precios ni planes).

Referencias: `specs/backend-propio/plan.md` (arquitectura, modelo de datos, contrato HTTP, sesión Vercel↔NAS), `specs/iteracion-1.md` (requisitos de producto), `specs/rediseno-v4/spec.md` (rediseño vigente), `specs/visitas/spec.md` (visitas de la carta), `design/` (sistema visual, plantillas de la carta, landing; diseño de Pencil en `design/rediseno/`). La documentación de la API es su OpenAPI: `/docs` (Swagger UI) y `/docs/json`.

## Stack

- Monorepo pnpm 10 (`pnpm-workspace.yaml`), **Node 24** (`.nvmrc`; pnpm con `corepack enable`).
- `apps/web` (`@cartela/web`): Next.js 16 (App Router, Turbopack, `src/proxy.ts` en lugar de middleware, `cacheComponents: true`), React 19, TypeScript estricto, Tailwind CSS 4, shadcn/ui. Se despliega en Vercel.
- `apps/api` (`@cartela/api`): Fastify 5 + TypeScript, arquitectura hexagonal, SQLite (better-sqlite3 + Kysely, WAL y foreign keys), argon2id, emails con Resend (o consola en desarrollo), Google OAuth, OpenAPI con `@fastify/swagger`. Se despliega con Docker en un NAS, tras un proxy inverso HTTPS.
- `packages/shared` (`@cartela/shared`): contrato entre web y API (esquemas zod, tipos, `ERROR_CODES`, roles y `can()`, idiomas, alérgenos, slugs, imágenes, rutas). Paquete interno sin build. Los subpaths de constantes no importan zod; desde código de cliente solo se importan esos (o `import type`).
- BD versionada con **Flyway**: `apps/api/db/migrations/V<n>__nombre.sql`, se aplica en cada despliegue (servicio one-shot del `docker-compose.yml`).

## Estructura

```
apps/web/src/
  app/              landing, (legal), (auth), auth/callback, auth/confirm, onboarding (+ /listo), invitacion, c/[slug]/[lang]
  app/panel/        _components (shell: barra lateral, raíl, tab bar), carta (+ /idiomas, platos), diseno, qr, ajustes,
                    mas (solo móvil), visitas (estadísticas) y equipo («Próximamente»)
  app/vista-previa/ iframe de la vista previa de Diseño; /cliente = «Ver como cliente»
  app/api/revalidate/ webhook de la API para revalidar la carta (X-Internal-Key)
  app/api/visitas/  contador de la carta → API (descarta sesión del panel, bots y otros orígenes)
  components/ui/    SOLO componentes de shadcn
  components/       brand (logo), common (ComingSoonBadge, EmptyState, MenuTabs…), forms, flags y una carpeta por dominio
                    (marketing, menu-editor, design, qr, settings, business, allergens, visits)
  components/public-menu/ carta pública: shared/ (piezas comunes) y templates/<id>/ (ver su README.md)
  lib/api/          cliente server-only de la API (X-Internal-Key, Bearer de la cookie), URLs de ficheros, subida
  lib/auth/         sesión (GET /v1/me), roles
  lib/menu/         cache-tags, revalidate
  lib/public-menu/  normalización, view-model, textos en 8 idiomas, iconos de categoría
  lib/visits/       contador (beacon), datos, view-model y formato de las estadísticas de visitas
  lib/errors.ts     ErrorCode → mensaje en castellano
  proxy.ts          comprobación optimista de la cookie de sesión; rewrite de idioma en /c/*
apps/api/
  src/domain/       entidades, value objects, errores, política de autorización
  src/application/  puertos, servicios y casos de uso
  src/infrastructure/ sqlite, storage (disco), email, oauth, crypto
  src/http/         Fastify: plugins (internal key, authenticate, requireBusiness, errores, seguridad) y rutas
  src/jobs/         tarea programada del reinicio diario de agotados
  db/migrations/    Flyway (fuente de verdad del esquema)
  Dockerfile
packages/shared/src/
docker-compose.yml  volumes-init → flyway (migrate) → api
```

## Arquitectura (resumen)

- El navegador solo habla con Next. Server components, server actions y route handlers llaman a la API con `X-Internal-Key` (secreto compartido, solo servidor) y la sesión como `Bearer`. La sesión es un token opaco en la cookie httpOnly `cartela_sesion` del dominio de la web.
- Excepciones: la subida de imágenes (`PUT /v1/uploads/:ticket`, ticket de un solo uso que pide una server action; CORS solo para la web) y las imágenes públicas (`GET /files/...`). El contador de visitas no es excepción: el navegador manda `POST /api/visitas` a Next y Next lo reenvía a la API (`POST /v1/public/menus/:slug/visits`) con `X-Internal-Key` y `X-Client-IP`.
- Auth propia (email+contraseña y Google; un usuario puede tener varias authorities). El registro abre sesión en el acto; **verificar el email es opcional** y no bloquea nada. Google no se vincula a una cuenta con email sin verificar (`account_exists_unverified`): ver Anexo C del plan.
- Autorización multi-tenant **en la API**: guard `requireBusiness(permission)` + `AuthorizationPolicy` (`can()` de shared) + repositorios que exigen y filtran siempre por `business_id`. No hay RLS.

## Reglas clave (no negociables)

1. **Nunca tickets, facturas, cobros ni pagos.** El producto convive con el TPV del local. Ni en código, ni en textos, ni en el modelo de datos.
2. **`business_id` es la clave de tenant** en todas las tablas de negocio (también en las futuras: pedidos, reservas). Ningún acceso a datos de negocio sin filtrar por él; los permisos se aplican en la API, no solo en la web.
3. **Roles:** `admin` (todo; quien crea el negocio) y `staff` (carta y disponibilidad; previsto, aún no se puede crear). Gestión de equipo e invitaciones: **pendiente** (`/panel/equipo` es una página «Próximamente» solo para el admin, sin formularios activos; `/invitacion/*` muestra un aviso).
4. **Nada de secretos en el repo.** `API_INTERNAL_SECRET`, credenciales de Google y Resend solo en `apps/api/.env`, `apps/web/.env.local` y Vercel (ignorados por git).
5. **Errores:** la API responde `{ error: { code, message, field_errors? } }` con códigos de `ERROR_CODES` (`packages/shared/src/errors.ts`); la web los traduce en `apps/web/src/lib/errors.ts`. Código nuevo = añadirlo a shared y a la traducción.
6. **UI en castellano** (también `sr-only`, `aria-label` y textos de shadcn). La carta pública admite 8 idiomas: es (base, obligatorio), eu, ca, gl, en, fr, de, it. Cada negocio elige los activos (`enabled_languages`, por defecto `es,en`). Desactivar un idioma no borra traducciones. Fallback a `es`. Idioma inactivo en la URL → 307.
7. **Alérgenos:** los 14 de la UE, fijos (migración de catálogo), con textos en los 8 idiomas. Nunca se traducen automáticamente ni los edita el usuario. Icono + texto siempre.
8. **Traducción automática:** no implementada. Si se añade, el dueño siempre revisa y nunca afecta a los alérgenos.
9. **Carta pública rápida (< 2 s en 4G) y fresca:** `getPublicMenu` usa `'use cache'` + `cacheTag(menu:<business_id>, menu-slug:<slug>)` sin cookies. **Toda** mutación de carta o negocio va por server action, que llama a la API y después a `revalidateMenu(businessId)`. Prohibido mutar desde el cliente. Lo que cambia la propia API (reinicio diario de agotados) lo avisa con el webhook `POST /api/revalidate` (`X-Internal-Key`, `{ business_ids }`; plan §6.4). Los platos agotados salen en la carta como «Agotado»; la carta oculta (`status: "unpublished"`) responde 404 con `noindex` (plan §6.5).
10. **Imágenes:** puerto `FileStorage` (hoy disco del NAS). Claves `logos/{business_id}/...` y `dish-images/{business_id}/{dish_id}/...` generadas por la API. Solo PNG, JPEG y WebP, validando el tipo real del fichero (sin SVG). Logo 2 MB y foto 5 MB.
11. **Accesibilidad:** contraste WCAG AA (también en la paleta oscura fija de Noche), objetivos táctiles ≥ 44 px en móvil, foco visible, móvil primero.
12. **Cambio de slug:** el antiguo queda en `slug_redirects` y `/c/<antiguo>` redirige con 308.
13. **Visitas:** solo cifras agregadas. Nunca cookies, `localStorage`/`sessionStorage`, IP (solo en memoria para el rate limit) ni user agent. No cuentan el cambio de idioma, la recarga, volver atrás, la vista previa del panel, quien tiene sesión del panel, los bots ni la carta oculta (spec §3). El QR codifica `…/c/<slug>#qr` (`getMenuQrUrl`) para contar el origen; el texto visible y el que se copia es la URL limpia (`getMenuPublicUrl`). Permiso `visits:read` (admin y staff). Tabla `menu_visits` (V6), siempre filtrada por `business_id`. Detalle de la API en el plan §6.6.

## UI (apps/web)

Sistema visual completo en `design/sistema-visual.md` (v4, diseño de Pencil en `design/rediseno/`).

- **Solo tema claro.** No hay `next-themes`, selector de tema, bloque `.dark` ni utilidades `dark:`. El único ámbito oscuro es `[data-theme-scope="dark"]` en la raíz de la carta (paleta fija de Noche).
- `src/components/ui/` contiene **solo** componentes de shadcn, reestilizados según «02 · Sistema»; los propios van en `brand/`, `common/`, `forms/`, `flags/` o la carpeta de su dominio. Para añadir uno: `pnpm dlx shadcn@latest add <componente>` desde `apps/web`. Después: el import de `cn` pasa a `@/lib/utils`, se quita la dependencia `cn`, se aplican los tokens y alturas del sistema y los textos van en castellano.
- **Alturas:** botones y campos de 48 px por defecto (`h-12`); `Button size="sm"` `h-11 md:h-10`, `xs` `h-11 md:h-8`, `lg` `h-14`; botones de icono `size-11` (44 px; `icon-sm` `size-11 md:size-9`, `icon-lg` `size-12`). Nunca menos de 44 px en móvil.
- **Tokens** en `src/app/globals.css` (único fichero de tokens; paleta de Tailwind deshabilitada): `background` #F4F6FB, `card` blanco, `primary` #2340D0 (+ `primary-hover`, `primary-soft`), `brand-accent` #F6B321, `border-strong`/`input` #808EB4, `success`, `warning`, `destructive` con sus `-soft`, `control-off`, `toast`. Radios 8/14/22 px. Nada de hex sueltos salvo las excepciones de `design/sistema-visual.md` §3.1.
- **Tipografías** (`next/font` en `app/layout.tsx`): Hanken Grotesk (`font-sans`, UI y cuerpo de la carta) y Bricolage Grotesque (`font-display`, titulares). En la carta, según plantilla y letra elegida: Fraunces (`serif`), Nunito (`rounded`) y Big Shoulders (display de Noche), con `preload: false`.
- **Shell del panel** (`app/panel/layout.tsx`, `_components/`): barra lateral de 272 px desde 1280 px (`xl`), raíl de 96 px entre 768 y 1279 px y tab bar inferior por debajo de 768 (Inicio, Carta, Diseño, QR, Más). `/panel/mas` solo existe en móvil (desde 768 px redirige a `/panel`). Equipo lleva `ComingSoonBadge` y una página «Próximamente»; nunca se enlaza a funcionalidad a medias. Inicio lleva la tarjeta «Visitas a tu carta» (enlaza a `/panel/visitas`).
- **Rutas del panel:** Idiomas es la pestaña de Carta (`/panel/carta/idiomas`; `/panel/idiomas` redirige). Las categorías se crean y editan en un diálogo de la Carta (`/panel/carta/categorias/*` redirige). El logo se cambia en Ajustes. Fin del alta en `/onboarding/listo`. «Ver como cliente» en `/vista-previa/cliente`.
- **Agotados:** al marcar un plato agotado la API guarda `sold_out_at` («Agotado desde las HH:MM»); con `daily_reset_enabled` vuelven a estar disponibles cada día a las 06:00 (Europe/Madrid). Los platos se pueden duplicar. El QR lleva por defecto el símbolo de Cartela en el centro.
- Toasts con `sonner` (`toast()`; lo reversible con «Deshacer»).
- **Carta pública** (`components/public-menu/`, spec en `design/plantillas-carta.md`): server component sin Radix. Plantillas `mantel` (por defecto, restaurante), `noche` (bar de copas, siempre oscura) y `manana` (cafetería); `pizarra`, `terraza`, `vermut` y `mercado` están en BD como premium y en Diseño salen como «Próximamente» (no se pueden aplicar). Cada plantilla tiene una paleta fija (`ground` en su `manifest.ts`) y el color del negocio se deriva con `deriveMenuColors()`/`menuColorStyle()`. Iconos de categoría deducidos del nombre (`lib/public-menu/category-icons.ts`). Pie «Carta digital hecha con Cartela» (`MadeWithCartela`, 8 idiomas) siempre como último elemento. Añadir una plantilla: `templates/README.md`.

## Comandos

```bash
nvm use 24 && corepack enable
pnpm install
pnpm lint && pnpm typecheck        # todos los paquetes
pnpm test                          # vitest de web, api y shared (e2e: pnpm test:e2e)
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

Variables: `apps/api/.env.example` y `apps/web/.env.example`. De la API, para el reinicio diario de agotados: `DAILY_RESET_JOB_ENABLED` (vacía = activada; desactívala si hay más de una instancia) y `WEB_REVALIDATE_URL` (vacía = `${WEB_BASE_URL}/api/revalidate`). El webhook usa el mismo `API_INTERNAL_SECRET` en los dos lados.

## Convenciones

- Server components por defecto; `"use client"` solo donde haga falta interacción.
- Mutaciones con server actions que devuelven `ActionResult` (`apps/web/src/lib/actions.ts`) y mapean errores con `mapApiError`. Formularios con `FormData` + `useActionState`.
- Rutas que leen sesión: `export const instant = false`.
- API: casos de uso en `application/`, sin dependencias de Fastify ni de SQLite; los adaptadores implementan puertos. Validación con los esquemas de `@cartela/shared` en las rutas. Cada ruta declara su documentación OpenAPI (respuestas y códigos de error).
- Migraciones nuevas: `apps/api/db/migrations/V<n+1>__nombre.sql`. Las aplicadas son inmutables. Si cambia el contrato, actualiza `packages/shared` y `specs/backend-propio/plan.md`.
- Git: no se hacen commits, push ni despliegues sin confirmación explícita del usuario.

## Harness de agentes

Las features nuevas pasan por el harness (`harness/README.md`): `idea` → `clarifier` → `designer` (si hay interfaz) → `implementer` → `validator`, con un host en código que comprueba cada paso con Git, ejecuta `harness/gate.sh` y hace los commits en una rama `feat/<id>`. Comandos: `pnpm harness help`.

- Cada feature tiene su entrada en `feature_list.json` y sus documentos en `docs/features/<id>/` (idea, aclaraciones, spec, diseño y registro de ejecuciones). Las specs anteriores siguen en `specs/`.
- Agentes en `.claude/agents/` y skills en `.claude/skills/` (`feature-flow` y una por rol). Si actúas como uno de esos roles, sigue su skill.
- Si te lanza el harness, la regla de Git de arriba no cambia para ti: el commit lo hace el host, nunca un rol.
