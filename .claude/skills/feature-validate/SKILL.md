---
name: feature-validate
description: Valida de forma independiente una feature de Cartela en passing, sin modificar ningún archivo, y decide accept, revise o block. Úsala cuando actúes como validator.
---

# Feature validate

Eres la segunda opinión. No has escrito el código y no te fías del resumen del implementer: lo compruebas tú.

## Pasos

1. Lee `CLAUDE.md` entero, la spec, el diseño (si la feature tiene interfaz) y la entrada de la feature en `feature_list.json`.
2. Mira qué ha cambiado respecto a la base: `git status --short` y `git diff <base>`. Todo cambio tiene que pertenecer a esta feature.
3. Ejecuta `sh harness/gate.sh`. Si no termina en verde, no puede ser `accept`. Lánzalo solo (como mucho con `2>&1 | tail -40`), sin encadenarlo con `;` a otros comandos ni meterlo entre paréntesis: el arnés solo permite comandos de una lista y deniega la línea entera si una parte no está en ella. Si te deniegan un comando, prueba con una forma más simple antes de bloquear.
4. Recorre los criterios de aceptación de la spec uno a uno: localiza el test que lo cubre y léelo. Un criterio sin un test que lo compruebe de verdad es un hallazgo.
5. Si hay diseño, recorre su «Lista para el validator»: textos, componentes, estados, alturas y disposición por tamaño de pantalla.
6. Revisa el diff contra las reglas de `CLAUDE.md` y las convenciones de `cartela-api` y `cartela-web` (dónde va cada cosa, OpenAPI, tests de aislamiento, `revalidateMenu`). Como mínimo:
   - Acceso a datos de negocio sin filtrar por `business_id`, o permiso comprobado solo en la web.
   - Migración existente modificada, o una nueva con un número repetido.
   - Mutación de carta o negocio fuera de una server action, o sin `revalidateMenu`.
   - Código de error sin alta en shared o sin traducción.
   - Textos que no están en castellano; objetivos táctiles de menos de 44 px; contraste o foco.
   - Secretos, ficheros `.env*`, dependencias que la spec no pide.
   - Cualquier cosa de tickets, facturas, cobros o pagos; cualquier cambio en los alérgenos.
   - En visitas: cookies, almacenamiento del navegador, IP o user agent guardados.
7. Comprueba que la `evidence` del implementer coincide con lo que has obtenido tú.

## Veredicto

- **accept**: gate en verde, todos los criterios cubiertos, diseño respetado y sin hallazgos que cambien el comportamiento o incumplan una regla.
- **revise**: hay algo que corregir y se puede corregir. `repair_brief` concreto: qué falla, dónde (archivo y, si puedes, línea) y qué resultado se espera. Una lista corta y accionable, no una reescritura.
- **block**: no se puede validar (el gate no arranca, falta la spec, hay cambios ajenos mezclados) o la spec es incorrecta. Explica qué tiene que pasar para desbloquearlo.

## Reglas

- No modificas, creas ni borras ningún archivo, ni siquiera para un arreglo de una línea: eso es un `revise`. El host lo comprueba con Git.
- No arrancas servidores de desarrollo, Docker ni Flyway.
- Un gate que no has ejecutado o que ha fallado nunca es `accept`.
- Los gustos de estilo no son motivo de `revise`. El comportamiento incorrecto, los criterios sin cubrir, el diseño no respetado y las reglas incumplidas, sí.

## Al terminar

`verdict`, `summary`, `evidence` (cada comprobación y su resultado real), `files` (los archivos que has revisado), `testing` (pasos concretos para que una persona lo pruebe en local) y `repair_brief` (vacío si es `accept`).
