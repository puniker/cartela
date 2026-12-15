### Antes de preguntar

Lee también, si existe, la spec histórica del área en `specs/` y `specs/backend-propio/plan.md` (modelo de datos y contrato HTTP).

### Áreas que repasar

| Área | Ejemplos de decisión |
|---|---|
| Permisos | ¿Solo `admin` o también `staff`? ¿Qué ve quien no tiene permiso? |
| Datos | ¿Hace falta tabla o columna nueva? ¿Qué pasa con los datos existentes? |
| Multi-tenant | Siempre por `business_id`; pregunta solo si hay algo compartido entre negocios. |
| Carta pública | ¿Afecta a lo que ve el cliente? ¿Cómo se revalida la caché? |
| Idiomas | ¿El texto nuevo se traduce en los 8 idiomas de la carta o solo en castellano en el panel? |
| Errores y límites | Tamaños, cantidades máximas, qué pasa al fallar. |
| Interfaz | Dónde vive (ruta del panel, diálogo, pestaña), en móvil y escritorio. |

### La spec de Cartela

En lugar de «Datos y contrato», dos secciones:

- **Modelo de datos**: migración nueva `apps/api/db/migrations/V<n>__nombre.sql` (di el número que toca mirando la carpeta), tablas y columnas, y cómo se filtra por `business_id`.
- **Contrato**: cambios en `packages/shared` (esquemas zod, `ERROR_CODES`, permisos de `can()`, rutas) y en la API: método, ruta, permiso, cuerpo, respuestas y códigos de error.

Los criterios de aceptación se comprueban con tests de vitest (shared, API o web) y cubren también permisos y aislamiento entre negocios. Las notas de implementación siguen el orden shared → API → web.

### Reglas

- Toda tabla de negocio nueva lleva `business_id`; los permisos se comprueban en la API.
- Las mutaciones de carta o negocio van por server action y terminan en `revalidateMenu(businessId)`.
- Nada de tickets, facturas, cobros ni pagos. Los alérgenos no se traducen ni se editan.
