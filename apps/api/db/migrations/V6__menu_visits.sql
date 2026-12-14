-- =============================================================================
-- V6 · Visitas de la carta (specs/visitas/spec.md §2, §5)
--
-- Un evento por apertura de la carta pública. Privacidad: solo el negocio, el instante,
-- la fecha, hora y día de la semana locales de Madrid, el idioma principal del móvil y el
-- origen (QR o enlace). Nunca IP, user agent ni identificador del visitante.
--
-- La fecha, la hora y el día de la semana locales los calcula la API con su reloj al
-- insertar (no el cliente). Se guardan eventos sueltos (no agregados) para el mapa de
-- calor por día de la semana y hora. Retención indefinida por ahora.
-- =============================================================================

CREATE TABLE menu_visits (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id     TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  -- ISO-8601 UTC con milisegundos (puerto Clock).
  visited_at      TEXT NOT NULL,
  -- YYYY-MM-DD en Europe/Madrid.
  local_date      TEXT NOT NULL
    CONSTRAINT menu_visits_local_date_format CHECK (
      length(local_date) = 10 AND local_date GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'
    ),
  local_hour      INTEGER NOT NULL
    CONSTRAINT menu_visits_local_hour_range CHECK (local_hour BETWEEN 0 AND 23),
  -- ISO: 1 = lunes … 7 = domingo.
  local_weekday   INTEGER NOT NULL
    CONSTRAINT menu_visits_local_weekday_range CHECK (local_weekday BETWEEN 1 AND 7),
  -- Subetiqueta primaria de navigator.language (`es`, `en`, `ast`…); NULL = desconocido.
  device_language TEXT
    CONSTRAINT menu_visits_device_language_format CHECK (
      device_language IS NULL
      OR device_language GLOB '[a-z][a-z]'
      OR device_language GLOB '[a-z][a-z][a-z]'
    ),
  source          TEXT NOT NULL
    CONSTRAINT menu_visits_source_values CHECK (source IN ('qr', 'link'))
) STRICT;

-- Las estadísticas agrupan siempre por (business_id, local_date) en un rango de fechas;
-- también sirve para la primera visita del negocio y para el ON DELETE CASCADE.
CREATE INDEX menu_visits_business_date_idx ON menu_visits (business_id, local_date);
