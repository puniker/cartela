---
name: feature-flow
description: Flujo de una feature de Cartela con el harness, de la idea a la integración. Úsala para saber qué rol va después, qué puede tocar cada uno, dónde va cada documento y cuándo decide una persona.
---

# Feature flow

Una feature de Cartela pasa por cinco roles independientes. Cada rol trabaja en una sesión nueva de Claude Code: no comparte memoria con los demás, solo lo que queda escrito en el repositorio. El orden, las comprobaciones y los commits no los decide ningún rol: los decide el host (`harness/`, `pnpm harness …`).

```
idea ──▶ clarifier ⇄ persona ──▶ commit de la spec en la base
                                        │
              rama feat/<id> en un worktree
designer ⇄ persona ──▶ implementer ──▶ validator ──▶ gate del host ──▶ commit ──▶ persona: merge o cambios
                            ▲               │
                            └── revise ─────┘   (máximo 3)
```

## Documentos de una feature

Todo vive en `docs/features/<id>/`:

| Archivo | Lo produce | Lo escribe en disco |
|---|---|---|
| `idea.md` | idea | host |
| `clarifications.md` | preguntas del clarifier y respuestas de la persona | host |
| `spec.md` | clarifier | host |
| `design.md` | designer (solo si `ui: true`) | host |
| `runs.md` | registro de cada ronda | host |

El código, los tests y las migraciones los escribe el implementer. `feature_list.json` lo gestiona el host; el implementer solo toca `status`, `evidence` y `notes` de su feature.

## Estados en `feature_list.json`

| Estado | Quién lo pone | Significa |
|---|---|---|
| `idea` | host | Idea aprobada, sin spec. |
| `specified` | host | Spec aprobada y commiteada: lista para `run`. |
| `in_progress` | host | Hay una rama con trabajo en curso. |
| `passing` | implementer | Implementada, con el gate en verde y evidencia. |
| `accepted` | **solo el host** | Aceptada por el validator y con el gate del host en verde. Es el único estado que desbloquea a las que dependen de ella, y solo cuenta cuando está integrada en la base. |
| `blocked` | cualquier rol | No se puede seguir; el motivo va en `notes`. |

## Qué puede hacer cada rol

| Rol | Skill | Puede | No puede |
|---|---|---|---|
| idea | `feature-idea` | Leer el repositorio. | Escribir nada: devuelve `idea.md` en la salida. |
| clarifier | `feature-clarify` | Leer el repositorio y preguntar a la persona (a través del host). | Escribir nada: devuelve `spec.md`. |
| designer | `feature-design` | Leer el repositorio. | Escribir nada: devuelve `design.md`. |
| implementer | `feature-implement` | Editar código, tests y migraciones nuevas; ejecutar el gate y los tests. | Tocar `docs/features/`, `.claude/`, `harness/`, `CLAUDE.md`, `AGENTS.md`, ficheros `.env*`, migraciones existentes o dependencias; hacer commit, push o merge; Docker o Flyway. |
| validator | `feature-validate` | Leer y ejecutar comprobaciones. | Modificar ningún archivo, ni para un arreglo de una línea. |

El host lo comprueba con Git después de cada turno. Si un rol toca lo que no debe, el host para y no hay commit, diga el rol lo que diga.

## Cuándo decide una persona

1. Aprueba la idea (o pide cambios).
2. Responde las preguntas del clarifier y aprueba la spec.
3. Aprueba el diseño, si la feature tiene interfaz.
4. Revisa la rama aceptada e integra (`pnpm harness merge <id>`) o pide cambios (`pnpm harness changes <id> "…"`).

Si el feedback cambia lo que la feature debe hacer, se vuelve a la spec (`--from spec`): solo el clarifier la reescribe.

## Skills de dominio

`cartela-api` (backend y contrato) y `cartela-web` (frontend) recogen cómo está hecho el código de cada capa. Las precargan el implementer y el validator; el clarifier, la de API; el designer, la de web.

## Reglas para todos los roles

- `CLAUDE.md` manda: sus reglas no negociables valen en cada rol.
- Una feature pequeña: una migración, una ruta y una pantalla como mucho. Si no cabe, se parte en varias con `depends_on`.
- Si algo no encaja con estas reglas, el rol se detiene y devuelve `block` con el motivo. No improvisa.
- Cada rol termina con la salida estructurada que le pide el host.

## Fuera del harness

Las mismas skills sirven en una sesión interactiva de Claude Code (por ejemplo, «usa el agente clarifier para la feature X»). Ahí nadie comprueba las reglas por código: dependen de que el modelo siga la skill. Para trabajo que se va a integrar, usa el harness.
