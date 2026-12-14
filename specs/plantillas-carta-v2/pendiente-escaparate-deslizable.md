# Plantillas Escaparate y Deslizable — trabajo aparcado

Rama con el trabajo en curso de las dos plantillas nuevas de la carta pública. Se paró a petición del usuario
para retomarlo más adelante. **No está revisado ni terminado.**

## Qué contiene

- `apps/web/src/components/public-menu/templates/escaparate/`: portada con las categorías en rejilla; categoría y
  ficha de plato a pantalla completa (estado en el hash + isla cliente). Al pararse hidrataba sin errores y faltaba
  el recorrido completo de pruebas (teclado, lector de pantalla, atrás del navegador, fotos rotas).
- `apps/web/src/components/public-menu/templates/deslizable/`: fichas de plato a pantalla completa con scroll-snap
  horizontal, pestañas de categorías, «Ver en lista» y paleta oscura fija. JS propio ~3,3 KB gzip; se estaba quitando
  `cn` de la isla para no arrastrar `tailwind-merge` al bundle de la carta.
- `specs/plantillas-carta-v2/menu_templates_v2.sql`: alta de las dos plantillas en el catálogo (gratuitas,
  posiciones 4 y 5; pizarra y terraza a 6 y 7). Se sacó de `apps/api/db/migrations/` porque chocaba con
  `V5__rediseno_v4.sql` (Flyway no admite dos V5). Al retomarlo, moverla a las migraciones con el siguiente número libre.
- Las dos carpetas están excluidas del typecheck en `apps/web/tsconfig.json` mientras sigan aparcadas: quitar la
  exclusión al retomarlas.
- `manifest.ts` de cada carpeta: lo creó la tarea del sistema de plantillas escalable; revisar contra el contrato
  final de manifiestos de `main`.

## Dependencias

Esta rama parte del commit inicial y **no compila sola**: depende de la base de plantillas v2 (contrato
`MenuTemplateProps`, `shared/`, `MenuRoot`, registro/manifiestos, colores sin claro/oscuro, vista previa), que está en
`main` sin commitear en el momento de crear la rama. Para retomarla:

1. Commitear la base en `main`.
2. `git rebase main` (o traer estas carpetas encima de `main`) y añadir las dos plantillas al índice de plantillas
   según la guía «Cómo añadir una plantilla».
3. Seguir los encargos originales: `specs/plantillas-carta-v2/spec.md` §3, §4, §6 y §7 (criterios de aceptación de
   cada plantilla), pasar el test de conformidad común y medir el JS de la carta.
