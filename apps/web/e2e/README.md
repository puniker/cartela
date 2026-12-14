# E2E (Playwright)

Carpeta reservada para QA. Ejecutar con `pnpm test:e2e` (arranca `pnpm build && pnpm start`
salvo que se defina `E2E_BASE_URL`). Primera vez: `pnpm exec playwright install chromium`.

## Cómo ejecutar

```bash
# Primera vez (descarga Chromium; requiere red)
pnpm exec playwright install chromium

# Todos los E2E (proyectos "movil" = Pixel 7 y "escritorio" = Desktop Chrome)
pnpm test:e2e
```

Por defecto, `playwright.config.ts` arranca el servidor con `pnpm build && pnpm start` en
`http://localhost:3000` (reutiliza uno que ya esté levantado salvo en CI).

Para apuntar a otro despliegue (staging, preview de Vercel) sin arrancar nada en local:

```bash
E2E_BASE_URL=https://<url-del-despliegue> pnpm test:e2e
```

Ejecutar un único fichero o proyecto: `pnpm test:e2e e2e/acceso.spec.ts --project=escritorio`.

**Ojo con el servidor de desarrollo:** sin `E2E_BASE_URL`, Playwright reutiliza lo que esté escuchando en
`localhost:3000` (normalmente `pnpm dev`). Para probar el build de producción sin tocar el dev:

```bash
pnpm build && pnpm start -p 3100            # en otra terminal
E2E_BASE_URL=http://localhost:3100 pnpm test:e2e
```

### Variables

| Variable | Para qué |
|---|---|
| `E2E_BASE_URL` | URL del servidor contra el que se ejecutan los tests (no arranca ninguno). |
| `API_URL` | API para preparar datos (por defecto `http://localhost:4000`). |

El secreto interno (`API_INTERNAL_SECRET`) se lee de `apps/web/.env.local` en tiempo de ejecución. No se copia ni se imprime.

```bash
E2E_BASE_URL=http://localhost:3000 pnpm test:e2e e2e/a11y.spec.ts --project=movil
```

## Qué requiere

- `apps/web/.env.local` (copia de `.env.example`) con `API_URL`, `API_INTERNAL_SECRET`, `NEXT_PUBLIC_API_PUBLIC_URL` y `NEXT_PUBLIC_SITE_URL`.
- La API arrancada (en Docker o en el host) con la migración V5 aplicada (plantillas nuevas, `sold_out_at`, `daily_reset_enabled`) y el endpoint de duplicar.
- La web en `E2E_BASE_URL` (por defecto `http://localhost:3000`).

## Datos de prueba (`global-setup.ts`)

Antes de los tests, `global-setup.ts` crea datos nuevos vía API (el registro de la API admite unos 5 por minuto y IP, así que se registran como mucho 3 usuarios por ejecución):

- Usuario A: negocio «Casa Lucía QA» publicado (es + en), 2 categorías y 4 platos (uno sin traducir).
- Usuario B: varios locales (vacío, ocultar en escritorio, ocultar en móvil, oculto, y uno por plantilla Mantel/Noche/Mañana). Cada proyecto usa su propio local para que los tests que mutan no se pisen.
- Usuario C: sin local (para `/onboarding`).

El estado queda en `e2e/.auth/state.json` (tokens: la carpeta entera está ignorada por git). Los tests leen de ahí; no crean usuarios. Los tests que mutan crean sus propios platos con nombre único.

## Qué cubren (y qué no)

| Fichero | Cubre |
|---|---|
| `landing.spec.ts` | Landing 200, CTA «Crear mi carta gratis» → /registro, «Entrar» → /login, pie legal, copy sin tickets/facturas/cobros. |
| `registro.spec.ts` | Validaciones del formulario (vacío, email, contraseña < 8, privacidad). No envía credenciales válidas. |
| `acceso.spec.ts` | Rutas protegidas (`/panel`, `/panel/carta`, `/panel/carta/idiomas`, `/panel/mas`, `/panel/visitas`, …) redirigen a `/login?next=…`; `next` externo no saca del sitio. |
| `tema.spec.ts` | Solo tema claro (D1): con modo oscuro del sistema o `theme=dark`, sigue en claro y no hay selector. Móvil: objetivos ≥ 44 px en `/` y `/login`. |
| `carta-publica.spec.ts` | `/c/<slug>` inexistente → 404. Selector de idiomas (hoja, `aria-current`, 44 px, Escape, navegación) y redirección de idioma inactivo. |
| `carta-estados.spec.ts` | Ocultar y publicar desde Ajustes (404 noindex «no está disponible», vuelve con 200), carta vacía, pie «hecha con Cartela», `<html lang>`, plantillas Mantel/Noche/Mañana (Noche oscura). |
| `panel-agotados.spec.ts` | Marcar agotado desde Inicio («desde las HH:MM», Europa/Madrid ±1 min), reflejo en la carta pública, «Ya hay», y el interruptor de reinicio diario (persistido). |
| `panel-duplicar.spec.ts` | Duplicar plato («(copia)» justo debajo, mismo precio y alérgenos) y aislamiento: otro local no puede duplicar platos ajenos. |
| `panel-navegacion.spec.ts` | `/panel/idiomas` → `/panel/carta/idiomas`; Visitas y Equipo «Próximamente»; `/panel/mas` → `/panel` en escritorio; tab bar móvil. |
| `webhook-revalidate.spec.ts` | `POST /api/revalidate`: 401 sin clave o con clave errónea; 400 con cuerpo inválido; 204 con un `business_ids` válido. |
| `a11y.spec.ts` | axe-core (WCAG 2.0 A/AA y 2.1 AA, falla por `serious`/`critical`) en las páginas clave; objetivos ≥ 44 px en móvil; foco visible; teclado (hoja de idiomas, diálogo de categoría, menú); `aria-label` en castellano. |
| `visitas.spec.ts` | Visitas de la carta: una apertura cuenta 1 (`sendBeacon` 204, sin cookies ni storage) y en Inicio; recargar, cambiar de idioma, la sesión del panel, la vista previa y la carta oculta no suman. QR `#qr` con 307 (idioma no activo) y 308 (slug antiguo) cuenta como `qr` y la URL queda sin `#qr`. En `/panel/visitas`: teclado en «Visitas por día» (Tab, flechas, Inicio/Fin, tooltip), selector de mes (Enter/Escape, meses deshabilitados) y zoom 200 % sin scroll horizontal. |

axe-core se usa desde el store de pnpm (`node_modules/.pnpm/axe-core@4.*`) sin instalar nada nuevo (`helpers/axe.ts`).

## Pruebas manuales (no automatizables aquí)

Lo siguiente exige servicios externos o un dispositivo real. Se verifica a mano antes de cada entrega:

- **Registro real con verificación de email**: requiere la API arrancada (en desarrollo el enlace sale en
  la consola de la API o en `EMAIL_OUTBOX_DIR`; en producción, Resend configurado en la API).
- **Google OAuth**: requiere `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` en la API y el `redirect_uri`
  `${WEB_BASE_URL}/auth/callback` registrado en Google Cloud.
- **Subida de logo y fotos** (ticket + `PUT` directo a la API): requiere la API y `CORS_ORIGINS` con el origen de la web.
- **Descarga e impresión del QR** (PNG, SVG, vista A4/A5 desde el navegador) y **escaneo con un móvil real**.
- **Rendimiento de la carta pública < 2 s en 4G** (contrato §4): medir con throttling en DevTools o en un dispositivo real.
