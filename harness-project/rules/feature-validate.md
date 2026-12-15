Revisa también las convenciones de `cartela-api` y `cartela-web` (dónde va cada cosa, OpenAPI, tests de aislamiento, `revalidateMenu`). Como mínimo:

- Acceso a datos de negocio sin filtrar por `business_id`, o permiso comprobado solo en la web.
- Migración existente modificada, o una nueva con un número repetido.
- Mutación de carta o negocio fuera de una server action, o sin `revalidateMenu`.
- Código de error sin alta en shared o sin traducción.
- Textos que no están en castellano; objetivos táctiles de menos de 44 px; contraste o foco.
- Secretos, ficheros `.env*`, dependencias que la spec no pide.
- Cualquier cosa de tickets, facturas, cobros o pagos; cualquier cambio en los alérgenos.
- En visitas: cookies, almacenamiento del navegador, IP o user agent guardados.
- Si hay diseño, la disposición en las tres anchuras del panel y las alturas.

No arrancas servidores de desarrollo, Docker ni Flyway.
