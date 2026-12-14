# Visitas de la carta — spec

Estado: implementada y validada por QA (2026-12-12). Sustituye la decisión D3 de `specs/rediseno-v4/spec.md` («Visitas: solo Próximamente»).

## 1. Objetivo

Que el local sepa cuántas veces se abre su carta, en qué idioma tiene el móvil quien la abre, si llega por el QR o por un enlace y cuándo la miran. Se ve en:

- **Inicio**: tarjeta «Visitas a tu carta» (escritorio `dipJ4`; móvil `CsGdd`, tarjeta pequeña junto a Traducciones).
- **`/panel/visitas`**: página completa (escritorio `GzYsO`, móvil `u5dFk`), con sus estados vacíos (`jEmgK`: nunca ha habido visitas; `vPPum`: mes sin visitas).

Fuera de alcance: **«Platos más abiertos»** (el diseño lo marca como «Requiere decisión»).

Usuarios: el administrador y el personal (`staff`) del local. Las cifras son solo agregadas.

## 2. Privacidad (no negociable)

- Sin cookies, sin `localStorage`/`sessionStorage`, sin huella del navegador. **No se guarda la IP ni el user agent.** La IP solo se usa en memoria para el rate limit, como en el resto de la API.
- Por visita solo se guarda: `business_id`, instante, fecha y hora locales (Europe/Madrid), idioma principal del móvil (`navigator.language`, subetiqueta primaria: `es`, `en`, `ja`…) y origen (`qr` | `link`).
- Pie de la página: «Contamos aperturas de la carta, sin cookies de seguimiento ni datos personales. No se cuentan tus vistas previas desde el panel.» (móvil: «Solo cifras agregadas. Sin datos personales ni cookies de seguimiento.»).
- Hay que actualizar la política de privacidad y la de cookies para decirlo.

## 3. Qué cuenta como visita

Una carga de documento de `/c/<slug>/<lang>` en un navegador que ejecuta JS, para una carta publicada. **No** cuenta:

| Caso | Cómo se excluye |
|---|---|
| Cambiar de idioma o navegar dentro de la misma carta | `document.referrer` del mismo origen y con ruta `/c/<slug>/…` del mismo slug → no se envía. Además, una sola vez por documento (flag a nivel de módulo, por si hay navegación en cliente). |
| Recargar o volver atrás | `performance.getEntriesByType("navigation")[0].type` es `reload` o `back_forward` → no se envía. |
| Vista previa del panel (Diseño, «Ver como cliente») | Usan `/vista-previa`, no `/c/*`. Además, si `window.top !== window` no se envía. |
| El dueño o su personal abriendo su carta («Ver carta» del panel) | El route handler de la web descarta la petición si trae la cookie de sesión `cartela_sesion`. |
| Robots, previsualizaciones de enlaces | No ejecutan JS. Además el route handler descarta user agents de bot (`/bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp/i`). |
| Carta oculta, slug inexistente | La página es 404 y no monta el contador; la API además responde 404. |

**Origen QR / enlace:** el QR codifica la URL pública con el fragmento `#qr` (`https://…/c/<slug>#qr`). El fragmento no llega al servidor y el navegador lo conserva en las redirecciones 307/308 (slug antiguo, idioma desactivado). El contador lee `location.hash === "#qr"` → `source: "qr"`, y lo quita con `history.replaceState` (así no se comparte el enlace con `#qr`). Cualquier otra cosa es `link`. El texto visible del enlace (`cartela.es/c/bar-txoko`) no cambia. **Los QR impresos antes de este cambio cuentan como «enlace»** (se avisa al usuario en el informe; no en la UI).

## 4. Flujo técnico

```
Navegador (carta /c/<slug>/<lang>)
  └─ componente cliente <MenuVisitBeacon slug> (solo en la página pública, no en PublicMenu compartido)
       navigator.sendBeacon / fetch keepalive  POST /api/visitas  { slug, source, device_language }
Next route handler app/api/visitas/route.ts
  ├─ descarta: con cookie de sesión, UA de bot, cuerpo inválido → 204 igualmente (nunca da pistas)
  └─ POST {API}/v1/public/menus/:slug/visits  (X-Internal-Key, X-Client-IP)  → 204/404 (la web responde 204 siempre)
API: RecordMenuVisit → resuelve slug (también slug antiguo vía slug_redirects) → si publicado, inserta en menu_visits
Panel (server components): GET /v1/businesses/:businessId/visits?month=YYYY-MM (Bearer + X-Internal-Key)
```

La carta pública sigue estática y cacheada (`'use cache'`): el contador es un componente cliente pequeño que no lee cookies ni cambia el render del servidor. No puede retrasar la carga (se envía después de `load` o con `requestIdleCallback`).

## 5. Modelo de datos (migración `V6__menu_visits.sql`)

```sql
CREATE TABLE menu_visits (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id      TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  visited_at       TEXT NOT NULL,              -- ISO 8601 UTC
  local_date       TEXT NOT NULL,              -- YYYY-MM-DD en Europe/Madrid
  local_hour       INTEGER NOT NULL CHECK (local_hour BETWEEN 0 AND 23),
  local_weekday    INTEGER NOT NULL CHECK (local_weekday BETWEEN 1 AND 7), -- ISO: 1 = lunes
  device_language  TEXT CHECK (device_language IS NULL OR device_language GLOB '[a-z][a-z]' OR device_language GLOB '[a-z][a-z][a-z]'),
  source           TEXT NOT NULL CHECK (source IN ('qr', 'link'))
);
CREATE INDEX menu_visits_business_date_idx ON menu_visits (business_id, local_date);
```

La API calcula fecha, hora y día de la semana de Madrid al insertar (con su reloj, nunca el del cliente). Se guardan eventos sueltos (no agregados) para poder sacar el mapa de calor. Retención: indefinida por ahora (deuda: agregar o purgar cuando crezca).

## 6. Contrato (lo escribe backend en `packages/shared`)

### 6.1 Permiso

`visits:read` en `PERMISSIONS`, para `admin` y `staff`.

### 6.2 Rutas (`API_ROUTE_PATTERNS` + `apiRoutes`)

- `publicMenuVisits: "/v1/public/menus/:slug/visits"`, `POST`, internal key, sin sesión. Cuerpo `recordMenuVisitSchema`:
  ```ts
  { source: "qr" | "link"; device_language?: string | null } // device_language: /^[a-z]{2,3}$/ tras normalizar; si no casa, null
  ```
  Respuestas: `204` registrada; `404 not_found` si el slug no existe o la carta está oculta; `400 validation_failed`. Rate limit propio `visit`: 30/min por IP del visitante.
- `businessVisits: "/v1/businesses/:businessId/visits"`, `GET`, sesión + `requireBusiness("visits:read")`. Query `visitStatsQuerySchema`: `{ month?: "YYYY-MM" }` (por defecto, el mes en curso en Madrid). Un mes futuro → `400 validation_failed` con `field_errors.month`. Un mes anterior al alta del negocio responde con ceros.

### 6.3 Respuesta `VisitStats` (`visitStatsSchema`)

```ts
type VisitPeriod = {
  from: string;                 // YYYY-MM-DD (incluido)
  to: string;                   // YYYY-MM-DD (incluido)
  total: number;
  daily: { date: string; visits: number }[];          // denso: un elemento por día de from..to, con ceros
  languages: { code: string; visits: number }[];      // idioma del móvil conocido, de más a menos visitas
  unknown_language_visits: number;                    // visitas sin idioma
  sources: { qr: number; link: number };
  by_weekday_hour: { weekday: number; hour: number; visits: number }[]; // solo celdas > 0; weekday ISO 1..7
};

type VisitStats = {
  month: string;                 // "2026-12"
  timezone: "Europe/Madrid";
  is_current_month: boolean;
  days_in_month: number;
  generated_at: string;          // ISO UTC, instante del cálculo («hasta hoy a las 17:40»)
  business_created_at: string;   // ISO UTC («Carta creada hace 2 días»; primer mes del selector)
  first_visit_at: string | null; // primera visita de toda la historia del negocio; null = nunca la han abierto
  current: VisitPeriod;          // mes en curso: del día 1 a hoy; mes pasado: el mes entero
  comparison: VisitPeriod;       // mes anterior: si `current` es el mes en curso, del día 1 al mismo número de día
                                 // (limitado al último día de ese mes); si no, el mes anterior entero
  previous_month_daily: { date: string; visits: number }[]; // mes anterior entero, denso (línea discontinua)
};
```

Las cifras derivadas las calcula la web: variación %, media al día (total / días del periodo), % «con el móvil en otro idioma» (visitas con idioma ≠ `es` / visitas con idioma conocido) y su diferencia en puntos, % desde el QR, mejor día y media del mapa de calor.

## 7. Interfaz

### 7.1 Navegación

Visitas deja de ser «Próximamente»: sin `comingSoon` ni insignia en la barra lateral y en «Más». El raíl y la tab bar no cambian (el diseño no lleva Visitas en ellos).

### 7.2 Inicio

- **Escritorio (`dipJ4`)**: la columna derecha lleva «Tu carta» y debajo «Visitas a tu carta»: «Diciembre, hasta hoy» · total grande · insignia de variación (`+18 %`, verde si sube, neutra/roja si baja) · «vs. 1–11 de noviembre» · gráfico de línea con área (mes actual, línea `primary`, punto en hoy) y mes anterior discontinuo · leyenda «Diciembre / Noviembre» · franja «🌐 52 % la abre con el móvil en otro idioma» · enlace «Ver estadísticas →» a `/panel/visitas`.
- **Móvil (`CsGdd`)**: rejilla de dos tarjetas: «Visitas ›» (enlace entero a `/panel/visitas`, total, minigráfico, «+18 % vs. noviembre») y «Traducciones · N pendientes» (la tarjeta de traducciones vuelve al formato compacto del diseño).
- Sin visitas todavía (`first_visit_at === null`): la tarjeta muestra «0» y un texto corto «Todavía nadie ha abierto tu carta. Pon el QR en las mesas.» con el enlace a Visitas; sin gráfico ni variación. Sin mes anterior con datos: sin insignia de variación.
- Si la API de visitas falla, Inicio se pinta igual sin la tarjeta (no rompe la página).

### 7.3 `/panel/visitas`

Por orden (escritorio `GzYsO`; móvil `u5dFk`, una columna, cabecera con «←» a Más):

1. `PageHeader` «Visitas» + «Cuántas veces se abre tu carta. Solo cifras: no sabemos quién la abre.» y **selector de mes** (‹ Diciembre 2026 ▾ ›): parámetro `?mes=YYYY-MM`; desde el mes de alta hasta el mes en curso; «›» deshabilitado en el mes en curso y «‹» en el de alta; el desplegable lista esos meses.
2. Aviso informativo (solo mes en curso): «Mes en curso: datos del 1 al 11 de diciembre, hasta hoy a las 17:40. Lo comparamos con los mismos días de noviembre para que sea justo.»
3. Cuatro KPIs: **Visitas** (+variación, «vs. 1–11 nov (1.149)»; mes pasado: «vs. octubre»), **Media al día** (+variación, «vs. 104 en noviembre»; en móvil «Mejor día: sáb 28»), **Con el móvil en otro idioma** (+puntos, «Turistas y visitantes de fuera»), **Desde el QR** («El 18 % entra por enlace»).
4. **Visitas por día**: barras del mes (`primary`), hoy «en curso» con borde discontinuo, días futuros vacíos, línea discontinua del mes anterior, leyenda, eje con 1, 5… y «11 hoy»; frase «El sábado 6 fue el mejor día: 214 visitas.»; tooltip «Sáb 6 · 214» al pasar el ratón **y con teclado** (cada barra enfocable o tabla accesible alternativa `sr-only`).
5. **Idioma del móvil de quien abre tu carta**: los 8 idiomas de la app por su nombre nativo (Castellano, English, Français, Deutsch, Italiano, Euskara, Català, Galego) + «Otros» (con los nombres en castellano de los más frecuentes vía `Intl.DisplayNames`), barras y %. Los idiomas de la app que el local **no** tiene activos llevan barra `brand-accent` y la etiqueta «Sin traducir». Consejo (`warning-soft`) para el idioma no activo con más visitas (si ≥ 3 % de las visitas): «1 de cada 20 visitas llega con el móvil en italiano. Ahora la ven en castellano. Si activas el italiano y traduces los platos, la leerán en su idioma.» + botón «Ver idiomas de la carta» → `/panel/carta/idiomas`. Se ocultan las filas con 0 %.
6. **Cómo llegan**: donut QR (`primary`) / enlace (`brand-accent`) con «82 % desde el QR» y la leyenda con cifras («1.112 · 82 %»). En móvil, barra apilada horizontal.
7. **Cuándo la miran**: mapa de calor lunes–domingo × Mañana 8–12 · Mediodía 12–16 · Tarde 16–20 · Noche 20–8 (la noche incluye la madrugada), con la **media** de visitas por día de la semana en esa franja (visitas / nº de ese día de la semana en el periodo), 4–5 tonos de `primary`, leyenda «Menos … Más» y «Más visitas: sábado y domingo a mediodía.». Cada celda con `aria-label` («Sábado, mediodía: 34 visitas de media»).
8. Pie de privacidad (§2).

Estados:
- **Nunca ha habido visitas** (`first_visit_at === null`, `jEmgK`): tarjeta con el QR del local, insignia «Carta creada hace N días», «Todavía nadie ha abierto tu carta», texto, fila «Imprime los carteles del QR y ponlos en las mesas» + «Imprimir carteles» (→ `/panel/qr`), fila «Pon el enlace en Google Maps, Instagram y WhatsApp» + «Copiar enlace», nota «Las vistas previas que haces desde el panel no cuentan como visitas.» y debajo el esqueleto discontinuo «Así se verá cuando lleguen las visitas». Selector de mes deshabilitado.
- **Mes con 0 visitas pero con historial** (`vPPum`): tarjeta «Agosto 2026: 0 visitas» con el texto del diseño y botón «Ver otro mes» (abre el selector o va al mes anterior con datos), en lugar de los bloques.
- Carta oculta: aviso arriba «Tu carta está oculta: no se cuentan visitas mientras esté oculta.»

Formato: números con `Intl.NumberFormat("es-ES")` (1.356), porcentajes enteros con espacio («82 %»), fechas en castellano, zona Europe/Madrid.

## 8. Criterios de aceptación

1. Abrir `/c/<slug>` en un navegador cuenta 1 visita; cambiar de idioma, recargar o volver atrás no suma; abrirla con sesión del panel o desde la vista previa no suma; la carta oculta no suma.
2. Escanear el QR (URL con `#qr`) cuenta como `qr` aunque haya 307/308 por idioma o slug antiguo, y la barra de direcciones queda sin `#qr`.
3. No se guarda IP, user agent ni identificador del visitante; no se crea ninguna cookie ni entrada de storage en la carta pública.
4. La carta pública sigue estática/cacheada y el contador no retrasa el pintado (ni añade más de ~2 KB de JS).
5. `GET …/visits` filtra por `business_id`, exige `visits:read` (admin y staff), devuelve 404/403 a quien no es miembro, y las cifras coinciden con los eventos (fechas y horas en Madrid, también en el cambio de hora).
6. Inicio muestra la tarjeta como en `dipJ4` (escritorio) y `CsGdd` (móvil), y no se rompe si la API de visitas falla.
7. `/panel/visitas` se parece a `GzYsO`/`u5dFk` en 390, 1180 y 1440 px, con selector de mes y los estados `jEmgK` y `vPPum`.
8. Visitas ya no muestra «Próximamente» en ningún sitio.
9. Accesibilidad AA, objetivos ≥ 44 px en móvil, gráficos con alternativa textual y foco visible.
10. `pnpm lint && pnpm typecheck && pnpm test` pasan y `pnpm --filter @cartela/web build` compila. La migración V6 se aplica con Flyway sobre una BD con V5.

## 9. Tareas

| # | Agente | Tarea | Depende de |
|---|---|---|---|
| B1 | backend-developer | `packages/shared` (permiso, rutas, esquemas), migración V6, dominio, casos de uso, repositorio, rutas + OpenAPI, rate limit, tests, plan.md | — |
| W1 | web-developer | Contador en la carta + route handler + `#qr`; navegación; tarjeta de Inicio; página Visitas con estados; textos legales; tests unitarios | B1 (solo los tipos de shared) |
| Q1 | qa | Validación frente a §8 (unitarios, integración, e2e de carta y panel) | B1, W1 |
| D1 | documentation | CLAUDE.md, `design/sistema-visual.md`, `design/rediseno/README.md`, nota en rediseno-v4 D3 | B1, W1 |

## 10. Riesgos

- QR impresos antes del cambio: cuentan como «enlace» hasta que se reimpriman.
- Bloqueadores de contenido pueden impedir el envío (infravalora un poco; aceptable).
- Crecimiento de `menu_visits` (eventos sueltos): vigilar tamaño; agregar por día/hora si hace falta.
- Una sola instancia de API: sin problema; con varias, el rate limit en memoria es por instancia (igual que hoy).

## 11. Desviaciones aplicadas

- **Cuándo la miran:** la última franja es «Noche 20–8» (incluye la madrugada) en lugar de «20–24».
- **Insignia de variación:** si baja, es neutra (no roja).
- **Sin «Platos más abiertos»:** en escritorio «Cuándo la miran» ocupa todo el ancho.
- **Visitas por día en móvil:** el subtítulo es la frase del mejor día.
- **Route handler (`/api/visitas`):** además de sesión y bots, descarta las peticiones con `Sec-Fetch-Site` distinto de `same-origin` (si la cabecera falta, se acepta).
- **API:** el mes mínimo de `?month` es `2000-01`.
- **Landing:** «Visitas a tu carta» ya no lleva «Próximamente» (`free-features.tsx`).
