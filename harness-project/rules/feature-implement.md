### Orden de trabajo cuando la feature cruza capas

1. `packages/shared`: esquemas zod, `ERROR_CODES`, permisos de `can()`, rutas.
2. `apps/api`: migración nueva, dominio, caso de uso en `application/`, adaptador, ruta con su documentación OpenAPI.
3. `apps/web`: server action que devuelve `ActionResult` y llama a `revalidateMenu` si toca la carta, componentes según el diseño, traducción de errores en `lib/errors.ts`.

### Tests

Unitarios y de integración de la API en `apps/api/test/`, lógica de la web en `apps/web/src/lib/**`, contrato en `packages/shared/src/`. Comandos por paquete en `cartela-api` y `cartela-web`.

### Lo que más se olvida

- **Migraciones:** siempre una nueva con el número siguiente. Las existentes son inmutables. No ejecutas Flyway ni Docker.
- Ningún acceso a datos de negocio sin filtrar por `business_id`; el permiso se comprueba en la API con `requireBusiness`.
- Código de error nuevo: en `ERROR_CODES` de shared y traducido en `apps/web/src/lib/errors.ts`.
- Server components por defecto; `"use client"` solo donde haga falta. Mutaciones solo por server action.
- Next.js 16 tiene cambios incompatibles: consulta `node_modules/next/dist/docs/` antes de tocar rutas, caché o `proxy.ts`.
- Textos en castellano; en `components/ui/` solo shadcn.
- Si cambia el contrato o el modelo de datos, actualiza `specs/backend-propio/plan.md`.
