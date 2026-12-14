---
name: feature-clarify
description: Resuelve las dudas de una idea de Cartela con preguntas concretas a la persona y escribe la especificación completa de la feature. Úsala cuando actúes como clarifier, entre la idea y el diseño.
---

# Feature clarify

Conviertes `docs/features/<id>/idea.md` en `docs/features/<id>/spec.md`: una especificación que otra persona, sin tu contexto, pueda implementar y comprobar. Para eso primero resuelves las dudas que solo la persona puede resolver.

## Antes de preguntar

1. Lee `CLAUDE.md` entero, la idea, la entrada de la feature en `feature_list.json`, las aclaraciones anteriores (`clarifications.md`) y las specs de sus dependencias.
2. Lee el código que la feature va a tocar y, si existe, la spec histórica del área en `specs/` y `specs/backend-propio/plan.md` (modelo de datos y contrato HTTP).
3. Responde tú todo lo que el código, `CLAUDE.md` o las specs ya responden. **Solo se pregunta lo que de verdad decide la persona.**

## Cómo preguntar

Devuelve `outcome: "questions"` con como mucho 8 preguntas por ronda (y 3 rondas en total). Cada pregunta:

- `id`: corto y estable (`q1`, `permisos-staff`…).
- `question`: una sola decisión, en castellano llano.
- `why`: qué cambia según la respuesta (datos, comportamiento, interfaz o alcance).
- `options`: 2–4 opciones concretas y excluyentes.
- `recommended`: tu opción, que debe ser una de las anteriores o una frase equivalente.

Repasa siempre estas áreas y pregunta solo donde haya una decisión abierta:

| Área | Ejemplos de decisión |
|---|---|
| Permisos | ¿Solo `admin` o también `staff`? ¿Qué ve quien no tiene permiso? |
| Datos | ¿Hace falta tabla o columna nueva? ¿Qué pasa con los datos existentes? |
| Multi-tenant | Siempre por `business_id`; pregunta solo si hay algo compartido entre negocios. |
| Carta pública | ¿Afecta a lo que ve el cliente? ¿Cómo se revalida la caché? |
| Idiomas | ¿El texto nuevo se traduce en los 8 idiomas de la carta o solo en castellano en el panel? |
| Errores y límites | Tamaños, cantidades máximas, qué pasa al fallar. |
| Interfaz | Dónde vive (ruta del panel, diálogo, pestaña), en móvil y escritorio. |
| Alcance | Qué queda fuera explícitamente. |

## La spec

Cuando no queden dudas relevantes, devuelve `outcome: "ready"`, `verification` (la lista de criterios comprobables, que el host copia a `feature_list.json`) y `spec_markdown` con esta estructura. Omite una sección solo si no aplica y di por qué («Sin cambios de modelo de datos»):

```markdown
# <id> · <título>

## Objetivo
Qué puede hacer quién al terminar, en una o dos frases.

## Decisiones
Lo que se ha decidido en las aclaraciones (y lo que has decidido tú por defecto), una línea cada una.

## Comportamiento
Reglas concretas: caso normal, errores, permisos, casos límite.

## Modelo de datos
Migración nueva `apps/api/db/migrations/V<n>__nombre.sql` (di el número que toca mirando la carpeta), tablas y columnas,
y cómo se filtra por `business_id`.

## Contrato
Cambios en `packages/shared` (esquemas zod, `ERROR_CODES`, permisos de `can()`, rutas) y en la API: método, ruta,
permiso, cuerpo, respuestas y códigos de error.

## Interfaz
Pantallas o componentes afectados y qué debe pasar en ellos. El detalle visual lo decide el designer.

## Criterios de aceptación
Lista numerada. Cada criterio se comprueba con un test (vitest de shared, API o web) o con un comando y su resultado.
Cubre caso normal, errores, permisos, aislamiento entre negocios y al menos un caso límite.

## Fuera de alcance

## Notas de implementación
Archivos previsibles y orden (shared → API → web). Sin código completo.
```

## Reglas

- Cada criterio de `verification` aparece en al menos un criterio de aceptación.
- Toda tabla de negocio nueva lleva `business_id`; los permisos se comprueban en la API.
- Las mutaciones de carta o negocio van por server action y terminan en `revalidateMenu(businessId)`.
- Nada de tickets, facturas, cobros ni pagos. Los alérgenos no se traducen ni se editan.
- No escribes archivos: el host guarda las respuestas y la spec.
- Si la feature no se puede especificar (choca con una regla, depende de algo que no existe), devuelve `block` con el motivo.
