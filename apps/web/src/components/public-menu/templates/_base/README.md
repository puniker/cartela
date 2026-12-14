# Plantilla de partida (`_base`)

Copia esta carpeta para crear una plantilla nueva. **No está registrada** (no aparece en `../catalog.ts`): solo la pinta el test de conformidad, para que no se quede desfasada.

Al copiarla: borra este README y el comentario «NO está en ../catalog.ts» de `manifest.ts`; renombra `BaseMenu`, `BaseThumbnail`, `BaseStyles`, `getBaseTexts`/`BASE_TEXTS`, `base-styles.tsx`, `base.css` y la clase `.pm-base-heading` (prefijo de tu plantilla: `.pm-<id>-…`).

Qué hay:

- `manifest.ts`: id, nombre, descripción, paleta (`ground`), tipografía y loaders.
- `index.tsx`: la carta (componente de servidor universal) con `MenuRoot` y las piezas de `../../shared/`.
- `thumbnail.tsx`: la miniatura del selector con `MenuThumbnailRoot`. Sin islas ni CSS propio.
- `texts.ts`: textos propios en los 8 idiomas, con fallback a `es`.
- `islands.tsx` + `base-styles.tsx` + `base.css`: el patrón de islas y CSS propio (ver «Islas y CSS» en `../README.md`).

Pasos completos en [`../README.md`](../README.md).
