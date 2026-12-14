-- =============================================================================
-- V5 · Rediseño v4 (specs/rediseno-v4/spec.md §4, D4, D5)
--
-- 1. Plantillas: mantel, noche y manana (gratuitas) sustituyen a clasica, moderna y
--    minimal; pizarra, terraza, vermut y mercado quedan como premium («Próximamente»).
--    Los negocios con una plantilla retirada pasan a mantel.
-- 2. Agotados con hora: dishes.sold_out_at.
-- 3. Reinicio diario de agotados a las 06:00 de Europe/Madrid:
--    businesses.daily_reset_enabled y businesses.last_daily_reset_on.
--
-- `businesses.template_id` conserva el `DEFAULT 'clasica'` de V1: cambiar un DEFAULT en
-- SQLite exige reconstruir la tabla (DROP de `businesses`), y con las foreign keys activas
-- eso borra en cascada miembros, carta, redirecciones y QR de todos los negocios. El
-- DEFAULT queda muerto: la API fija SIEMPRE la plantilla al crear un negocio
-- (`DEFAULT_TEMPLATE_ID` de @cartela/shared = 'mantel') y un INSERT que dependiera del
-- DEFAULT fallaría por la FK a `templates` (con foreign_keys = ON, como abre la API).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Plantillas
-- -----------------------------------------------------------------------------
INSERT INTO templates (id, name, description, is_premium, position) VALUES
  ('mantel', 'Mantel', 'Restaurante', 0, 1),
  ('noche', 'Noche', 'Bar de copas', 0, 2),
  ('manana', 'Mañana', 'Cafetería y zumos', 0, 3);

-- pizarra y terraza existen desde V2 (se actualizan); vermut y mercado son nuevas.
INSERT INTO templates (id, name, description, is_premium, position) VALUES
  ('pizarra', 'Pizarra', 'Taberna', 1, 4),
  ('terraza', 'Terraza', 'Chiringuito', 1, 5),
  ('vermut', 'Vermut', 'Bar de barrio', 1, 6),
  ('mercado', 'Mercado', 'Casa de comidas', 1, 7)
ON CONFLICT DO UPDATE SET
  name = excluded.name,
  description = excluded.description,
  is_premium = excluded.is_premium,
  position = excluded.position;

UPDATE businesses
SET template_id = 'mantel'
WHERE template_id IN ('clasica', 'moderna', 'minimal');

DELETE FROM templates WHERE id = 'clasica';
DELETE FROM templates WHERE id = 'moderna';
DELETE FROM templates WHERE id = 'minimal';

-- -----------------------------------------------------------------------------
-- Agotados con hora
-- -----------------------------------------------------------------------------
-- ISO-8601 UTC con milisegundos (puerto Clock). La pone la API al pasar `is_available`
-- de 1 a 0 y la quita al volver a 1: un plato disponible nunca tiene hora de agotado.
ALTER TABLE dishes ADD COLUMN sold_out_at TEXT
  CONSTRAINT dishes_sold_out_at_only_unavailable CHECK (sold_out_at IS NULL OR is_available = 0);

-- Platos ya agotados antes de V5: la mejor aproximación es su última modificación.
UPDATE dishes SET sold_out_at = updated_at WHERE is_available = 0;

-- -----------------------------------------------------------------------------
-- Reinicio diario de agotados (06:00 Europe/Madrid)
-- -----------------------------------------------------------------------------
ALTER TABLE businesses ADD COLUMN daily_reset_enabled INTEGER NOT NULL DEFAULT 0
  CONSTRAINT businesses_daily_reset_enabled_bool CHECK (daily_reset_enabled IN (0, 1));

-- Último «día de reinicio» ya aplicado (fecha local de Madrid, YYYY-MM-DD). Hace el
-- reinicio idempotente y seguro ante reinicios del proceso: un día solo se aplica una vez.
ALTER TABLE businesses ADD COLUMN last_daily_reset_on TEXT
  CONSTRAINT businesses_last_daily_reset_on_format CHECK (
    last_daily_reset_on IS NULL
    OR (length(last_daily_reset_on) = 10
      AND last_daily_reset_on GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')
  );

-- La tarea programada busca cada minuto los negocios con el reinicio activado y pendiente.
CREATE INDEX businesses_daily_reset_idx ON businesses (last_daily_reset_on) WHERE daily_reset_enabled = 1;
