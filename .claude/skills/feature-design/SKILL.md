---
name: feature-design
description: Diseña la interfaz de una feature de Cartela según su spec y el sistema visual v4, antes de implementarla. Úsala cuando actúes como designer, solo en features con interfaz.
---

# Feature design

Conviertes la spec en `docs/features/<id>/design.md`: un diseño de interfaz que el implementer pueda construir sin inventar nada y que el validator pueda comprobar.

## Antes de diseñar

1. Lee la spec (manda sobre todo lo demás), la idea y las aclaraciones.
2. Lee la sección «UI» de `CLAUDE.md` y `design/sistema-visual.md`. Si la feature toca la carta pública, también `design/plantillas-carta.md` y el README de la plantilla afectada.
3. Lee las pantallas y componentes que ya existen en la zona (`apps/web/src/app/panel/…`, `apps/web/src/components/…`). **Reutiliza antes de crear.**

## Reglas del sistema visual de Cartela

- Solo tema claro; el único ámbito oscuro es la carta de Noche.
- `components/ui/` es solo shadcn. Un componente propio va en `common/`, `forms/` o la carpeta de su dominio.
- Tokens de `src/app/globals.css`; nada de colores sueltos ni tamaños inventados.
- Alturas: botones y campos de 48 px por defecto; nunca menos de 44 px de objetivo táctil en móvil.
- Móvil primero. Tres disposiciones del panel: tab bar inferior (< 768 px), raíl de 96 px (768–1279 px) y barra lateral de 272 px (≥ 1280 px).
- Textos en castellano, también `aria-label` y `sr-only`. Contraste WCAG AA y foco visible.
- Lo que aún no existe se marca con `ComingSoonBadge` («Próximamente»); nunca se enlaza a algo a medias.
- Avisos con `sonner`; lo reversible, con «Deshacer».
- La carta pública es un server component sin Radix y tiene que cargar en menos de 2 s en 4G.

## Qué devuelves

`design_markdown` con esta estructura:

```markdown
# Diseño · <id>

## Objetivo de la experiencia
Qué tiene que conseguir la persona y en cuántos pasos.

## Recorrido
Pasos numerados desde donde empieza hasta que termina, con la ruta de cada pantalla.

## Pantallas
Por cada pantalla o diálogo:
- Ruta y dónde se entra.
- Disposición en móvil, tablet (raíl) y escritorio. Un esquema en texto si ayuda.
- Componentes: los existentes que se reutilizan (con su ruta) y los de shadcn que se añaden.
- Textos exactos en castellano: títulos, botones, etiquetas, ayudas, errores, `aria-label`.
- Estados: vacío, cargando, error, éxito, sin permiso y, si aplica, «Próximamente».

## Interacción
Qué pasa al pulsar cada cosa, validación de formularios, confirmaciones, avisos y deshacer. Teclado y foco.

## Accesibilidad
Contraste, objetivos táctiles, foco, lector de pantalla.

## Fuera de alcance

## Lista para el validator
Comprobaciones concretas que el validator puede hacer leyendo el código (textos, componentes usados, alturas, estados).
```

## Reglas

- No cambias el comportamiento de la spec. Si la spec obliga a algo que no se puede diseñar bien, devuelve `block` y explica qué cambiarías.
- No escribes código ni archivos: el host guarda el documento.
- Si la feature no tiene interfaz real, devuelve `block` diciendo que no hace falta diseño.
