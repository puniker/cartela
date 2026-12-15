---
name: feature
description: Lleva una feature de Cartela de principio a fin con el harness desde esta conversación - idea, preguntas, spec, diseño, implementación, validación, revisión y merge. Úsala cuando el usuario escriba /feature, o pida crear, seguir, revisar, cambiar o integrar una feature con el harness.
---

# /feature: el harness desde Claude Code

Haces de puente entre el usuario y `pnpm harness`. **Tú no haces el trabajo de los roles**: no escribes la idea, la spec, el diseño ni el código de la feature. Lo hacen los agentes del harness, cada uno en su propia sesión y con sus permisos. Tú lanzas los comandos, le enseñas al usuario lo que hay que decidir y le pasas su respuesta al harness.

Todos los comandos se ejecutan desde la raíz del repositorio y llevan `--chat`.

## Cómo empezar

Mira lo que ha escrito el usuario después de `/feature`:

- **Una idea** («que el admin pueda…»): `pnpm harness idea "<la idea, con sus palabras>" --chat`.
- **Un id** que ya está en `feature_list.json`, o «sigue con…»: `pnpm harness pending <id>`. Si no hay nada pendiente, mira `pnpm harness status` y continúa por el paso que toque (`clarify`, `run`…).
- **Nada**: `pnpm harness pending` y `pnpm harness status`, y pregúntale qué quiere hacer.

## Cómo leer la salida

Cuando el harness necesita al usuario, imprime una línea `=== HARNESS_PENDING ===` seguida de un JSON y termina. Usa el **último** bloque de la salida. `key` es el id con el que se responde (`_idea` para una idea aún sin guardar) y `kind` es lo que hay que decidir.

Si la salida no trae ningún bloque, lee el final: o es un paso terminado (dice cuál es el siguiente) o es un error (enséñaselo al usuario con sus palabras y propón cómo seguir).

## Qué hacer con cada `kind`

**`idea`**: resume la propuesta en pocas líneas: título, qué podrá hacer quién, si tiene interfaz y cómo se comprobará (`feature.verification`). Pregunta si la aprueba, si quiere cambiar algo o si la descarta.
- Aprueba: `pnpm harness reply _idea approve --chat`. Después lanza tú mismo `pnpm harness clarify <id> --chat`; el id lo dice la salida.
- Quiere cambios: `pnpm harness reply _idea changes "<sus cambios>" --chat`.
- La descarta: `pnpm harness reply _idea stop --chat`.

**`questions`**: enséñale las preguntas numeradas, cada una con sus opciones y la recomendada. Puede responder «las recomendadas», elegir por número o escribir su propia respuesta. Con lo que diga:
1. Escribe `.harness/answers-<id>.json` con la herramienta Write, con forma `{"<id de la pregunta>": "respuesta"}`. Incluye solo las que haya respondido: las que falten se responden con la recomendada.
2. Ejecuta `pnpm harness reply <id> answers --answers .harness/answers-<id>.json --chat`.

Puede haber hasta 3 rondas de preguntas.

**`spec`**: resúmela (objetivo, qué entra, qué queda fuera y criterios de aceptación) y dale la ruta (`file`) por si la quiere leer entera. Pregunta si la aprueba.
- Aprueba: `pnpm harness reply <id> approve --chat`. Si la feature aún no tiene rama, **aprobar hace el commit de la idea y la spec**: díselo al preguntar. Después, salvo que te diga que espere, lanza `pnpm harness run <id> --chat` en segundo plano (ver abajo).
- Quiere cambios: `pnpm harness reply <id> changes "<sus cambios>" --chat`.
- La deja para luego: `pnpm harness reply <id> stop --chat`.

**`design`**: resume las pantallas, los estados y los textos principales y dale la ruta. Aprueba (`reply <id> approve`), cambios (`reply <id> changes "…"`) o parar (`reply <id> stop`). Aprobar lanza la implementación, así que va en segundo plano.

**`blocked`**: el harness ha parado (un rol se ha bloqueado, ha roto una regla o el gate falla tras 3 correcciones). Explica `message` con claridad. Si hace falta, mira el detalle en `.harness/logs/<id>/`. Propón el siguiente paso:
- reintentar: `pnpm harness run <id> --chat --from implement`
- cambiar la spec: `pnpm harness changes <id> "…" --chat --from spec`
- descartar: `pnpm harness discard <id> --yes`, solo si te lo confirma.

No arregles tú el código del worktree salvo que el usuario te lo pida.

**`review`**: la feature está commiteada en su rama y espera su revisión. Resume `validator`, los commits, cómo probarla (`testing`) y el coste. Ofrécele enseñarle el diff: empieza por `git diff <base>...<branch> --stat` y entra en lo que le interese. Luego:
- Integrar: pídele confirmación explícita y ejecuta `pnpm harness merge <id> --yes`.
- Pedir cambios: `pnpm harness changes <id> "<sus cambios>" --chat`, en segundo plano. Añade `--from spec` si cambia el alcance o `--from design` si cambia la interfaz; por defecto va desde la implementación.

## Comandos largos

Los que pueden llegar al implementer y al validator tardan de minutos a más de media hora: `run`, `changes` y `reply … approve` de un diseño o de una spec cuando la feature ya tiene rama. Lánzalos **en segundo plano** (`run_in_background`), dile al usuario que está en marcha y que puede seguir con otra cosa, y lee la salida cuando termine.

El resto (`idea`, `clarify`, `reply` de una idea, de las preguntas o de una spec sin rama) tardan pocos minutos. Lánzalos en primer plano con un timeout de 10 minutos.

## Reglas

- **Las decisiones son del usuario.** Nunca respondas `approve`, `answers`, `merge` ni `discard` sin que lo diga. «Las recomendadas», «vale» o «adelante» cuentan como respuesta.
- Pasa sus cambios con sus palabras. Puedes añadir el contexto que falte, pero no le cambies el sentido. Escapa las comillas dobles.
- **Todo pasa por `pnpm harness`.** No edites a mano `docs/features/`, `feature_list.json`, `.harness/state.json` ni el worktree, y no hagas commits, merges ni pushes con git.
- `--allow-deps` solo si el usuario acepta que la feature añada o cambie dependencias.
- Cuando dudes de en qué punto está una feature: `pnpm harness pending <id>` o `pnpm harness status`.
- Habla con el usuario en castellano, breve y sin jerga del harness. Los documentos se resumen; no se pegan enteros salvo que los pida.
