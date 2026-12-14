# Spec — Editor de QR personalizable y persistente (`/panel/qr`)

Estado: aprobado por el lead para ejecución · Fecha: 2026-12-11

## 1. Objetivo

Convertir `/panel/qr` en un editor del QR del local: el diseño (colores, estilo de módulos y ojos, título, icono central) se **guarda por negocio**, se ve **en vivo** mientras se edita y se usa en todas las descargas (PNG, SVG, PDF) y en las plantillas imprimibles (cartel A4/A5, tarjeta de mesa, tarjeta plegable, pegatinas). Usuarios: `admin` y `staff` del local.

Fuera de alcance: varios diseños por negocio, QR por mesa, colores de ojos distintos de los módulos, degradados, imágenes subidas aparte como icono, sangrado/marcas de corte en el PDF, traducción del título.

## 2. Decisiones técnicas

| Tema | Decisión | Por qué |
|---|---|---|
| Modelo de datos | Tabla nueva `qr_designs` (1:1 con `businesses`, PK = `business_id`) con el diseño en una columna JSON `design` | No toca `businesses` ni `BusinessSummary` (que viaja en cada `GET /v1/me` y alimenta la caché de `getPublicMenu`): no hace falta `revalidateMenu` ni crece el payload. Separa el permiso (el QR lo edita también `staff`; `businesses` exige `business:update`). JSON con `version` porque es configuración visual que evolucionará; la validación completa está en `shared` y la BD solo hace `json_valid` como defensa. Sin fila = diseño por defecto. |
| Permiso | Nuevo `qr:write` para `admin` y `staff`. Leer usa `business:read` (como hoy la página del QR) | El QR siempre ha sido de los dos roles; `menu:write` no es semánticamente el QR y `business:update` dejaría fuera a `staff`. |
| Endpoint | `GET` y `PUT /v1/businesses/:businessId/qr-design` | Recurso único por negocio; `PUT` con el diseño completo (idempotente). "Restablecer" es local en el editor (vuelve a `DEFAULT_QR_DESIGN`) y se persiste al guardar: no hace falta `DELETE`. |
| Render | Librería `qrcode` (ya instalada) solo para la matriz (`QRCode.create`). El SVG se pinta a mano con **una única función pura** `renderQrSvg(url, design, logo)` válida en cliente y servidor | Sin dependencias nuevas para el QR; la vista previa en vivo y las descargas salen de la misma función. |
| ECC | `H` si hay icono (`design.icon !== "none"`), `Q` si no. Función `qrErrorCorrectionLevel(design)` en `shared` | Con icono se tapa parte del símbolo; H recupera ~30 %. Determinista a partir del diseño. |
| Icono | Se "excava" (se quitan los módulos bajo el icono más un margen de 1 módulo) y se pinta una placa del color de fondo. Tamaño `icon_size` = fracción del ancho del símbolo (sin zona de silencio), rango 0.12–0.30 | Límite duro 0.30 (≈ 9 % del área con H); aviso por encima de 0.25. |
| Descargas | Reflejan el **diseño guardado**, no el que se está editando | Las genera un route handler GET autorizado (`Cache-Control: private, no-store`) a partir de lo persistido: lo que se imprime es reproducible y coincide con lo guardado. Con cambios sin guardar, el editor lo indica y ofrece guardar antes de descargar (ver UX). |
| PNG | Rasterizado en servidor sin dependencias nativas nuevas (preferente: `next/og`/`ImageResponse`, que ya trae satori + resvg y la fuente Geist, la tipografía del panel). El desarrollador web lo valida (logo WebP incluido) y justifica si necesita otra vía | Evita `sharp`/`resvg` nativos y fuentes del sistema (no fiables en Vercel). |
| PDF | `pdf-lib` (JS puro, solo servidor) como única dependencia nueva. QR vectorial si es razonable (mismos `d` de path que el SVG) | "Listo para imprenta": tamaño físico exacto en mm. |
| Plantillas | Catálogo en la web (`lib/qr-design/posters.ts`), con un único layout en mm por plantilla que usan la vista previa y el PDF | Una sola fuente de verdad de la maqueta. Sustituye a `window.print` por PDF (evita problemas de escala del navegador). |
| Legibilidad | Función pura `assessQrLegibility(design, { hasLogo })` en `shared`. Bloquea solo contraste < 2:1 (la API rechaza con `qr_low_contrast`); avisa con contraste < 4:1, QR invertido, icono > 0.25 y "logo" sin logo | Bloquear solo lo claramente ilegible; lo demás es decisión del local (muchos lectores leen QR invertidos o de contraste medio, pero no todos). |

## 3. Contrato en `packages/shared`

### 3.1 `src/qr.ts` (subpath `@cartela/shared/qr`, SIN zod, apto para cliente)

```ts
export const QR_DESIGN_VERSION = 1;
export const QR_MODULE_STYLES = ["square", "rounded", "dots"] as const;          // módulos
export const QR_EYE_FRAME_STYLES = ["square", "rounded", "circle"] as const;     // marco exterior de los ojos (7×7)
export const QR_EYE_DOT_STYLES = ["square", "rounded", "circle"] as const;       // centro de los ojos (3×3)
export const QR_TITLE_POSITIONS = ["none", "top", "bottom"] as const;
export const QR_ICON_KINDS = ["none", "logo", "preset"] as const;
export const QR_ICON_PRESETS = ["cartela", "cubiertos", "copa", "cafe", "cerveza", "coctel", "carta", "pizza", "gorro-chef", "helado", "cruasan"] as const;

export const QR_TITLE_MAX_LENGTH = 40;
export const QR_ICON_SIZE_MIN = 0.12;
export const QR_ICON_SIZE_MAX = 0.3;
export const QR_ICON_SIZE_DEFAULT = 0.22;
export const QR_ICON_SIZE_WARNING = 0.25;   // aviso si icon_size > este valor
export const QR_CONTRAST_MIN = 2;           // < → error (bloquea guardar)
export const QR_CONTRAST_RECOMMENDED = 4;   // < → aviso

export type QrDesign = {
  version: 1;
  foreground: string;            // #RRGGBB (mayúsculas)
  background: string;            // #RRGGBB (mayúsculas)
  module_style: QrModuleStyle;
  eye_frame_style: QrEyeFrameStyle;
  eye_dot_style: QrEyeDotStyle;
  title_text: string;            // 0–40 tras trim; se conserva aunque title_position sea "none"
  title_position: QrTitlePosition;
  icon: QrIconKind;
  icon_preset: QrIconPreset;     // siempre presente; solo se usa si icon === "preset"
  icon_size: number;             // 0.12–0.30, fracción del ancho del símbolo
};

export const DEFAULT_QR_DESIGN: QrDesign = {
  version: 1, foreground: "#000000", background: "#FFFFFF",
  module_style: "square", eye_frame_style: "square", eye_dot_style: "square",
  title_text: "", title_position: "none",
  icon: "preset", icon_preset: "cartela", icon_size: 0.22,
};
// Rediseño v4: el por defecto lleva el símbolo de Cartela en el centro (ECC H). Antes era
// `icon: "none", icon_preset: "cubiertos"`; los diseños ya guardados no cambian (cada fila es
// el documento completo) y `cartela` no necesita migración (la BD no restringe los presets).

export function qrErrorCorrectionLevel(design: Pick<QrDesign, "icon">): "Q" | "H";
export function relativeLuminance(hex: string): number;          // WCAG 2.x
export function contrastRatio(hexA: string, hexB: string): number; // 1–21

export type QrLegibilityIssueCode =
  | "low_contrast"              // error: contraste < QR_CONTRAST_MIN
  | "contrast_below_recommended"// aviso: contraste < QR_CONTRAST_RECOMMENDED
  | "inverted"                  // aviso: módulos más claros que el fondo
  | "icon_too_large"            // aviso: icon !== "none" && icon_size > QR_ICON_SIZE_WARNING
  | "logo_missing";             // aviso: icon === "logo" && !hasLogo (se dibuja sin icono)
export type QrLegibilityIssue = { code: QrLegibilityIssueCode; severity: "warning" | "error" };
export type QrLegibility = { level: "ok" | "warning" | "error"; contrast: number; issues: QrLegibilityIssue[] };
export function assessQrLegibility(design: QrDesign, context: { hasLogo: boolean }): QrLegibility;
```

`low_contrast` y `contrast_below_recommended` son excluyentes (solo sale el más grave).

### 3.2 `src/schemas/qr.ts` (zod; exportado desde `schemas/index.ts`)

- `qrDesignSchema`: objeto estricto con los campos de 3.1. Mensajes = `ErrorCode`:
  - `foreground`, `background`: `#RRGGBB` → mayúsculas; error `invalid_color`.
  - `title_text`: string, `trim`, ≤ 40; error `invalid_qr_title`. Refinement: si `title_position !== "none"` el texto no puede quedar vacío → `invalid_qr_title` en `title_text`.
  - Enums, `version`, `icon_preset`, `icon_size` (número finito en [0.12, 0.30]): error `invalid_qr_design`.
  - Refinement: `contrastRatio(foreground, background) < QR_CONTRAST_MIN` → `qr_low_contrast` (en `foreground`).
- `QrDesignResponse = { design: QrDesign; updated_at: string | null }` (`null` = nunca guardado, se devuelve `DEFAULT_QR_DESIGN`).
- `PutQrDesignRequest = z.input<typeof qrDesignSchema>`.

### 3.3 Otros cambios en shared

- `roles.ts`: permiso `qr:write` en `PERMISSIONS`, `admin` y `staff`.
- `errors.ts`: `invalid_qr_design` (400), `invalid_qr_title` (400), `qr_low_contrast` (400).
- `api-routes.ts`: `qrDesign: "/v1/businesses/:businessId/qr-design"`.
- `package.json` `exports`: `"./qr": "./src/qr.ts"`; `index.ts` lo reexporta. `purity.test.ts` debe cubrir que `qr.ts` no importa zod.

## 4. Base de datos y API

`apps/api/db/migrations/V4__qr_designs.sql` (V3 la ocupa `V3__menu_design.sql`, de `specs/diseno-carta/`):

```sql
CREATE TABLE qr_designs (
  business_id TEXT NOT NULL PRIMARY KEY REFERENCES businesses (id) ON DELETE CASCADE,
  design      TEXT NOT NULL,
  updated_by  TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  CONSTRAINT qr_designs_design_json CHECK (json_valid(design) AND json_type(design) = 'object')
) STRICT;
```

| Método y ruta | Permiso | Body | Respuesta / errores |
|---|---|---|---|
| `GET /v1/businesses/:businessId/qr-design` 🔒 | `business:read` | — | `QrDesignResponse`. Sin fila → `DEFAULT_QR_DESIGN`, `updated_at: null`. Si el JSON guardado no valida (no debería), se registra en el log y se devuelve el por defecto. `not_member` |
| `PUT /v1/businesses/:businessId/qr-design` 🔒 | `qr:write` | `QrDesign` | `QrDesignResponse` (upsert). `validation_failed` con `field_errors` (`invalid_color`, `invalid_qr_title`, `invalid_qr_design`, `qr_low_contrast`), `not_member`, `not_owner` |

Casos de uso `GetQrDesign` y `SaveQrDesign` en `application/use-cases/qr/`, puerto `QrDesignRepository` con `businessId` como primer argumento en todos los métodos, adaptador SQLite, rutas con OpenAPI.

## 5. Web

- `apps/web/src/lib/qr-design/` (puro, sin `server-only`): `matrix.ts`, `render-svg.ts` (`renderQrSvg`), `icons.ts` (paths SVG de los presets, copiados de lucide con su licencia ISC; `cartela` es el símbolo de la marca, `public/brand/cartela-symbol.svg`, en la caja de 24 con 2 de margen y **relleno** en el color de los módulos, `qrIconPaint`; los de lucide van con trazo), `posters.ts` (catálogo y layout en mm de cada plantilla).
- `renderQrSvg({ url, design, logo })` → `{ svg, width, height, ecc }`; `logo: { href: string } | null` (en vista previa la URL pública del fichero; en descargas un `data:` URI para que el SVG sea autocontenido). Título como `<text>` escapado. Determinista.
- Descargas: `GET /panel/qr/descargar?formato=png|svg|pdf[&plantilla=<id>]` con `requireCurrentBusiness`, diseño guardado (`GET /v1/.../qr-design`), `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `Content-Disposition: attachment`.
- Plantillas (`plantilla`): `solo-qr` (por defecto), `cartel-a4`, `cartel-a5`, `tarjeta-mesa` (A6), `tarjeta-plegable` (A4 apaisado, cara superior girada 180°), `pegatinas` (A4 con 6 pegatinas de 80 × 80 mm y guías de corte). Contenido: logo, nombre, «Carta · Menu · Karta», QR con el diseño, dirección corta. Página siempre blanca (impresión).
- Editor: server component `page.tsx` (carga negocio + diseño) + componente de cliente `components/qr/qr-editor.tsx` con vista previa en vivo, avisos de `assessQrLegibility`, "Restablecer diseño" y "Guardar" por server action (`ActionResult` + `mapApiError`, sin `revalidateMenu` porque no afecta a la carta pública).
- `lib/errors.ts`: traducción de los 3 códigos nuevos.

## 6. Criterios de aceptación

1. Un `admin` y un `staff` pueden ver y guardar el diseño; otro negocio no puede leerlo ni escribirlo (`404 not_member`). Sin fila se devuelve el diseño por defecto.
2. El diseño persiste tras recargar y se aplica a la vista previa, PNG (≥ 2048 px de ancho), SVG (autocontenido) y PDF de cada plantilla.
3. Vista previa en vivo al cambiar cualquier control, idéntica al SVG descargado para el mismo diseño.
4. Con icono la ECC es H; sin icono, Q. El icono no supera el 30 % del ancho; por encima del 25 % hay aviso.
5. Contraste < 2:1 impide guardar (en web y en la API); < 4:1, invertido, icono grande y "logo" sin logo muestran aviso sin bloquear.
6. Título opcional arriba/abajo, ≤ 40 caracteres, escapado en el SVG.
7. UI en castellano, móvil primero, objetivos ≥ 44 px, foco visible, contraste AA en claro y oscuro; sin hex sueltos en la UI del panel (los colores del QR son datos validados).
8. `pnpm lint && pnpm typecheck`, tests de shared, api y web y `pnpm --filter @cartela/web build` en verde.

## 7. Convivencia con «Diseño de la carta» (`specs/diseno-carta/spec.md`)

Se desarrolla a la vez. Comparte ficheros (`packages/shared/src/errors.ts`, `apps/api/src/http/openapi/errors.ts`, `apps/web/src/lib/errors.ts`, `specs/backend-propio/plan.md`, migraciones): ediciones mínimas y localizadas, releyendo el fichero antes de editar, sin reescribirlo entero. El logo del local se gestiona en `/panel/diseno` (antes en Ajustes): los enlaces del editor de QR para subir logo apuntan allí (solo admin).
