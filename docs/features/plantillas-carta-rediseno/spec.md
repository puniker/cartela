# plantillas-carta-rediseno · Rehacer las cartas Mantel, Noche y Mañana según el diseño de Pencil

## Objetivo
El cliente ve las tres cartas (Mantel, Noche y Mañana) ajustadas a la página «07 · Carta pública» del diseño. El admin, en Diseño, edita solo los parámetros que la plantilla elegida declara como personalizables.

## Decisiones
- **Ajustar, no rehacer.** Se compara cada pantalla con el export de `design/rediseno/export/07-carta-publica/` y se corrige solo lo que difiere. Lo que ya coincide no se toca.
- **Parámetros posibles:** color principal, acento, fondo y letra de los títulos, como hoy. Cada plantilla declara cuáles admite en su manifiesto.
  - Mantel: color, acento, fondo y letra (serif, rounded, sans).
  - Mañana: igual que Mantel.
  - Noche: color, acento y letra. Sin fondo, porque su paleta oscura es fija.
- **Datos:** columnas actuales de `businesses` (`primary_color`, `accent_color`, `background_color`, `font_family`). Sin migración ni cambios de contrato.
- **Valores no declarados:** se conservan en BD. La carta y la vista previa los ignoran y Diseño no los muestra. Al volver a una plantilla que sí los admite se recuperan.
- **Ids** `mantel`, `noche` y `manana` y sus filas en BD no cambian.
- **Miniaturas:** solo se revisan las de las tres plantillas. Las tarjetas «Próximamente» (pizarra, terraza, vermut, mercado) no se tocan.
- **Carpetas aparcadas:** `templates/escaparate/` y `templates/deslizable/` se eliminan, con sus tests, textos y referencias.
- **Verificación visual:** tests automáticos (conformidad y coherencia) más revisión humana contra los PNG. No hay tests de píxeles.
- **Tamaño:** una sola feature. Primero el contrato del manifiesto y después las tres plantillas.

## Comportamiento
- **Manifiesto.** `MenuTemplateManifest` (`templates/define-template.ts`) gana una declaración de parámetros editables:
  - un booleano o lista para `primary`, `accent` y `background`;
  - para la letra, la lista de valores permitidos de `MenuFont`;
  - por defecto no se declara nada editable, y cada plantilla lo declara explícitamente.
  - Si cambia la forma del contrato de props, se sube `MENU_TEMPLATE_CONTRACT`.
- **Diseño** (`components/design/design-editor.tsx`, `font-picker`, `lib/design/draft.ts`):
  - muestra los controles de color, acento, fondo y letra solo si el manifiesto de la plantilla seleccionada los declara;
  - en la letra ofrece solo los valores permitidos;
  - al cambiar de plantilla en el borrador, los controles se actualizan al instante y la vista previa aplica el borrador en vivo;
  - lo que se guarda es el borrador completo, también los valores de parámetros ocultos, que se mantienen sin cambios.
- **Carta pública y vista previa:** al derivar colores y letra (`deriveMenuColors()`/`menuColorStyle()`, `resolveMenuFont`) se ignoran los parámetros no declarados. En ese caso se usa la paleta fija de la plantilla (`ground`) y su letra por defecto (`headingFont`).
- **Mantel (`mantel`, restaurante, `isDefault`):** pestañas de categoría fijas, puntos guía hasta el precio y foto pequeña opcional. Nodos ecEiO, gl1GR, xmNco y lrgDd.
- **Noche (`noche`, bar de copas):** siempre oscura. Portada con foto, vistas de categoría y de plato a pantalla completa. Nodos g6R8G, z50FyT y e2S5lP.
- **Mañana (`manana`, cafetería):** se ajusta a los nodos de su pantalla en la página 07.
- **Todas las plantillas** mantienen:
  - alérgenos con icono y texto;
  - agotados como «Agotado» y con aspecto apagado;
  - selector y hoja de idiomas, con los 8 idiomas y fallback a `es`;
  - carta vacía y aviso de textos sin traducir;
  - pie «Carta digital hecha con Cartela» siempre como último elemento;
  - contraste AA y objetivos táctiles ≥ 44 px;
  - la regla de islas y CSS del README.
- **Caché:** `getPublicMenu` sigue con `'use cache'` y `cacheTag`. Las mutaciones de diseño siguen por server action y `revalidateMenu(businessId)`. No se añaden cookies ni almacenamiento (visitas, regla 13).
- **Casos límite:**
  - un negocio con una plantilla sin implementar sigue usando la `isDefault`;
  - un `font_family` guardado que la plantilla actual no permite se ignora en la carta y se usa su `headingFont`;
  - un negocio con fondo guardado que pasa a Noche conserva el valor sin aplicarlo.

## Modelo de datos
Sin cambios de modelo de datos. No hay migración nueva. `business_id` sigue filtrando todo acceso como hasta ahora.

## Contrato
Sin cambios en `packages/shared`, `ERROR_CODES`, permisos ni API. El contrato interno del manifiesto es solo de `apps/web`.

## Interfaz
- Diseño: controles condicionados por el manifiesto, sin conocer ids de plantilla. Si una plantilla no declara ninguno de los parámetros, la sección de personalización no aparece o muestra un aviso breve.
- Carta pública (`/c/<slug>/<lang>`), vista previa y «Ver como cliente»: sin ids de plantilla en código común.
- Selector de plantillas: miniaturas de las tres plantillas. Las tarjetas «Próximamente» no cambian.
- Textos en castellano en el panel. El detalle visual lo decide el designer.

## Criterios de aceptación
1. Un test de manifiestos comprueba que Mantel y Mañana declaran color, acento, fondo y letra (serif, rounded, sans), y que Noche declara color, acento y letra, pero no fondo.
2. `defineMenuTemplate` y el contrato de parámetros se verifican con tests: sin declaración no hay nada editable, y los valores de letra declarados pertenecen a `MenuFont`.
3. Test de componente de Diseño: con Noche seleccionada no hay control de fondo. Con Mantel hay cuatro controles. Al cambiar de plantilla en el borrador los controles cambian.
4. Test de Diseño: la vista previa aplica en vivo color, acento, fondo y letra solo si la plantilla los declara.
5. Test de `lib/design` y `lib/public-menu`: un negocio con `background_color` guardado y plantilla `noche` renderiza con la paleta fija. Al cambiar a `mantel` vuelve a aplicarse el fondo guardado. Los valores en BD no se alteran al guardar con la plantilla que no los declara.
6. Test: un `font_family` no permitido por la plantilla se ignora y se usa `headingFont`.
7. Test de coherencia: ningún fichero fuera de `templates/<id>/` y `catalog.ts` contiene los ids `mantel`, `noche` ni `manana` como lógica de plantilla (se permiten tests y fixtures).
8. `conformance.test.tsx` y `catalog-coherence.test.ts` pasan para las tres plantillas: manifiesto, carta de ejemplo, carta vacía, con y sin fotos, otro idioma y fallback, sin `console.error`, con todos los platos en el HTML del servidor y con la regla de islas y CSS.
9. Test de cada plantilla: los alérgenos salen con icono y texto, el plato agotado muestra «Agotado» y el pie «hecha con Cartela» es el último elemento.
10. Contraste: los tests de manifiesto validan texto ≥ 7:1 y secundario y principal ≥ 4.5:1 sobre el fondo fijo de cada plantilla, incluida Noche. Los botones táctiles de cada plantilla tienen ≥ 44 px (comprobado por test o por revisión humana de clases).
11. Revisión humana: se comparan las pantallas de cada plantilla (portada, categoría, ficha, idioma, final y estados) con los PNG de `design/rediseno/export/07-carta-publica/`. Las diferencias aceptadas quedan anotadas en `docs/features/plantillas-carta-rediseno/`.
12. No existe migración nueva en `apps/api/db/migrations/`, y `git diff` no toca `apps/api` ni `packages/shared`. Los ids y filas de `mantel`, `noche` y `manana` siguen en el catálogo.
13. Las carpetas `templates/escaparate/` y `templates/deslizable/` no existen, y `rg "escaparate|deslizable"` en `apps/web/src` no devuelve referencias de código. Los documentos históricos de `specs/` pueden mencionarlas.
14. `templates/README.md` y `design/plantillas-carta.md` describen el manifiesto con parámetros declarados. Añadir una cuarta plantilla se reduce a copiar una carpeta, añadir una línea en `catalog.ts` y la fila en BD.
15. `pnpm lint && pnpm typecheck && pnpm test` pasan y `sh harness/gate.sh` termina en verde.

## Fuera de alcance
- Cartas nuevas (Escaparate, Deslizable, Pizarra, Terraza, Vermut, Mercado) y las tarjetas «Próximamente», que no cambian.
- Parámetros nuevos más allá de color, acento, fondo y letra (fotos, densidad), y cualquier modelo de datos por plantilla.
- Cambios en la API, en `packages/shared`, en visitas o traducción automática.
- Tests visuales de píxeles.

## Notas de implementación
- Orden:
  1. Contrato de parámetros en `templates/define-template.ts`, los tres manifiestos y su test.
  2. Lectura de los parámetros en `lib/public-menu/template.ts`, `lib/menu-colors` y `lib/design/draft.ts`, y filtrado en carta y vista previa.
  3. `components/design/design-editor.tsx` y `font-picker`.
  4. Ajuste visual de Mantel, Noche y Mañana (carta y miniatura) contra el Pencil.
  5. Eliminación de `escaparate/` y `deslizable/`, con sus tests y referencias (`specs/plantillas-carta-v2/pendiente-escaparate-deslizable.md` queda como histórico).
  6. Documentación: `templates/README.md` y `design/plantillas-carta.md`.
- Revisar las referencias a ids de plantilla en `lib/design/*`, `lib/settings/validation.ts` y `components/marketing/*` para que ningún fichero común los nombre. Si alguno es de marketing (landing), decidir caso por caso si es contenido y no lógica.
- Antes de eliminar las carpetas aparcadas, comprobar con `rg` que `catalog.ts`, el registro y los tests no las usan.
