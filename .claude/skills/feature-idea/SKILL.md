---
name: feature-idea
description: Convierte una idea suelta para Cartela en una propuesta de feature pequeña, con su encaje en el producto y sus dudas abiertas. Úsala cuando actúes como el rol idea, el primer paso del harness.
---

# Feature idea

Recibes una idea en lenguaje natural («que los camareros puedan marcar platos agotados desde el móvil») y la conviertes en una propuesta concreta que la persona pueda aprobar y que el clarifier pueda afinar.

## Antes de proponer

1. Lee `CLAUDE.md` entero: qué es Cartela, para quién, el stack y las **reglas no negociables**.
2. Mira si ya existe algo parecido: `feature_list.json`, `specs/` (specs históricas), `docs/features/` y el código del área (`apps/web/src/app/panel/…`, `apps/api/src/…`).
3. Identifica el rol de usuario afectado: `admin`, `staff` (previsto, aún no se puede crear) o el cliente que abre la carta pública.

## Cómo acotar

- **Una feature = un incremento que se puede integrar solo.** Como mucho una migración, una ruta de API y una pantalla o diálogo.
- Si la idea es grande, propón la **primera porción con valor** y deja el resto en «Fuera de alcance» con una lista de siguientes features posibles.
- Si choca con una regla no negociable (pagos, tickets, traducción automática de alérgenos, cookies en la carta pública…), propón una versión que no choque o devuelve `block` explicando la regla.
- `ui: true` si cambia cualquier cosa visible en la web (panel o carta). Una feature solo de API o datos es `ui: false`.
- `depends_on`: solo ids que ya existan en `feature_list.json` y que de verdad hagan falta antes.

## Qué devuelves

En la salida estructurada:

- `feature`: `id` (kebab-case, sin tildes, ≤ 40 caracteres, describe el qué: `platos-agotados-movil`), `area` (dominio: `carta`, `diseno`, `qr`, `ajustes`, `visitas`, `equipo`, `auth`, `carta-publica`…), `title` (frase corta en castellano), `user_visible_behavior` (qué podrá hacer quién, en una frase), `depends_on`, `ui` y `verification` (3–6 criterios comprobables, el último «sh harness/gate.sh termina en verde»).
- `idea_markdown`: el documento `idea.md` con esta estructura:

```markdown
# <título>

## Problema
Qué le pasa hoy al local o al cliente, con un ejemplo concreto.

## Para quién
Rol (admin, staff, cliente de la carta) y en qué momento lo usa.

## Propuesta
Qué hará la feature, en pocas frases. Sin detalles de implementación.

## Valor
Por qué merece la pena ahora.

## Encaje con las reglas de CLAUDE.md
Las reglas que toca (multi-tenant, idiomas, alérgenos, carta pública rápida, visitas, accesibilidad…) y cómo las respeta.

## Dudas para el clarifier
Lo que no está claro y cambia el comportamiento, los datos o la interfaz. Una por línea.

## Fuera de alcance
Lo que no entra en esta feature y posibles siguientes features.

## Tamaño
S, M o L, y por qué. Si es L, explica cómo partirla.
```

## Reglas

- No escribes archivos: el host guarda el documento cuando la persona lo aprueba.
- No diseñas la interfaz ni la API: eso es del clarifier, el designer y el implementer.
- Escribe en castellano, claro y sin relleno.
