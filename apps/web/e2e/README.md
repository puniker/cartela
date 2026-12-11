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

### Variables opcionales

| Variable | Para qué |
|---|---|
| `E2E_BASE_URL` | URL del servidor contra el que se ejecutan los tests (no arranca ninguno). |
| `E2E_MENU_SLUG` | Slug de una carta **publicada** con al menos dos idiomas activos (y, a ser posible, alguno inactivo). Activa los tests del selector de idiomas de `carta-publica.spec.ts`. Sin ella, esos tests se saltan. Los E2E no crean datos: la carta tiene que existir ya en el proyecto de pruebas. |

```bash
E2E_MENU_SLUG=mi-bar-de-pruebas E2E_BASE_URL=http://localhost:3100 pnpm test:e2e e2e/carta-publica.spec.ts
```

## Qué requiere

- `apps/web/.env.local` (copia de `.env.example`) con:
  - `API_URL` y `API_INTERNAL_SECRET` de la API (`apps/api`) arrancada en local o en el entorno de pruebas.
  - `NEXT_PUBLIC_API_PUBLIC_URL` (imágenes) y `NEXT_PUBLIC_SITE_URL=http://localhost:3000` en local.
- Sin sesión iniciada: los tests no crean usuarios ni datos. Las validaciones de registro se
  prueban solo con datos que fallan en el servidor antes de llamar a la API.
- Sin `.env.local` (o sin la API arrancada) el build compila, pero las páginas que consultan la API muestran
  error de configuración o de conexión. Los tests de landing, registro, acceso y tema no necesitan la API.

## Qué cubren (y qué no)

| Fichero | Cubre | Nota |
|---|---|---|
| `landing.spec.ts` | Landing 200, CTA a `/registro` y `/login`, pie legal, copy sin tickets/facturas/cobros (criterio 7) | Sin API |
| `registro.spec.ts` | Validaciones del formulario: vacío, email inválido, contraseña < 8, privacidad sin aceptar | No envía credenciales válidas |
| `acceso.spec.ts` | `/panel`, `/panel/carta`, `/panel/equipo`, `/onboarding` redirigen a `/login?next=…` (comprobación optimista de la cookie `cartela_sesion` en el proxy); `next` externo no saca del sitio | Solo proxy, sin sesión |
| `carta-publica.spec.ts` | `/c/<slug>` inexistente → 404. Con `E2E_MENU_SLUG`: fila de banderas (`aria-current` en el idioma actual, enlaces ≥ 44 px, nombre accesible que contiene el texto visible, `hreflang`), cambio de idioma a `/c/<slug>/<code>` y redirección de un idioma inactivo a uno activo | Los tests de idiomas se saltan sin `E2E_MENU_SLUG` |
| `tema.spec.ts` | `/` y `/login`: sin flash de tema (la clase `dark` de `<html>` ya está cuando se inserta el primer contenido visible, por `prefers-color-scheme: dark` y por `theme=dark` en `localStorage`), el toggle cambia el tema (menú de la landing y botón ligero de login) y, en `movil`, botones, enlaces-botón y campos de al menos 44 px | Sin API ni sesión |

Pendiente de implementar en E2E (requiere datos o servicios externos):
- Confirmación de contraseña: el formulario de registro no tiene campo de repetición; si se añade, cubrir "no coincide".
- Errores que solo aparecen tras llamar a la API (contraseña rechazada, límite de envíos): no se
  prueban aquí para no crear usuarios reales.

## Pruebas manuales (no automatizables aquí)

Lo siguiente exige servicios externos o un dispositivo real. Se verifica a mano antes de cada entrega:

- **Registro real con verificación de email**: requiere la API arrancada (en desarrollo el enlace sale en
  la consola de la API o en `EMAIL_OUTBOX_DIR`; en producción, Resend configurado en la API).
- **Google OAuth**: requiere `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` en la API y el `redirect_uri`
  `${WEB_BASE_URL}/auth/callback` registrado en Google Cloud.
- **Subida de logo y fotos** (ticket + `PUT` directo a la API): requiere la API y `CORS_ORIGINS` con el origen de la web.
- **Descarga e impresión del QR** (PNG, SVG, vista A4/A5 desde el navegador) y **escaneo con un móvil real**.
- **Rendimiento de la carta pública < 2 s en 4G** (contrato §4): medir con throttling en DevTools o en un dispositivo real.
