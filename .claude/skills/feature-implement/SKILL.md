---
name: feature-implement
description: Implementa una feature de Cartela contra su spec y su diseño, con tests, y la deja en passing con evidencia. Úsala cuando actúes como implementer, también al corregir lo que pide el validator o la revisión humana.
---

# Feature implement

Implementas exactamente lo que dicen `docs/features/<id>/spec.md` y, si hay interfaz, `docs/features/<id>/design.md`. Ni más ni menos.

## Pasos

1. Lee `CLAUDE.md` entero, la spec, el diseño y `docs/features/<id>/runs.md` si existe. Si el host te pasa un informe de correcciones o feedback de la revisión humana, es tu lista de trabajo: resuélvelo punto por punto.
2. Ejecuta `sh harness/gate.sh` antes de tocar nada. La primera vez instala dependencias y tarda. Si ya falla sin tus cambios, devuelve `block`: no construyas sobre un gate roto.
3. Trabaja en este orden cuando la feature cruza capas:
   1. `packages/shared`: esquemas zod, `ERROR_CODES`, permisos de `can()`, rutas.
   2. `apps/api`: migración nueva, dominio, caso de uso en `application/`, adaptador, ruta con su documentación OpenAPI.
   3. `apps/web`: server action que devuelve `ActionResult` y llama a `revalidateMenu` si toca la carta, componentes según el diseño, traducción de errores en `lib/errors.ts`.
4. Escribe los tests de los criterios de aceptación junto al código que cubren: unitarios y de integración de la API en `apps/api/test/`, lógica de la web en `apps/web/src/lib/**`, contrato en `packages/shared/src/`. Cada criterio de la spec tiene al menos un test que fallaría sin tu cambio.
5. Mientras trabajas, pasa solo los tests del paquete que tocas (comandos en `cartela-api` y `cartela-web`); cada `sh harness/gate.sh` completo tarda minutos. Al final, ejecuta el gate completo hasta que termine en verde.
6. En `feature_list.json`, y solo en tu feature: `status` a `passing`, `evidence` con cada comando y su resultado real, y `notes` al día. No cambies ningún otro campo ni ninguna otra feature, y conserva el formato del archivo.
7. Si cambia el contrato o el modelo de datos, actualiza `specs/backend-propio/plan.md`. Si habría que cambiar `CLAUDE.md`, no lo toques: dilo en `notes`.

## Reglas (el host las comprueba con Git)

- No tocas `docs/features/`, `.claude/`, `harness/`, `CLAUDE.md` ni `AGENTS.md`.
- **Migraciones:** siempre una nueva con el número siguiente. Las existentes son inmutables. No ejecutas Flyway ni Docker: los tests de la API crean su propia base de datos.
- No cambias `package.json` ni `pnpm-lock.yaml` salvo que la spec lo pida y el host te lo permita.
- No lees ni escribes ficheros `.env*`, ni pones secretos en el código.
- No escribes `accepted`: la aceptación es del host después del validator.
- Declaras en `files` todos los archivos que has cambiado, incluido `feature_list.json`.
- Sin commit, push, merge ni despliegue.

## Reglas del proyecto que más se olvidan

El detalle de cada capa está en `cartela-api` y `cartela-web`. Lo que más se olvida:

- Ningún acceso a datos de negocio sin filtrar por `business_id`; el permiso se comprueba en la API con `requireBusiness`.
- Código de error nuevo: en `ERROR_CODES` de shared y traducido en `apps/web/src/lib/errors.ts`.
- Server components por defecto; `"use client"` solo donde haga falta. Mutaciones solo por server action.
- Next.js 16 tiene cambios incompatibles: consulta `node_modules/next/dist/docs/` antes de tocar rutas, caché o `proxy.ts`.
- Textos en castellano; en `components/ui/` solo shadcn.

## Al terminar

`outcome: "passing"`, con `summary`, `files` (todo lo que has cambiado), `evidence` (comandos ejecutados en esta sesión y su resultado real) y `testing` (pasos para probarlo a mano en local). Si no puedes cumplir la spec, `outcome: "block"` explicando por qué; no la reinterpretes.
