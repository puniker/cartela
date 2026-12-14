---
name: cartela-api
description: Convenciones del backend de Cartela (apps/api y packages/shared) - arquitectura hexagonal con Fastify, Kysely y SQLite, tenant por business_id, permisos, errores del contrato, migraciones Flyway, OpenAPI y tests. Úsala al especificar, implementar o validar cualquier cambio de API, datos o contrato.
---

# Backend de Cartela

`CLAUDE.md` da la visión general; aquí está cómo se trabaja en el código. Antes de escribir algo nuevo, abre el equivalente que ya existe y cópiale la forma: `visits` es un buen ejemplo completo (contrato, migración, repositorio, caso de uso, ruta y tests).

## Dónde va cada cosa

| Capa | Ruta | Qué contiene | Regla |
|---|---|---|---|
| Contrato | `packages/shared/src/` | Esquemas zod (`schemas/`), `ERROR_CODES` y `ERROR_HTTP_STATUS` (`errors.ts`), permisos y `can()` (`roles.ts`), rutas (`api-routes.ts`: `API_ROUTE_PATTERNS` para Fastify y `apiRoutes` para la web). | Es el contrato entre web y API: todo lo que cruza la frontera se define aquí primero. Sin build. Los subpaths de constantes (`@cartela/shared/errors`, `/roles`…) no importan zod: la web cliente solo importa esos o `import type`. Si añades un subpath, regístralo en `exports` de su `package.json`. |
| Dominio | `apps/api/src/domain/` | Entidades, value objects, `DomainError`, `AuthorizationPolicy`, reglas puras (`visits.ts`, `slug-policy.ts`…). | Sin dependencias de Fastify ni de SQLite. Funciones puras, fáciles de testear. |
| Puertos | `apps/api/src/application/ports/` | Interfaces: repositorios (`repositories.ts`), `UnitOfWork`, reloj, almacenamiento, email… | Todo método sobre datos de un negocio recibe `businessId` como **primer argumento**. |
| Casos de uso | `apps/api/src/application/use-cases/<dominio>/` | Una función por operación: `(ctx: AppContext, tenant: TenantContext, …args)`. | Se exportan en el `index.ts` del dominio y se registran en `use-cases/index.ts` (`bindAll`). Sin Fastify ni SQL. |
| Adaptadores | `apps/api/src/infrastructure/` | `sqlite/repositories/<dominio>.ts` (Kysely), `sqlite/schema.ts` (tipos de tablas), storage, email, oauth, `web/` (webhook de revalidación). | Implementan los puertos. Se componen en `src/container.ts`. |
| HTTP | `apps/api/src/http/routes/<dominio>.ts` | `register<Dominio>Routes(app, useCases)` con `app.withTypeProvider<ZodTypeProvider>()`. | Se registran en `http/app.ts`. Cada ruta lleva su `schema` OpenAPI completo. |
| Migraciones | `apps/api/db/migrations/V<n>__nombre.sql` | Fuente de verdad del esquema (Flyway). | Inmutables una vez commiteadas. La nueva usa el número siguiente al **mayor existente**, sin repetir ninguno. Cabecera de comentario con la spec y qué hace. |

## Multi-tenant y permisos (no negociable)

- Rutas de negocio: `preValidation: [app.authenticate]`, `preHandler: [app.requireBusiness("<permiso>")]`, parámetro `:businessId` validado con `businessIdParamsSchema`. En el handler, `tenantOf(request)` da el `TenantContext`.
- En el caso de uso, `AuthorizationPolicy.assert(tenant.role, "<permiso>")` aunque la ruta ya lo exija: la política vive en el dominio.
- Permiso nuevo: en `packages/shared/src/roles.ts` (tipo `Permission` y matriz de `can()`) y su test en `roles.test.ts`.
- Repositorios: **nunca** un `where("id", "=", …)` sin `where("business_id", "=", businessId)`. Un recurso de otro negocio responde igual que uno inexistente (no se revela que existe).
- Escrituras dentro de `ctx.uow.run(async (repos) => { … })`, que es una transacción. Los efectos externos (emails, revalidar la carta con `ctx.publicMenuCache`) van después del commit.

## Errores

- Lanza `new DomainError("<codigo>", "mensaje para logs", { fieldErrors })`. El error handler lo convierte en `{ error: { code, message, field_errors? } }` con el estado de `ERROR_HTTP_STATUS`.
- Código nuevo: en `ERROR_CODES` y `ERROR_HTTP_STATUS` de `packages/shared/src/errors.ts`, en la documentación de errores de la ruta (`errorResponses(…, ["<codigo>"])` de `http/openapi/errors.ts`) y su traducción en `apps/web/src/lib/errors.ts` (`ERROR_MESSAGES`). Sin traducción, la web muestra un error genérico.
- La validación zod de Fastify ya devuelve `validation_failed` con `field_errors`; no la repitas a mano.

## Rutas y OpenAPI

- Cada ruta declara `tags`, `summary`, `description` (en castellano, con permisos, casos límite y efectos), `security` (`SECURITY.session` o `SECURITY.internal`), `params`/`querystring`/`body` y `response` con todos los códigos: `...errorResponses(TENANT_ERRORS | INTERNAL_ERRORS, [extras])` más la respuesta de éxito (esquemas en `http/openapi/schemas.ts`).
- `test/integration/openapi.test.ts` comprueba el documento y los tests activan `validateResponses`: una respuesta que no cuadra con su esquema hace fallar los tests.
- Si cambia el contrato o el modelo de datos, actualiza `specs/backend-propio/plan.md`.

## Datos

- SQLite con Kysely. Al añadir tabla o columna, actualiza también los tipos de `infrastructure/sqlite/schema.ts` (`DatabaseSchema`).
- Booleanos 0/1, fechas ISO-8601 en UTC, JSON en `TEXT`, ids UUID generados por `ctx.ids`. La hora "ahora" sale de `ctx.clock.now()` (los tests la controlan).
- SQLite no cambia un `DEFAULT` ni quita columnas sin reconstruir la tabla: evita esos cambios o explícalo en la spec.

## Tests

- **Integración** (`apps/api/test/integration/<dominio>.test.ts`): `createTestApp()` de `test/helpers/test-app.ts` levanta la API entera con una SQLite temporal y todas las migraciones aplicadas, reloj de test (`t.clock.set(…)`), emails y revalidaciones en memoria. Helpers: `registerUser`, `createBusiness`, `insertStaffMember`, `createCategory`, `createDish`, `call(t, método, ruta, { token, body })`, `errorCode(response)`.
- Cubre siempre: caso normal, permisos (admin, staff, usuario de otro negocio), **aislamiento entre negocios** (si toca datos de negocio, añade el caso a `tenant-isolation.test.ts`) y errores con su `code`.
- **Migración nueva**: test `migration-v<n>.test.ts` que aplica las anteriores con datos (`applyMigrations(sqlite, { upTo })`), aplica la nueva (`applyMigration`) y comprueba que los datos existentes sobreviven. El helper solo es para tests; en desarrollo y producción migra Flyway.
- **Unitarios** (`apps/api/test/unit/`): reglas de dominio puras y casos de uso con dobles de `test/helpers/fakes.ts`.
- Contrato: tests junto al archivo en `packages/shared/src/*.test.ts`.

## Comandos

```sh
pnpm --filter @cartela/api test                              # todos los tests de la API
pnpm --filter @cartela/api exec vitest run test/integration/visits.test.ts
pnpm --filter @cartela/shared test
pnpm --filter @cartela/api typecheck && pnpm --filter @cartela/api lint
sh harness/gate.sh                                            # el gate completo, al final
```

Mientras trabajas, pasa solo los tests de lo que tocas; el gate completo, antes de declarar `passing`. Nunca `db:migrate`, Docker ni Flyway: los tests crean su propia base de datos.
