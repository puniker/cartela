---
name: cartela-web
description: Convenciones del frontend de Cartela (apps/web) - Next.js 16 con App Router y cacheComponents, server actions con ActionResult, cliente de la API solo en servidor, revalidación de la carta, shadcn y sistema visual v4, carta pública y tests con vitest. Úsala al diseñar, implementar o validar cualquier cambio de interfaz.
---

# Frontend de Cartela

`CLAUDE.md` da la visión general (sección «UI» y reglas); aquí está cómo se trabaja en `apps/web`. Antes de escribir algo nuevo, abre el equivalente que ya existe y cópiale la forma: `app/panel/visitas`, `lib/visits/` y `components/visits/` son un ejemplo completo; `app/panel/qr/actions.ts`, una server action modelo.

## Next.js 16: no te fíes de lo que recuerdas

Esta versión tiene cambios incompatibles con lo que hay en tu entrenamiento. Antes de tocar rutas, caché, `proxy.ts`, metadatos o `next.config.ts`, lee la guía en `node_modules/next/dist/docs/` (desde `apps/web/`). Lo que usa el proyecto:

- `src/proxy.ts` en lugar de `middleware.ts` (comprobación optimista de la cookie y reescritura del idioma en `/c/*`).
- `cacheComponents: true`: la carta pública usa `'use cache'` + `cacheTag(menu:<business_id>, menu-slug:<slug>)` sin cookies (`lib/menu/`).
- Rutas que leen la sesión: `export const instant = false`.
- `next typegen` forma parte de `pnpm typecheck`.

## Dónde va cada cosa

| Qué | Dónde | Regla |
|---|---|---|
| Páginas | `src/app/…/page.tsx` | Server components. Cargan datos y montan componentes; la lógica no va aquí. |
| Server actions | `actions.ts` junto a la ruta (`"use server"`) | Devuelven `ActionResult<T>` de `lib/actions.ts`; nunca lanzan al cliente salvo `redirect()`/`notFound()`. |
| Datos de la API | `src/lib/<dominio>/data.ts` o `api.ts` | Con `apiFetch` de `lib/api/server.ts` (`server-only`: añade `X-Internal-Key` y el `Bearer` de la cookie). El navegador nunca llama a la API directamente. |
| Lógica de vista | `src/lib/<dominio>/view-model.ts`, `format.ts` | Funciones puras que convierten datos de la API en lo que pinta la página. Aquí van los tests. |
| Componentes | `src/components/<dominio>/` | Propios del dominio. Comunes en `common/`, `forms/`, `brand/`, `flags/`. |
| shadcn | `src/components/ui/` | **Solo** componentes de shadcn reestilizados. Para añadir uno: `pnpm dlx shadcn@latest add <componente>` desde `apps/web` y ajústalo como dice `CLAUDE.md` (import de `cn` desde `@/lib/utils`, tokens, alturas). El implementer no puede ejecutar `pnpm dlx`: si hace falta uno nuevo, cópialo a mano desde el registro de shadcn o devuelve `block` y explícalo. |
| Carta pública | `src/components/public-menu/` (`shared/` y `templates/<id>/`) | Server components sin Radix. Lee el README de la plantilla y `design/plantillas-carta.md`. Rápida: menos de 2 s en 4G. |
| Errores | `src/lib/errors.ts` | Traducción única de los `code` de la API a castellano (`ERROR_MESSAGES`, `mapApiError`, `mapFieldErrors`, `messageForCode`). Código nuevo de la API = entrada nueva aquí. |

## Server actions

Modelo (ver `app/panel/qr/actions.ts`):

1. Valida lo que llega en el `FormData` (`isUuid` de `@cartela/shared/common`, `formString` de `lib/actions.ts`).
2. Comprueba pertenencia y permiso con `getMembershipFor(businessId, { permission })` de `lib/auth/session.ts`. La API lo vuelve a comprobar; esto es para dar un error claro.
3. Llama a la API (función de `lib/<dominio>/api.ts`).
4. Si la mutación cambia la carta o el negocio (categorías, platos, alérgenos, fotos, agotados, nombre, logo, plantilla, colores, idiomas, slug): **`revalidateMenu(businessId)`** de `lib/menu/revalidate.ts` (con `{ slugs }` si cambia el slug). Si solo cambia lo que ve el panel: `revalidatePath(...)`.
5. Errores: `isApiError(error)` → `mapApiError` y `mapFieldErrors`; nunca el `message` de la API.

Formularios: `FormData` + `useActionState` con `initialFormState`. Avisos con `toast()` de `sonner`; lo reversible, con «Deshacer». Prohibido mutar desde el cliente.

## Sesión y panel

- `requireCurrentBusiness()`, `requireAdmin()`, `getMembershipFor()` en `lib/auth/session.ts`.
- Shell del panel en `app/panel/_components/` (barra lateral ≥ 1280 px, raíl 768–1279 px, tab bar < 768 px). Una sección nueva se añade a la navegación en `app/panel/_components/nav-items.ts` y, si no está lista, con `ComingSoonBadge` y página «Próximamente».
- `PageHeader`, `StatusAlert`, `EmptyState` y el resto de `components/common/` antes de crear algo parecido.

## Sistema visual (resumen; la fuente es `design/sistema-visual.md`)

Solo tema claro (salvo la carta de Noche); tokens de `src/app/globals.css` y nada de hex sueltos; botones y campos de 48 px (`h-12`), nunca menos de 44 px en móvil; Hanken Grotesk (`font-sans`) y Bricolage Grotesque (`font-display`); textos en castellano, también `aria-label` y `sr-only`; contraste WCAG AA y foco visible.

## Tests

- Vitest en entorno `node` (`src/**/*.test.ts(x)`, alias `@` → `src`). No hay DOM: se testea la lógica (view-models, formato, validación, `data.ts`, route handlers y server actions), no el render.
- Módulos de servidor: `vi.mock("server-only", () => ({}))` y `vi.mock("@/lib/api/server", …)` con `vi.hoisted` (ver `lib/visits/data.test.ts`). Server actions: ver `app/panel/qr/actions.test.ts`.
- Una action que muta la carta tiene un test que comprueba que llama a `revalidateMenu`.
- Los e2e (`apps/web/e2e/`, Playwright) no forman parte del gate: necesitan la web y la API arrancadas. Si tu cambio los rompe o necesita uno nuevo, dilo en `notes`.

## Comandos

```sh
pnpm --filter @cartela/web test                                     # todos los tests de la web
pnpm --filter @cartela/web exec vitest run src/lib/visits/view-model.test.ts
pnpm --filter @cartela/web typecheck && pnpm --filter @cartela/web lint
sh harness/gate.sh                                                  # el gate completo, al final
```

Mientras trabajas, pasa solo los tests de lo que tocas; el gate completo, antes de declarar `passing`. No arranques `next dev` ni `next build`: el gate no los necesita y tardan.
