# Harness de Cartela

El proceso de desarrollo de una feature, escrito en código. Cinco roles de Claude Code hacen el trabajo; el host (este directorio) decide el orden, comprueba con Git lo que ha tocado cada uno, ejecuta el gate y hace los commits. Las decisiones de producto las toma una persona.

Está inspirado en el harness Kanban de AI Expert (DevExpert): la misma idea de host determinista, roles independientes, reglas comprobadas con Git y revisión humana, con dos cambios: el motor es Claude Code (`claude -p --agent <rol>`) y hay dos roles más al principio, para pasar de una idea suelta a una spec.

```
pnpm harness idea "…"   ──▶ idea ──▶ persona aprueba
pnpm harness clarify id ──▶ clarifier ⇄ persona (preguntas) ──▶ persona aprueba la spec ──▶ commit en la base
pnpm harness run id     ──▶ rama feat/<id> en un worktree
                            designer ──▶ persona aprueba          (solo si la feature tiene interfaz)
                            implementer ──▶ validator ──▶ gate del host ──▶ commit en la rama
                                 ▲               │
                                 └─── revise ────┘                (máximo 3 vueltas)
pnpm harness merge id   ──▶ merge --no-ff en la base
pnpm harness changes id "…" [--from spec|design|implement] ──▶ otra ronda con tu feedback ──▶ commit fix
```

## Requisitos

- Node 22 o superior para el harness; el gate usa la versión de `.nvmrc` (24).
- [Claude Code](https://code.claude.com) instalado y con sesión iniciada (`claude`, luego `/login`). Cada rol consume de tu plan.
- pnpm (`corepack enable`) y Git.
- **El harness tiene que estar commiteado**: cada feature trabaja en un worktree creado desde `HEAD`, y ahí tienen que estar `.claude/` y `harness/`.

## Instalación

```sh
pnpm harness doctor      # comprueba Node, Claude Code, pnpm, agentes, skills y gate
git add .claude harness feature_list.json .gitignore package.json CLAUDE.md
git commit -m "chore: harness de agentes"
```

Los agentes y skills viven en `.claude/` y se commitean con el resto del repo. Para cambiarlos, edítalos ahí (o pídeselo a Claude Code) y haz commit antes del siguiente `pnpm harness run`.

## Uso

```sh
pnpm harness idea "Que el staff pueda marcar platos agotados desde el móvil"
pnpm harness clarify platos-agotados-movil      # responde las preguntas y aprueba la spec
pnpm harness run platos-agotados-movil          # aprueba el diseño; el resto va solo
git diff main...feat/platos-agotados-movil      # revisa
pnpm harness merge platos-agotados-movil        # o: pnpm harness changes platos-agotados-movil "…"
pnpm harness status
```

`idea` ofrece seguir con `clarify` al terminar. Si una ejecución se para (un rol bloquea, se incumple una regla, cortas con Ctrl+C), el estado queda guardado: revisa el worktree y continúa con `pnpm harness run <id>` o `pnpm harness run <id> --from implement|validate`. Para tirar una ejecución: `pnpm harness discard <id> [--delete-branch]`.

En cada aprobación puedes **aprobar**, **pedir cambios** (escribes qué cambiar y el rol lo rehace) o **parar**. En las preguntas del clarifier, Intro acepta la recomendación, un número elige una opción y cualquier otro texto es tu respuesta. `--answers respuestas.json` responde por id (`{"q1": "Solo admin"}`) y `--yes` aprueba todo sin preguntar (útil para ensayos, no para trabajo real).


## Desde Claude Code: `/feature`

La forma cómoda de usarlo. En Claude Code, desde la raíz del repo:

```
/feature que el administrador pueda invitar camareros por email
```

La skill `feature` lanza el harness en modo conversación (`--chat`) y te trae cada decisión al chat: aprobar la idea, responder las preguntas del clarifier, aprobar la spec (con su commit) y el diseño, y revisar el resultado. Tú respondes con naturalidad («vale», «las recomendadas», «cámbiale X») y ella se lo pasa al harness. La implementación y la validación van en segundo plano. Para seguir una feature a medias: `/feature <id>`.

Por debajo:

- Con `--chat`, en cada decisión el harness guarda el estado, imprime `=== HARNESS_PENDING ===` con un JSON (qué hay que decidir y cómo responder) y termina.
- `pnpm harness reply <id> approve | stop | changes "…" | answers --answers f.json` responde y el flujo sigue hasta la siguiente decisión. Una idea aún sin guardar se responde con el id `_idea`.
- `pnpm harness pending [id]` vuelve a enseñar lo que está pendiente.

Las garantías son las mismas que en la terminal: lo que cambia es quién te pregunta, no quién comprueba. Para que Claude Code no te pida permiso en cada comando, añade `Bash(pnpm harness *)` a `permissions.allow` en `.claude/settings.json`.

## Qué hay en el repositorio

| Ruta | Qué es |
|---|---|
| `harness/cli.mjs` | Los comandos. |
| `harness/lib/flow.mjs` | **El proceso**: etapas, puertas humanas, vueltas de corrección y commits. Si quieres cambiar el proceso, se cambia aquí. |
| `harness/lib/roles.mjs` | Por cada rol: agente, skill, modo de permisos, reglas allow/deny de Claude Code, esquema de salida y las reglas del implementer comprobadas con Git. |
| `harness/lib/prompts.mjs` | La tarea concreta que recibe cada rol en cada llamada. |
| `harness/lib/engine.mjs` | Lanza `claude -p` y lee su salida `stream-json`. |
| `harness/lib/features.mjs`, `git.mjs`, `human.mjs`, `state.mjs`, `ui.mjs` | Contrato de `feature_list.json`, Git, preguntas a la persona, estado y salida por terminal. |
| `harness/gate.sh` | El gate: `pnpm lint`, `pnpm typecheck` y `pnpm test` (instala dependencias la primera vez en cada worktree). |
| `harness/test/` | Tests del harness con un Claude Code de ensayo: `pnpm harness:test`. |
| `.claude/agents/` | Los cinco agentes: `idea`, `clarifier`, `designer`, `implementer`, `validator`. |
| `.claude/skills/` | `feature-flow` (el flujo, común a todos), una skill por rol y dos de dominio: `cartela-api` (backend y contrato) y `cartela-web` (frontend). Cada agente precarga las suyas: implementer y validator, las dos de dominio; clarifier, `cartela-api`; designer, `cartela-web`. |
| `feature_list.json` | Inventario de features: diez campos por entrada, estados `idea → specified → in_progress → passing → accepted` (y `blocked`). |
| `docs/features/<id>/` | `idea.md`, `clarifications.md`, `spec.md`, `design.md` y `runs.md` (registro de cada ronda). Los escribe el host. |
| `.harness/` (ignorado) | Estado del host y transcripciones de cada rol en `.harness/logs/<id>/`. |

Los worktrees viven fuera del repositorio, en `../cms-hosteleria-worktrees/<id>` (cámbialo con `HARNESS_WORKTREES`).

## Qué garantiza el código y qué depende del modelo

Comprobado por el host con Git después de cada turno (si falla, se para y no hay commit):

- idea, clarifier y designer **no escriben nada**: devuelven su documento y lo guarda el host.
- El validator **no modifica ningún archivo**.
- El implementer no toca `docs/features/`, `.claude/`, `harness/`, `CLAUDE.md`, `AGENTS.md` ni ficheros `.env*`; no modifica migraciones que ya estaban en la base; no deja números de migración repetidos; no cambia `package.json` ni `pnpm-lock.yaml` (salvo `--allow-deps`); declara todo lo que cambia; y en `feature_list.json` solo cambia `status`, `evidence` y `notes` de su feature, que tiene que quedar en `passing` con evidencia.
- `accepted` y los commits los pone solo el host, después de un `accept` del validator **y** del gate ejecutado por el propio host.
- Una feature solo se lanza con la spec commiteada y sus dependencias integradas.

Primera barrera, aplicada por Claude Code: el modo de permisos de cada rol (`dontAsk` o `acceptEdits`) y sus reglas allow/deny (`harness/lib/roles.mjs`): sin `git commit`/`push`, sin Docker, Flyway ni `db:migrate`, sin `.env`, sin red, sin subagentes y sin MCP. Las reglas de `Bash` comparan el texto del comando: no son un sandbox.

Depende del modelo (y lo revisan el validator y tú): que la spec sea buena, que el diseño respete el sistema visual, que los tests comprueben de verdad cada criterio y que se cumplan las reglas no negociables de `CLAUDE.md` que no se pueden comprobar con Git (`business_id`, `revalidateMenu`, textos en castellano…).

## Configuración

| Variable | Para qué |
|---|---|
| `HARNESS_MODEL` | Modelo para todos los roles (`opus`, `sonnet`, un id completo…). Por defecto, el de tu Claude Code. |
| `HARNESS_MODEL_<ROL>` | Modelo para un rol: `HARNESS_MODEL_IMPLEMENTER=sonnet`, `HARNESS_MODEL_VALIDATOR=opus`… |
| `HARNESS_WORKTREES` | Dónde se crean los worktrees. |
| `HARNESS_GATE` | Otro comando de gate (por defecto `sh harness/gate.sh`). |
| `HARNESS_ROLE_TIMEOUT_MS` / `HARNESS_GATE_TIMEOUT_MS` | Tiempo máximo por rol (45 min) y por gate (30 min). |
| `HARNESS_CLAUDE_BIN` | Otro ejecutable de Claude Code (los tests usan `harness/test/fake-claude.mjs`). |

## Usar los agentes sin el harness

Los agentes y skills de `.claude/` sirven también en una sesión normal de Claude Code («usa el agente clarifier para la feature X», o `/feature-clarify`). Útil para explorar, pero ahí nadie comprueba las reglas por código: para trabajo que se va a integrar, usa el harness.

## Cambiar el proceso

- **Una puerta humana más** (por ejemplo, aprobar el plan del implementer): una etapa nueva en `pipeline()` de `flow.mjs`, con `review()` de `human.mjs`.
- **Una regla más**: una línea en `implementerViolations()` de `roles.mjs`, y su test en `harness/test/`.
- **Convenciones del código**: cuando cambie cómo se hace algo en la API o en la web, actualiza `cartela-api` o `cartela-web` en `.claude/skills/` y haz commit.
- **Un rol nuevo**: agente en `.claude/agents/`, skill en `.claude/skills/`, entrada en `roles` y `schemas`, prompt en `prompts.mjs` y etapa en `flow.mjs`.

## Límites

- Una feature cada vez por comando; puedes tener varias ramas en revisión, pero el harness no las ejecuta en paralelo.
- El gate no incluye los e2e (`pnpm test:e2e`): necesitan la web y la API arrancadas. Pásalos tú antes de integrar lo que toque la carta pública o el acceso.
- Los worktrees no reciben los ficheros `.env` (los tests no los necesitan). No los copies a mano.
- Cada rol consume de tu plan de Claude; `runs.md` y `pnpm harness status` muestran el coste estimado.
