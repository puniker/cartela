-- =============================================================================
-- V3 · Diseño de la carta (specs/diseno-carta/spec.md §4)
-- Color de acento, color de fondo y tipografía de los títulos de la carta pública.
-- NULL = automático (comportamiento anterior): los negocios existentes no cambian.
-- Mismo formato `#RRGGBB` que `businesses_primary_color_format` (V1); la validación
-- exacta vive en @cartela/shared (`optionalColorSchema`, `menuFontSchema`).
-- =============================================================================

ALTER TABLE businesses ADD COLUMN accent_color TEXT
  CONSTRAINT businesses_accent_color_format CHECK (
    accent_color IS NULL
    OR (length(accent_color) = 7 AND accent_color GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]')
  );

ALTER TABLE businesses ADD COLUMN background_color TEXT
  CONSTRAINT businesses_background_color_format CHECK (
    background_color IS NULL
    OR (length(background_color) = 7 AND background_color GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]')
  );

ALTER TABLE businesses ADD COLUMN font_family TEXT
  CONSTRAINT businesses_font_family_check CHECK (font_family IS NULL OR font_family IN ('serif', 'sans', 'rounded'));
