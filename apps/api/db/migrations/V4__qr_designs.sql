-- =============================================================================
-- V4 · Diseño del QR del local (specs/qr-personalizable/spec.md §4)
-- Un diseño por negocio (PK = business_id). Sin fila = diseño por defecto
-- (`DEFAULT_QR_DESIGN` de @cartela/shared): los negocios existentes no cambian.
-- `design` es un objeto JSON versionado (`version`); la validación exacta vive en
-- @cartela/shared (`qrDesignSchema`) y aquí solo se comprueba que sea un objeto JSON.
-- =============================================================================

CREATE TABLE qr_designs (
  business_id TEXT NOT NULL PRIMARY KEY REFERENCES businesses (id) ON DELETE CASCADE,
  design      TEXT NOT NULL,
  updated_by  TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  CONSTRAINT qr_designs_design_json CHECK (json_valid(design) AND json_type(design) = 'object')
) STRICT;

-- Como `businesses_created_by_idx` (V1): el `ON DELETE SET NULL` al borrar un usuario no recorre la tabla.
CREATE INDEX qr_designs_updated_by_idx ON qr_designs (updated_by);
